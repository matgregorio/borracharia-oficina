from datetime import date, datetime, time
import re
from typing import Any
import urllib.parse
import uuid
import sqlalchemy as sa
from sqlalchemy.orm import Session

from app.core.audit.service import log_audit
from app.core.clients.models import Client
from app.core.contracts import service_registry
from app.core.contracts.work_orders import WorkOrderServiceContract
from app.core.exceptions import AppException
from app.core.units.models import Unit
from app.core.vehicles.models import Vehicle
from app.modules.scheduling.models import Schedule, SchedulePickupMode, ScheduleStatus
from app.modules.scheduling.schemas import (
    ScheduleConvertToWorkOrderResponse,
    ScheduleCreateRequest,
    ScheduleResponse,
    ScheduleUpdateRequest,
    ScheduleWhatsAppMessageResponse,
    format_time_str,
)


def sanitize_phone(phone: str | None) -> str:
    if not phone:
        raise AppException(
            status_code=400,
            code="INVALID_PHONE",
            message="Cliente não possui telefone cadastrado para envio de WhatsApp.",
        )
    digits = re.sub(r"\D", "", phone)
    if digits.startswith("0"):
        digits = digits[1:]
    if len(digits) < 10:
        raise AppException(
            status_code=400,
            code="INVALID_PHONE",
            message="Telefone do cliente inválido para envio de WhatsApp.",
        )
    if not digits.startswith("55"):
        digits = f"55{digits}"
    return digits


def parse_time_string(val: str | time) -> time:
    if isinstance(val, time):
        return val
    parts = val.strip().split(":")
    if len(parts) >= 2:
        return time(int(parts[0]), int(parts[1]))
    raise AppException(
        status_code=400,
        code="INVALID_TIME_FORMAT",
        message="Formato de horário inválido. Utilize HH:MM.",
    )


