import uuid

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.auth.dependencies import require_module_enabled, require_owner
from app.core.users.models import User
from app.database import get_db
from app.modules.cash_register.schemas import (
    CashMovementResponse,
    CashRegisterCloseResponse,
    CashRegisterResponse,
    CloseCashRegisterRequest,
    CreateCashMovementRequest,
    OpenCashRegisterRequest,
    PaginatedCashRegistersResponse,
)
from app.modules.cash_register.service import cash_register_service

router = APIRouter(
    prefix="/api/v1/units/{unit_id}/cash-registers",
    tags=["CashRegisters"],
    dependencies=[
        Depends(require_module_enabled("cash_register")),
        Depends(require_owner),
    ],
)


@router.post(
    "/open",
    response_model=CashRegisterResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Abre o caixa diário da unidade informando troco inicial",
)
def open_cash_register(
    unit_id: uuid.UUID,
    payload: OpenCashRegisterRequest,
    db: Session = Depends(get_db),
    actor: User = Depends(require_owner),
) -> CashRegisterResponse:
    return cash_register_service.open_cash_register(
        db=db,
        unit_id=unit_id,
        payload=payload,
        actor_user_id=actor.id,
    )


@router.get(
    "/current",
    response_model=CashRegisterResponse,
    summary="Retorna os dados do caixa atualmente aberto na unidade",
)
def get_current_cash_register(
    unit_id: uuid.UUID,
    db: Session = Depends(get_db),
    actor: User = Depends(require_owner),
) -> CashRegisterResponse:
    return cash_register_service.get_current(
        db=db,
        unit_id=unit_id,
        actor_user_id=actor.id,
    )


@router.post(
    "/movements",
    response_model=CashMovementResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Registra uma movimentação manual de entrada ou saída no caixa aberto",
)
def create_cash_movement(
    unit_id: uuid.UUID,
    payload: CreateCashMovementRequest,
    db: Session = Depends(get_db),
    actor: User = Depends(require_owner),
) -> CashMovementResponse:
    return cash_register_service.create_movement(
        db=db,
        unit_id=unit_id,
        payload=payload,
        actor_user_id=actor.id,
    )


@router.post(
    "/close",
    response_model=CashRegisterCloseResponse,
    summary="Realiza o fechamento cego do caixa aberto conferindo contagem física",
)
def close_cash_register(
    unit_id: uuid.UUID,
    payload: CloseCashRegisterRequest,
    db: Session = Depends(get_db),
    actor: User = Depends(require_owner),
) -> CashRegisterCloseResponse:
    return cash_register_service.close_cash_register(
        db=db,
        unit_id=unit_id,
        payload=payload,
        actor_user_id=actor.id,
    )


@router.get(
    "/history",
    response_model=PaginatedCashRegistersResponse,
    summary="Retorna histórico paginado de caixas da unidade",
)
def get_cash_registers_history(
    unit_id: uuid.UUID,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    actor: User = Depends(require_owner),
) -> PaginatedCashRegistersResponse:
    items, total = cash_register_service.list_history(
        db=db,
        unit_id=unit_id,
        page=page,
        page_size=page_size,
    )
    return PaginatedCashRegistersResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
    )
