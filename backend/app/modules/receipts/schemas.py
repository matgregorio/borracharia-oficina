from datetime import date, datetime
from decimal import Decimal
import uuid

from pydantic import BaseModel


class ReceiptItemResponse(BaseModel):
    name: str
    quantity: int | float | Decimal | str
    unit_price: str
    total_price: str


class WorkOrderReceiptResponse(BaseModel):
    work_order_id: uuid.UUID
    order_number: str
    unit_name: str
    unit_cnpj: str | None = None
    unit_phone: str | None = None
    client_name: str
    client_phone: str | None = None
    vehicle_plate: str
    vehicle_model: str | None = None
    items: list[ReceiptItemResponse]
    total_amount: str
    payment_method: str
    completed_at: datetime
    warranty_days: int | None = None
    warranty_expires_at: date | None = None
    next_revision_date: date | None = None
    next_revision_note: str | None = None
    receipt_url: str | None = None


class ReceivablePaymentReceiptResponse(BaseModel):
    payment_id: uuid.UUID
    receivable_id: uuid.UUID
    unit_name: str
    client_name: str
    amount_paid: str
    remaining_balance: str
    payment_method: str
    paid_at: datetime
