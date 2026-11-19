import re
import urllib.parse
import uuid
from decimal import Decimal
import sqlalchemy as sa
from sqlalchemy.orm import Session

from app.core.audit.service import log_audit
from app.core.contracts import service_registry
from app.core.contracts.quotes import QuoteServiceContract
from app.core.contracts.work_orders import WorkOrderServiceContract
from app.core.exceptions import AppException
from app.core.units.models import Unit
from app.modules.whatsapp.models import WhatsAppMessage, WhatsAppMessageType
from app.modules.whatsapp.schemas import (
    WhatsAppGenerateRequest,
    WhatsAppMessageResponse,
)

STATUS_LABELS = {
    "DRAFT": "Rascunho",
    "OPEN": "Aberta na fila",
    "IN_PROGRESS": "Em andamento / serviço",
    "WAITING_PARTS": "Aguardando peças",
    "COMPLETED": "Concluída",
    "CANCELED": "Cancelada",
}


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


class WhatsAppService:
    def serialize_message(self, msg: WhatsAppMessage) -> WhatsAppMessageResponse:
        encoded_content = urllib.parse.quote(msg.content)
        whatsapp_url = f"https://wa.me/{msg.phone}?text={encoded_content}"
        return WhatsAppMessageResponse(
            id=msg.id,
            unit_id=msg.unit_id,
            client_id=msg.client_id,
            phone=msg.phone,
            message_type=WhatsAppMessageType(msg.message_type),
            reference_type=msg.reference_type,
            reference_id=msg.reference_id,
            content=msg.content,
            whatsapp_url=whatsapp_url,
            created_at=msg.created_at,
        )

    def generate_message(
        self,
        db: Session,
        unit_id: uuid.UUID,
        payload: WhatsAppGenerateRequest,
        actor_user_id: uuid.UUID,
    ) -> WhatsAppMessageResponse:
        unit = db.execute(
            sa.select(Unit).where(Unit.id == unit_id)
        ).scalar_one_or_none()
        unit_name = unit.name if unit else "Oficina"

        client_id: uuid.UUID
        phone_raw: str | None
        content: str

        if payload.reference_type == "QUOTE":
            contract_quote = service_registry.get(QuoteServiceContract)
            if not contract_quote:
                raise AppException(
                    status_code=500,
                    code="QUOTE_CONTRACT_UNAVAILABLE",
                    message="Módulo de orçamentos indisponível.",
                )
            quote_summary = contract_quote.get_summary(
                db, unit_id=unit_id, quote_id=payload.reference_id
            )
            if not quote_summary:
                raise AppException(
                    status_code=404,
                    code="QUOTE_NOT_FOUND",
                    message="Orçamento não encontrado.",
                )

            client_id = quote_summary.client_id
            phone_raw = quote_summary.client_phone

            items_lines = [
                f"• {item.name} ({item.quantity}x) — R$ {Decimal(item.total_price):.2f}"
                for item in quote_summary.items
            ]
            items_str = "\n".join(items_lines) if items_lines else "• Serviços gerais"
            validity_str = (
                f"Válido até: {quote_summary.valid_until.strftime('%d/%m/%Y')}\n\n"
                if quote_summary.valid_until
                else ""
            )

            vehicle_info = (
                f"{quote_summary.vehicle_model} ({quote_summary.vehicle_plate})"
                if quote_summary.vehicle_model
                else quote_summary.vehicle_plate
            )

            content = (
                f"Olá, {quote_summary.client_name}! Aqui é da {unit_name}.\n"
                f"Preparamos o orçamento para o seu veículo {vehicle_info}:\n\n"
                f"📋 *Orçamento #{quote_summary.number:04d}*\n"
                f"{items_str}\n\n"
                f"💰 *Valor Total: R$ {Decimal(quote_summary.total_amount):.2f}*\n"
                f"{validity_str}"
                f"Podemos aprovar para iniciar o serviço? Basta nos responder por aqui!"
            )

        elif payload.reference_type == "WORK_ORDER":
            contract_wo = service_registry.get(WorkOrderServiceContract)
            if not contract_wo:
                raise AppException(
                    status_code=500,
                    code="WORK_ORDER_CONTRACT_UNAVAILABLE",
                    message="Módulo de ordens de serviço indisponível.",
                )
            wo_summary = contract_wo.get_summary(
                db, unit_id=unit_id, work_order_id=payload.reference_id
            )
            if not wo_summary:
                raise AppException(
                    status_code=404,
                    code="WORK_ORDER_NOT_FOUND",
                    message="Ordem de serviço não encontrada.",
                )

            client_id = wo_summary.client_id
            phone_raw = wo_summary.client_phone
            vehicle_info = (
                f"{wo_summary.vehicle_model} ({wo_summary.vehicle_plate})"
                if wo_summary.vehicle_model
                else wo_summary.vehicle_plate
            )

            if payload.message_type == WhatsAppMessageType.WORK_ORDER_READY:
                content = (
                    f"Olá, {wo_summary.client_name}! Aqui é da {unit_name}.\n"
                    f"Seu veículo {vehicle_info} já está pronto! 🚗✨\n\n"
                    f"🛠️ *Ordem de Serviço #{wo_summary.number:04d} Concluída*\n"
                    f"💰 *Valor Total: R$ {Decimal(wo_summary.total_amount):.2f}*\n\n"
                    f"Pode vir retirar quando quiser. Ficamos à disposição!"
                )
            else:
                status_label = STATUS_LABELS.get(wo_summary.status, wo_summary.status)
                content = (
                    f"Olá, {wo_summary.client_name}! Aqui é da {unit_name}.\n"
                    f"Atualização do seu veículo {vehicle_info}:\n\n"
                    f"🛠️ *Ordem de Serviço #{wo_summary.number:04d}*\n"
                    f"Status atual: *{status_label}*\n"
                    f"Descrição: {wo_summary.description}\n\n"
                    f"Qualquer dúvida, estamos à disposição!"
                )
        else:
            raise AppException(
                status_code=400,
                code="INVALID_REFERENCE_TYPE",
                message="Tipo de referência inválido.",
            )

        phone = sanitize_phone(phone_raw)

        msg = WhatsAppMessage(
            unit_id=unit_id,
            client_id=client_id,
            phone=phone,
            message_type=payload.message_type.value,
            reference_type=payload.reference_type,
            reference_id=payload.reference_id,
            content=content,
            created_by=actor_user_id,
        )
        db.add(msg)
        db.flush()

        log_audit(
            db,
            user_id=actor_user_id,
            action="WHATSAPP_MESSAGE_GENERATED",
            entity_type="whatsapp_messages",
            entity_id=msg.id,
            unit_id=unit_id,
            details={
                "message_type": msg.message_type,
                "reference_type": msg.reference_type,
                "reference_id": str(msg.reference_id),
                "phone": msg.phone,
            },
        )

        db.commit()
        db.refresh(msg)
        return self.serialize_message(msg)

    def list_messages(
        self,
        db: Session,
        unit_id: uuid.UUID,
        reference_type: str | None = None,
        reference_id: uuid.UUID | None = None,
        page: int = 1,
        page_size: int = 20,
    ) -> tuple[list[WhatsAppMessageResponse], int]:
        query = sa.select(WhatsAppMessage).where(WhatsAppMessage.unit_id == unit_id)
        if reference_type:
            query = query.where(WhatsAppMessage.reference_type == reference_type)
        if reference_id:
            query = query.where(WhatsAppMessage.reference_id == reference_id)

        count_query = sa.select(sa.func.count()).select_from(query.subquery())
        total = db.execute(count_query).scalar_one()

        limit = max(1, min(page_size, 100))
        offset = max(0, (page - 1) * limit)

        query = (
            query.order_by(WhatsAppMessage.created_at.desc())
            .offset(offset)
            .limit(limit)
        )
        results = db.execute(query).scalars().all()

        return [self.serialize_message(m) for m in results], int(total)


whatsapp_service = WhatsAppService()
