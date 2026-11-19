from datetime import date
from typing import Literal
import uuid
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.auth.dependencies import get_current_user, require_unit_access
from app.core.modules.dependencies import require_module_enabled
from app.core.units.models import Unit
from app.core.users.models import User
from app.database import get_db
from app.modules.scheduling.models import ScheduleStatus
from app.modules.scheduling.schemas import (
    ScheduleConvertToWorkOrderResponse,
    ScheduleCreateRequest,
    ScheduleListResponse,
    ScheduleResponse,
    ScheduleUpdateRequest,
    ScheduleWhatsAppMessageResponse,
)
from app.modules.scheduling.service import schedule_service

router = APIRouter(
    prefix="/api/v1/units/{unit_id}/schedules",
    tags=["Schedules"],
)


@router.get(
    "",
    response_model=ScheduleListResponse,
    summary="Lista agendamentos da unidade com filtros por data, período, cliente e status",
)
def list_schedules(
    unit_id: uuid.UUID,
    date: date | None = Query(None, description="Filtrar por data exata (YYYY-MM-DD)"),
    start_date: date | None = Query(None, description="Início do período (YYYY-MM-DD)"),
    end_date: date | None = Query(None, description="Fim do período (YYYY-MM-DD)"),
    status: ScheduleStatus | None = Query(None, description="Filtrar por status"),
    client_id: uuid.UUID | None = Query(None, description="Filtrar por cliente"),
    unit: Unit = Depends(require_module_enabled("scheduling")),
    current_user: User = Depends(require_unit_access),
    db: Session = Depends(get_db),
) -> ScheduleListResponse:
    items, total = schedule_service.list_schedules(
        db=db,
        unit_id=unit_id,
        date_filter=date,
        start_date=start_date,
        end_date=end_date,
        status=status,
        client_id=client_id,
    )
    return ScheduleListResponse(items=items, total=total)


@router.post(
    "",
    response_model=ScheduleResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Cria um novo agendamento na unidade",
)
def create_schedule(
    unit_id: uuid.UUID,
    payload: ScheduleCreateRequest,
    unit: Unit = Depends(require_module_enabled("scheduling")),
    current_user: User = Depends(require_unit_access),
    db: Session = Depends(get_db),
) -> ScheduleResponse:
    return schedule_service.create_schedule(
        db=db,
        unit_id=unit_id,
        payload=payload,
        created_by=current_user.id,
    )


@router.get(
    "/{id}",
    response_model=ScheduleResponse,
    summary="Obtém detalhes de um agendamento por ID",
)
def get_schedule(
    unit_id: uuid.UUID,
    id: uuid.UUID,
    unit: Unit = Depends(require_module_enabled("scheduling")),
    current_user: User = Depends(require_unit_access),
    db: Session = Depends(get_db),
) -> ScheduleResponse:
    return schedule_service.get_schedule(
        db=db,
        unit_id=unit_id,
        schedule_id=id,
    )


@router.patch(
    "/{id}",
    response_model=ScheduleResponse,
    summary="Atualiza horário, dados ou status de um agendamento",
)
def update_schedule(
    unit_id: uuid.UUID,
    id: uuid.UUID,
    payload: ScheduleUpdateRequest,
    unit: Unit = Depends(require_module_enabled("scheduling")),
    current_user: User = Depends(require_unit_access),
    db: Session = Depends(get_db),
) -> ScheduleResponse:
    return schedule_service.update_schedule(
        db=db,
        unit_id=unit_id,
        schedule_id=id,
        payload=payload,
        actor_id=current_user.id,
    )


@router.post(
    "/{id}/convert-to-work-order",
    response_model=ScheduleConvertToWorkOrderResponse,
    summary="Converte agendamento em Ordem de Serviço em 1 toque",
)
def convert_schedule_to_work_order(
    unit_id: uuid.UUID,
    id: uuid.UUID,
    unit: Unit = Depends(require_module_enabled("scheduling")),
    current_user: User = Depends(require_unit_access),
    db: Session = Depends(get_db),
) -> ScheduleConvertToWorkOrderResponse:
    return schedule_service.convert_to_work_order(
        db=db,
        unit_id=unit_id,
        schedule_id=id,
        actor_id=current_user.id,
    )


@router.get(
    "/{id}/whatsapp-message",
    response_model=ScheduleWhatsAppMessageResponse,
    summary="Gera mensagem de confirmação ou lembrete de agendamento com link nativo wa.me",
)
def get_schedule_whatsapp_message(
    unit_id: uuid.UUID,
    id: uuid.UUID,
    message_type: str = Query("CONFIRMATION", description="CONFIRMATION ou REMINDER"),
    unit: Unit = Depends(require_module_enabled("scheduling")),
    current_user: User = Depends(require_unit_access),
    db: Session = Depends(get_db),
) -> ScheduleWhatsAppMessageResponse:
    return schedule_service.get_whatsapp_message(
        db=db,
        unit_id=unit_id,
        schedule_id=id,
        message_type=message_type,
    )
