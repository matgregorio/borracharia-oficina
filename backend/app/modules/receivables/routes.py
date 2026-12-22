import uuid

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.auth.dependencies import get_current_user, require_module_enabled
from app.core.users.models import User, UserRole
from app.database import get_db
from app.modules.receivables.models import ReceivableStatus
from app.modules.receivables.schemas import (
    CreateReceivablePaymentRequest,
    CreateReceivableRequest,
    PaginatedReceivablesResponse,
    ReceivablePaymentResponse,
    ReceivableResponse,
)
from app.modules.receivables.service import format_decimal, receivable_service

router = APIRouter(
    prefix="/api/v1/units/{unit_id}/receivables",
    tags=["Receivables"],
    dependencies=[
        Depends(require_module_enabled("receivables")),
    ],
)


@router.get(
    "",
    response_model=PaginatedReceivablesResponse,
    summary="Lista títulos de fiado / contas a receber da unidade com filtros",
)
def list_receivables(
    unit_id: uuid.UUID,
    status: ReceivableStatus | None = Query(None),
    client_id: uuid.UUID | None = Query(None),
    search: str | None = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
) -> PaginatedReceivablesResponse:
    items, total, total_debt = receivable_service.list_receivables(
        db=db,
        unit_id=unit_id,
        status=status,
        client_id=client_id,
        search=search,
        page=page,
        page_size=page_size,
    )
    return PaginatedReceivablesResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_debt=format_decimal(total_debt),
    )


@router.post(
    "",
    response_model=ReceivableResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Cria lançamento manual de fiado / dívida de cliente com checagem de limite",
)
def create_receivable(
    unit_id: uuid.UUID,
    payload: CreateReceivableRequest,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
) -> ReceivableResponse:
    is_owner = UserRole.is_owner_or_above(actor.role)
    return receivable_service.create_receivable(
        db=db,
        unit_id=unit_id,
        payload=payload,
        actor_user_id=actor.id,
        is_owner=is_owner,
    )


@router.get(
    "/{id}",
    response_model=ReceivableResponse,
    summary="Detalhes de um título de fiado com histórico de amortizações",
)
def get_receivable(
    unit_id: uuid.UUID,
    id: uuid.UUID,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
) -> ReceivableResponse:
    return receivable_service.get_receivable(
        db=db,
        unit_id=unit_id,
        receivable_id=id,
    )


@router.post(
    "/{id}/payments",
    response_model=ReceivablePaymentResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Registra amortização ou quitação de fiado com entrada automática no caixa",
)
def create_receivable_payment(
    unit_id: uuid.UUID,
    id: uuid.UUID,
    payload: CreateReceivablePaymentRequest,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
) -> ReceivablePaymentResponse:
    return receivable_service.create_payment(
        db=db,
        unit_id=unit_id,
        receivable_id=id,
        payload=payload,
        actor_user_id=actor.id,
    )
