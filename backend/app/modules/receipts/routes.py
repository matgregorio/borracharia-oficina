import uuid

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.auth.dependencies import get_current_user, require_module_enabled
from app.core.users.models import User
from app.database import get_db
from app.modules.receipts.schemas import (
    ReceivablePaymentReceiptResponse,
    WorkOrderReceiptResponse,
)
from app.modules.receipts.service import receipt_service

router = APIRouter(
    prefix="/api/v1/units/{unit_id}/receipts",
    tags=["Receipts"],
    dependencies=[
        Depends(require_module_enabled("receipts")),
    ],
)


@router.get(
    "/work-order/{id}",
    response_model=WorkOrderReceiptResponse,
    summary="Retorna dados estruturados para emissão de recibo de Ordem de Serviço concluída",
)
def get_work_order_receipt(
    unit_id: uuid.UUID,
    id: uuid.UUID,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
) -> WorkOrderReceiptResponse:
    return receipt_service.get_work_order_receipt(
        db=db,
        unit_id=unit_id,
        work_order_id=id,
    )


@router.get(
    "/receivable-payment/{id}",
    response_model=ReceivablePaymentReceiptResponse,
    summary="Retorna dados estruturados para emissão de recibo de quitação/amortização de fiado",
)
def get_receivable_payment_receipt(
    unit_id: uuid.UUID,
    id: uuid.UUID,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
) -> ReceivablePaymentReceiptResponse:
    return receipt_service.get_receivable_payment_receipt(
        db=db,
        unit_id=unit_id,
        payment_id=id,
    )
