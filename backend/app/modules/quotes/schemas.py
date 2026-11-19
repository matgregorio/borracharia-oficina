from datetime import date, datetime
from decimal import Decimal
import uuid
from pydantic import BaseModel, Field

from app.modules.quotes.models import QuoteStatus
from app.modules.work_orders.models import WorkOrderItemType


def format_decimal(value: Decimal | None) -> str | None:
    if value is None:
        return None
    return f"{Decimal(value):.2f}"


class QuoteItemResponse(BaseModel):
    id: uuid.UUID
    quote_id: uuid.UUID
    item_type: WorkOrderItemType
    product_id: uuid.UUID | None = None
    name: str
    quantity: int
    unit_price: str
    total_price: str

    model_config = {"from_attributes": True}


class QuoteResponse(BaseModel):
    id: uuid.UUID
    unit_id: uuid.UUID
    number: int
    client_id: uuid.UUID
    client_name: str
    client_phone: str | None = None
    vehicle_id: uuid.UUID
    vehicle_plate: str
    vehicle_model: str | None = None
    status: QuoteStatus
    description: str
    subtotal_services: str
    subtotal_products: str
    discount: str
    total_amount: str
    valid_until: date | None = None
    converted_work_order_id: uuid.UUID | None = None
    created_at: datetime
    items: list[QuoteItemResponse]

    model_config = {"from_attributes": True}


class QuoteItemCreateRequest(BaseModel):
    item_type: WorkOrderItemType
    product_id: uuid.UUID | None = None
    name: str = Field(..., min_length=2, max_length=150)
    quantity: int = Field(..., ge=1)
    unit_price: str = Field(..., pattern=r"^\d+(\.\d{1,2})?$")


class QuoteCreateRequest(BaseModel):
    client_id: uuid.UUID
    vehicle_id: uuid.UUID
    description: str = Field(..., min_length=2, max_length=1000)
    valid_until: date | None = None
    discount: str = Field(default="0.00", pattern=r"^\d+(\.\d{1,2})?$")
    items: list[QuoteItemCreateRequest] = Field(default_factory=list)


class QuoteUpdateRequest(BaseModel):
    description: str | None = Field(None, min_length=2, max_length=1000)
    status: QuoteStatus | None = None
    valid_until: date | None = None
    discount: str | None = Field(None, pattern=r"^\d+(\.\d{1,2})?$")


class PaginatedQuotesResponse(BaseModel):
    items: list[QuoteResponse]
    total: int
    page: int
    page_size: int