class ScheduleService:
    def serialize_schedule(self, sched: Schedule) -> ScheduleResponse:
        client_name = sched.client.full_name if sched.client else "Cliente não identificado"
        client_phone = sched.client.phone if sched.client else None
        vehicle_plate = sched.vehicle.license_plate if sched.vehicle else None
        vehicle_model = sched.vehicle.model if sched.vehicle else None
        wo_number = sched.work_order.number if sched.work_order else None

        return ScheduleResponse(
            id=sched.id,
            unit_id=sched.unit_id,
            client_id=sched.client_id,
            client_name=client_name,
            client_phone=client_phone,
            vehicle_id=sched.vehicle_id,
            vehicle_plate=vehicle_plate,
            vehicle_model=vehicle_model,
            scheduled_date=sched.scheduled_date,
            scheduled_time=format_time_str(sched.scheduled_time),
            estimated_duration_minutes=sched.estimated_duration_minutes,
            service_description=sched.service_description,
            notes=sched.notes,
            pickup_mode=SchedulePickupMode(
                getattr(sched, "pickup_mode", None) or SchedulePickupMode.CLIENT_BRINGS.value
            ),
            pickup_address=getattr(sched, "pickup_address", None),
            status=ScheduleStatus(sched.status),
            work_order_id=sched.work_order_id,
            work_order_number=wo_number,
            created_by=sched.created_by,
            created_at=sched.created_at,
            updated_at=sched.updated_at,
        )

    def list_schedules(
        self,
        db: Session,
        unit_id: uuid.UUID,
        date_filter: date | None = None,
        start_date: date | None = None,
        end_date: date | None = None,
        status: ScheduleStatus | None = None,
        client_id: uuid.UUID | None = None,
    ) -> tuple[list[ScheduleResponse], int]:
        query = (
            sa.select(Schedule)
            .where(Schedule.unit_id == unit_id)
        )

        if date_filter:
            query = query.where(Schedule.scheduled_date == date_filter)
        if start_date:
            query = query.where(Schedule.scheduled_date >= start_date)
        if end_date:
            query = query.where(Schedule.scheduled_date <= end_date)
        if status:
            query = query.where(Schedule.status == status.value)
        if client_id:
            query = query.where(Schedule.client_id == client_id)

        count_query = sa.select(sa.func.count()).select_from(query.subquery())
        total = db.execute(count_query).scalar_one()

        query = query.order_by(
            Schedule.scheduled_date.asc(), Schedule.scheduled_time.asc()
        )
        results = db.execute(query).scalars().all()
        items = [self.serialize_schedule(s) for s in results]
        return items, int(total)

    def create_schedule(
        self,
        db: Session,
        unit_id: uuid.UUID,
        payload: ScheduleCreateRequest,
        created_by: uuid.UUID,
    ) -> ScheduleResponse:
        client = db.execute(
            sa.select(Client).where(Client.id == payload.client_id)
        ).scalar_one_or_none()
        if not client:
            raise AppException(
                status_code=404,
                code="CLIENT_NOT_FOUND",
                message="Cliente não encontrado.",
            )

        if payload.vehicle_id:
            vehicle = db.execute(
                sa.select(Vehicle).where(Vehicle.id == payload.vehicle_id)
            ).scalar_one_or_none()
            if not vehicle:
                raise AppException(
                    status_code=404,
                    code="VEHICLE_NOT_FOUND",
                    message="Veículo não encontrado.",
                )
            if vehicle.client_id != client.id:
                raise AppException(
                    status_code=400,
                    code="VEHICLE_CLIENT_MISMATCH",
                    message="O veículo informado não pertence ao cliente selecionado.",
                )

        parsed_time = parse_time_string(payload.scheduled_time)

        # Prevenção de conflito de horário na mesma unidade
        conflict = db.execute(
            sa.select(Schedule).where(
                Schedule.unit_id == unit_id,
                Schedule.scheduled_date == payload.scheduled_date,
                Schedule.scheduled_time == parsed_time,
                Schedule.status.not_in([
                    ScheduleStatus.CANCELED.value,
                    ScheduleStatus.NO_SHOW.value,
                ]),
            )
        ).scalar_one_or_none()

        if conflict:
            raise AppException(
                status_code=409,
                code="SCHEDULE_CONFLICT",
                message="Já existe um agendamento para este horário nesta unidade.",
            )

        sched = Schedule(
            unit_id=unit_id,
            client_id=payload.client_id,
            vehicle_id=payload.vehicle_id,
            scheduled_date=payload.scheduled_date,
            scheduled_time=parsed_time,
            estimated_duration_minutes=payload.estimated_duration_minutes,
            service_description=payload.service_description,
            notes=payload.notes,
            pickup_mode=payload.pickup_mode.value,
            pickup_address=(
                payload.pickup_address.strip()
                if payload.pickup_mode == SchedulePickupMode.WORKSHOP_PICKUP
                and payload.pickup_address
                and payload.pickup_address.strip()
                else None
            ),
            status=ScheduleStatus.SCHEDULED.value,
            created_by=created_by,
        )
        db.add(sched)
        db.flush()

        log_audit(
            db,
            user_id=created_by,
            action="SCHEDULE_CREATED",
            entity_type="schedules",
            entity_id=sched.id,
            unit_id=unit_id,
            details={
                "client_id": str(payload.client_id),
                "scheduled_date": str(payload.scheduled_date),
                "scheduled_time": format_time_str(parsed_time),
            },
        )

        db.commit()
        db.refresh(sched)
        return self.serialize_schedule(sched)

    def get_schedule(
        self,
        db: Session,
        unit_id: uuid.UUID,
        schedule_id: uuid.UUID,
    ) -> ScheduleResponse:
        sched = db.execute(
            sa.select(Schedule).where(
                Schedule.unit_id == unit_id, Schedule.id == schedule_id
            )
        ).scalar_one_or_none()
        if not sched:
            raise AppException(
                status_code=404,
                code="SCHEDULE_NOT_FOUND",
                message="Agendamento não encontrado.",
            )
        return self.serialize_schedule(sched)

    def update_schedule(
        self,
        db: Session,
        unit_id: uuid.UUID,
        schedule_id: uuid.UUID,
        payload: ScheduleUpdateRequest,
        actor_id: uuid.UUID,
    ) -> ScheduleResponse:
        sched = db.execute(
            sa.select(Schedule)
            .where(Schedule.unit_id == unit_id, Schedule.id == schedule_id)
            .with_for_update()
        ).scalar_one_or_none()
        if not sched:
            raise AppException(
                status_code=404,
                code="SCHEDULE_NOT_FOUND",
                message="Agendamento não encontrado.",
            )

        new_date = payload.scheduled_date or sched.scheduled_date
        new_time = (
            parse_time_string(payload.scheduled_time)
            if payload.scheduled_time is not None
            else sched.scheduled_time
        )

        if payload.scheduled_date is not None or payload.scheduled_time is not None:
            conflict = db.execute(
                sa.select(Schedule).where(
                    Schedule.unit_id == unit_id,
                    Schedule.id != sched.id,
                    Schedule.scheduled_date == new_date,
                    Schedule.scheduled_time == new_time,
                    Schedule.status.not_in([
                        ScheduleStatus.CANCELED.value,
                        ScheduleStatus.NO_SHOW.value,
                    ]),
                )
            ).scalar_one_or_none()
            if conflict:
                raise AppException(
                    status_code=409,
                    code="SCHEDULE_CONFLICT",
                    message="Já existe outro agendamento para este horário nesta unidade.",
                )
            sched.scheduled_date = new_date
            sched.scheduled_time = new_time

        if payload.estimated_duration_minutes is not None:
            sched.estimated_duration_minutes = payload.estimated_duration_minutes
        if payload.service_description is not None:
            sched.service_description = payload.service_description
        if payload.notes is not None:
            sched.notes = payload.notes
        if payload.pickup_mode is not None:
            sched.pickup_mode = payload.pickup_mode.value
            if payload.pickup_mode == SchedulePickupMode.CLIENT_BRINGS:
                sched.pickup_address = None
        if payload.pickup_address is not None:
            sched.pickup_address = payload.pickup_address.strip() or None
        if payload.status is not None:
            sched.status = payload.status.value

        sched.updated_at = sa.func.now()

        log_audit(
            db,
            user_id=actor_id,
            action="SCHEDULE_UPDATED",
            entity_type="schedules",
            entity_id=sched.id,
            unit_id=unit_id,
            details={"status": sched.status},
        )

        db.commit()
        db.refresh(sched)
        return self.serialize_schedule(sched)

    def convert_to_work_order(
        self,
        db: Session,
        unit_id: uuid.UUID,
        schedule_id: uuid.UUID,
        actor_id: uuid.UUID,
    ) -> ScheduleConvertToWorkOrderResponse:
        sched = db.execute(
            sa.select(Schedule)
            .where(Schedule.unit_id == unit_id, Schedule.id == schedule_id)
            .with_for_update()
        ).scalar_one_or_none()
        if not sched:
            raise AppException(
                status_code=404,
                code="SCHEDULE_NOT_FOUND",
                message="Agendamento não encontrado.",
            )

        if sched.work_order_id or sched.status in (
            ScheduleStatus.IN_ATTENDANCE.value,
            ScheduleStatus.COMPLETED.value,
        ):
            raise AppException(
                status_code=400,
                code="SCHEDULE_ALREADY_CONVERTED",
                message="Agendamento já foi convertido em Ordem de Serviço.",
            )

        if sched.status == ScheduleStatus.CANCELED.value:
            raise AppException(
                status_code=400,
                code="SCHEDULE_CANCELED",
                message="Não é possível converter um agendamento cancelado.",
            )

        vehicle_id = sched.vehicle_id
        if not vehicle_id:
            vehicles = db.execute(
                sa.select(Vehicle).where(Vehicle.client_id == sched.client_id)
            ).scalars().all()
            if len(vehicles) == 1:
                vehicle_id = vehicles[0].id
                sched.vehicle_id = vehicle_id
            else:
                raise AppException(
                    status_code=400,
                    code="SCHEDULE_NO_VEHICLE",
                    message="É necessário vincular um veículo ao agendamento antes de converter em Ordem de Serviço.",
                )

        wo_contract = service_registry.get(WorkOrderServiceContract)
        wo_id, wo_number = wo_contract.create_from_schedule(
            db=db,
            unit_id=unit_id,
            client_id=sched.client_id,
            vehicle_id=vehicle_id,
            description=sched.service_description,
            created_by=actor_id,
        )

        sched.work_order_id = wo_id
        sched.status = ScheduleStatus.IN_ATTENDANCE.value
        sched.updated_at = sa.func.now()

        log_audit(
            db,
            user_id=actor_id,
            action="SCHEDULE_CONVERTED_TO_WORK_ORDER",
            entity_type="schedules",
            entity_id=sched.id,
            unit_id=unit_id,
            details={"work_order_id": str(wo_id), "work_order_number": wo_number},
        )

        db.commit()
        return ScheduleConvertToWorkOrderResponse(
            schedule_id=sched.id,
            work_order_id=wo_id,
            work_order_number=wo_number,
            message=f"Agendamento convertido em Ordem de Serviço #{wo_number} com sucesso.",
        )

    def get_whatsapp_message(
        self,
        db: Session,
        unit_id: uuid.UUID,
        schedule_id: uuid.UUID,
        message_type: str = "CONFIRMATION",
    ) -> ScheduleWhatsAppMessageResponse:
        sched = db.execute(
            sa.select(Schedule).where(
                Schedule.unit_id == unit_id, Schedule.id == schedule_id
            )
        ).scalar_one_or_none()
        if not sched:
            raise AppException(
                status_code=404,
                code="SCHEDULE_NOT_FOUND",
                message="Agendamento não encontrado.",
            )

        clean_phone = sanitize_phone(sched.client.phone if sched.client else None)
        client_name = sched.client.full_name if sched.client else "Cliente"
        unit_name = sched.unit.name if sched.unit else "Borracharia"
        unit_address = (
            sched.unit.address
            if (sched.unit and sched.unit.address)
            else "Nossa oficina"
        )
        data_str = sched.scheduled_date.strftime("%d/%m/%Y")
        hora_str = format_time_str(sched.scheduled_time)
        vehicle_model = (
            f"{sched.vehicle.brand} {sched.vehicle.model}"
            if (sched.vehicle and sched.vehicle.model)
            else "Veículo"
        )
        vehicle_plate = sched.vehicle.license_plate if sched.vehicle else "S/P"

        mtype = message_type.upper().strip()
        if mtype == "REMINDER":
            content = (
                f"Olá, {client_name}! Lembrando do seu agendamento hoje na {unit_name}:\n\n"
                f"⏰ *Horário marcado:* {hora_str}\n"
                f"🚗 *Veículo:* {vehicle_model} ({vehicle_plate})\n"
                f"🛠️ *Serviço:* {sched.service_description}\n\n"
                f"Nossa equipe e o elevador já estão reservados para recebê-lo. Te aguardamos! 🔧"
            )
        else:
            content = (
                f"Olá, {client_name}! Aqui é da {unit_name}. 👋\n"
                f"Seu horário foi agendado com sucesso para o veículo {vehicle_model} ({vehicle_plate}):\n\n"
                f"📅 *Data:* {data_str} às {hora_str}\n"
                f"🛠️ *Serviço previsto:* {sched.service_description}\n\n"
                f"📍 Endereço: {unit_address}\n"
                f"Nos avise por aqui caso precise reagendar ou tenha alguma dúvida. Até breve!"
            )

        encoded_content = urllib.parse.quote(content)
        whatsapp_url = f"https://wa.me/{clean_phone}?text={encoded_content}"

        return ScheduleWhatsAppMessageResponse(
            schedule_id=sched.id,
            phone=clean_phone,
            content=content,
            whatsapp_url=whatsapp_url,
        )


def on_work_order_completed(db: Session, payload: dict[str, Any]) -> None:
    wo_id_str = payload.get("work_order_id")
    if not wo_id_str:
        return
    try:
        wo_uuid = uuid.UUID(str(wo_id_str))
    except (ValueError, TypeError):
        return

    sched = db.execute(
        sa.select(Schedule).where(Schedule.work_order_id == wo_uuid)
    ).scalar_one_or_none()
    if sched and sched.status == ScheduleStatus.IN_ATTENDANCE.value:
        sched.status = ScheduleStatus.COMPLETED.value
        sched.updated_at = sa.func.now()
        db.commit()


schedule_service = ScheduleService()
