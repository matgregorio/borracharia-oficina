from datetime import date, datetime
from decimal import Decimal
import uuid

from pydantic import BaseModel, Field

from app.modules.receivables.models import ReceivableStatus


class CreateReceivableRequest(BaseModel):
    client_id: uuid.UUID
    amount: Decimal = Field(..., gt=0)
    due_date: date
    description: str = Field(..., max_length=255)
    work_order_id: uuid.UUID | None = None
    approved_by: uuid.UUID | None = None


class ReceivablePaymentResponse(BaseModel):
    id: uuid.UUID
    receivable_id: uuid.UUID
    amount: str
    payment_method: str
    notes: str | None = None
    user_id: uuid.UUID
    created_at: datetime


class ReceivableResponse(BaseModel):
    id: uuid.UUID
    unit_id: uuid.UUID
    client_id: uuid.UUID
    client_name: str
    original_amount: str
    current_balance: str
    status: ReceivableStatus
    due_date: date
    description: str
    work_order_id: uuid.UUID | None = None
    created_at: datetime
    payments: list[ReceivablePaymentResponse] = []


class CreateReceivablePaymentRequest(BaseModel):
    amount: Decimal = Field(..., gt=0)
    payment_method: str = Field(..., max_length=30)
    notes: str | None = Field(None, max_length=1000)


class PaginatedReceivablesResponse(BaseModel):
    items: list[ReceivableResponse]
    total: int
    page: int
    page_size: int
    total_debt: str
