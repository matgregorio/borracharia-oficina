from datetime import datetime
from decimal import Decimal
from typing import Literal
import uuid

from pydantic import BaseModel, Field

from app.modules.cash_register.models import CashMovementType, CashRegisterStatus


class OpenCashRegisterRequest(BaseModel):
    initial_balance: Decimal = Field(..., ge=0, description="Fundo de troco inicial")
    notes: str | None = Field(None, max_length=1000)


class CashMovementResponse(BaseModel):
    id: uuid.UUID
    cash_register_id: uuid.UUID
    type: CashMovementType
    amount: str
    payment_method: str
    category: str
    description: str
    reference_type: str | None = None
    reference_id: uuid.UUID | None = None
    user_id: uuid.UUID
    created_at: datetime


class CashRegisterResponse(BaseModel):
    id: uuid.UUID
    unit_id: uuid.UUID
    user_id: uuid.UUID
    opened_at: datetime
    closed_at: datetime | None = None
    initial_balance: str
    current_balance: str
    total_inflows: str
    total_outflows: str
    status: CashRegisterStatus
    notes: str | None = None
    movements: list[CashMovementResponse] = []


class CreateCashMovementRequest(BaseModel):
    type: CashMovementType
    amount: Decimal = Field(..., gt=0)
    payment_method: str = Field(..., max_length=30)
    category: str = Field(..., max_length=40)
    description: str = Field(..., max_length=255)


class CloseCashRegisterRequest(BaseModel):
    counted_cash: Decimal = Field(..., ge=0)
    counted_pix: Decimal | None = None
    counted_cards: Decimal | None = None
    notes: str | None = Field(None, max_length=1000)


class CashRegisterCloseResponse(BaseModel):
    cash_register: CashRegisterResponse
    expected_balance: str
    counted_cash: str
    difference: str
    status: Literal["EXACT", "SHORTAGE", "SURPLUS"]


class PaginatedCashRegistersResponse(BaseModel):
    items: list[CashRegisterResponse]
    total: int
    page: int
    page_size: int
