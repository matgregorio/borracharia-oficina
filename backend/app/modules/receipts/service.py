from datetime import datetime, timezone
from decimal import Decimal
import uuid

import sqlalchemy as sa
from sqlalchemy.orm import Session

from app.core.exceptions import AppException
from app.core.units.models import Unit
from app.modules.receipts.schemas import (
    ReceiptItemResponse,
    ReceivablePaymentReceiptResponse,
    WorkOrderReceiptResponse,
)
from app.modules.receivables.models import ReceivablePayment
from app.modules.work_orders.models import WorkOrder, WorkOrderStatus


def format_decimal(value: Decimal | None) -> str:
    if value is None:
        return "0.00"
    return f"{value:.2f}"


class ReceiptService:
    """Serviço gerador de recibos estruturados (HTML/PDF/Térmico)."""

    def get_work_order_receipt(
        self,
        db: Session,
        unit_id: uuid.UUID,
        work_order_id: uuid.UUID,
    ) -> WorkOrderReceiptResponse:
        wo = db.execute(
            sa.select(WorkOrder).where(
                WorkOrder.unit_id == unit_id,
                WorkOrder.id == work_order_id,
            )
        ).scalar_one_or_none()

        if not wo or wo.status != WorkOrderStatus.COMPLETED.value:
            raise AppException(
                status_code=404,
                code="WORK_ORDER_NOT_COMPLETED",
                message="Ordem de serviço não encontrada ou ainda não concluída.",
            )

        unit = db.get(Unit, unit_id)
        unit_name = unit.name if unit else "Oficina"
        unit_phone = unit.phone if unit else None

        items_dto = [
            ReceiptItemResponse(
                name=item.name,
                quantity=item.quantity,
                unit_price=format_decimal(item.unit_price),
                total_price=format_decimal(item.total_price),
            )
            for item in wo.items
        ]

        completed_time = wo.completed_at or wo.updated_at or datetime.now(timezone.utc)

        return WorkOrderReceiptResponse(
            work_order_id=wo.id,
            order_number=f"#{wo.number:04d}",
            unit_name=unit_name,
            unit_cnpj=None,
            unit_phone=unit_phone,
            client_name=wo.client.full_name if wo.client else "Cliente",
            client_phone=wo.client.phone if wo.client else None,
            vehicle_plate=wo.vehicle.license_plate if wo.vehicle else "S/P",
            vehicle_model=wo.vehicle.model if wo.vehicle else None,
            items=items_dto,
            total_amount=format_decimal(wo.total_amount),
            payment_method="DINHEIRO",
            completed_at=completed_time,
            warranty_days=getattr(wo, "warranty_days", None),
            warranty_expires_at=getattr(wo, "warranty_expires_at", None),
            next_revision_date=getattr(wo, "next_revision_date", None),
            next_revision_note=getattr(wo, "next_revision_note", None),
            receipt_url=f"/api/v1/units/{unit_id}/receipts/work-order/{wo.id}",
        )

    def get_receivable_payment_receipt(
        self,
        db: Session,
        unit_id: uuid.UUID,
        payment_id: uuid.UUID,
    ) -> ReceivablePaymentReceiptResponse:
        payment = db.execute(
            sa.select(ReceivablePayment).where(ReceivablePayment.id == payment_id)
        ).scalar_one_or_none()

        if not payment or payment.receivable.unit_id != unit_id:
            raise AppException(
                status_code=404,
                code="RECEIVABLE_PAYMENT_NOT_FOUND",
                message="Comprovante de pagamento não encontrado.",
            )

        unit = db.get(Unit, unit_id)
        unit_name = unit.name if unit else "Oficina"
        client_name = payment.receivable.client.full_name if payment.receivable.client else "Cliente"

        return ReceivablePaymentReceiptResponse(
            payment_id=payment.id,
            receivable_id=payment.receivable_id,
            unit_name=unit_name,
            client_name=client_name,
            amount_paid=format_decimal(payment.amount),
            remaining_balance=format_decimal(payment.receivable.current_balance),
            payment_method=payment.payment_method,
            paid_at=payment.created_at,
        )


receipt_service = ReceiptService()
