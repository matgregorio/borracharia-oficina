from datetime import date, datetime
from decimal import Decimal
import uuid
from pydantic import BaseModel, Field, field_validator

from app.modules.work_orders.models import FuelLevel, WorkOrderItemType, WorkOrderStatus


def format_decimal(value: Decimal | None) -> str | None:
    if value is None:
        return None
    return f"{Decimal(value):.2f}"


class WorkOrderChecklistResponse(BaseModel):
    id: uuid.UUID
    work_order_id: uuid.UUID
    fuel_level: FuelLevel | None = None
    odometer: int | None = None
    notes: str | None = None
    damage_photos: list[str] = Field(default_factory=list)
    created_at: datetime

    model_config = {"from_attributes": True}


class WorkOrderChecklistSaveRequest(BaseModel):
    fuel_level: FuelLevel | None = None
    odometer: int | None = Field(None, ge=0)
    notes: str | None = None
    damage_photos: list[str] | None = None

    @field_validator("damage_photos")
    @classmethod
    def validate_damage_photos(cls, value: list[str] | None) -> list[str] | None:
        if value is None:
            return None
        if len(value) > 4:
            raise ValueError("Máximo de 4 fotos de avarias por OS.")
        cleaned: list[str] = []
        for item in value:
            url = str(item).strip()
            if not url:
                continue
            if len(url) > 650_000:
                raise ValueError("Cada foto deve ter no máximo ~450KB.")
            low = url.lower()
            if not low.startswith(("data:image/jpeg;base64,", "data:image/jpg;base64,", "data:image/png;base64,", "data:image/webp;base64,", "https://", "http://")):
                raise ValueError("Formato de imagem inválido.")
            cleaned.append(url)
        return cleaned


class WorkOrderItemEmployeeResponse(BaseModel):
    id: uuid.UUID
    work_order_id: uuid.UUID
    item_type: WorkOrderItemType
    product_id: uuid.UUID | None = None
    service_code: str | None = None
    name: str
    quantity: int
    unit_price: str
    total_price: str
    created_at: datetime

    model_config = {"from_attributes": True}


class WorkOrderItemOwnerResponse(WorkOrderItemEmployeeResponse):
    cost_price: str | None = None


class WorkOrderEmployeeResponse(BaseModel):
    id: uuid.UUID
    unit_id: uuid.UUID
    number: int
    client_id: uuid.UUID
    client_name: str
    client_phone: str | None = None
    vehicle_id: uuid.UUID
    vehicle_plate: str
    vehicle_model: str | None = None
    status: WorkOrderStatus
    description: str
    internal_notes: str | None = None
    subtotal_services: str
    subtotal_products: str
    discount: str
    total_amount: str
    opened_at: datetime
    completed_at: datetime | None = None
    warranty_days: int | None = None
    warranty_expires_at: date | None = None
    next_revision_days: int | None = None
    next_revision_date: date | None = None
    next_revision_note: str | None = None
    created_by: uuid.UUID
    assigned_to: uuid.UUID | None = None
    created_at: datetime
    items: list[WorkOrderItemEmployeeResponse]
    checklist: WorkOrderChecklistResponse | None = None

    model_config = {"from_attributes": True}


class WorkOrderOwnerResponse(WorkOrderEmployeeResponse):
    total_cost: str
    total_profit: str
    margin_percent: str
    items: list[WorkOrderItemOwnerResponse]  # type: ignore[assignment]


class WorkOrderCreateRequest(BaseModel):
    client_id: uuid.UUID
    vehicle_id: uuid.UUID
    description: str = Field(..., min_length=2, max_length=1000)
    internal_notes: str | None = None
    assigned_to: uuid.UUID | None = None


class WorkOrderUpdateRequest(BaseModel):
    description: str | None = Field(None, min_length=2, max_length=1000)
    internal_notes: str | None = None
    assigned_to: uuid.UUID | None = None
    discount: str | None = Field(None, pattern=r"^\d+(\.\d{1,2})?$")
    warranty_days: int | None = Field(default=None, ge=0, le=1825)
    next_revision_days: int | None = Field(default=None, ge=0, le=730)
    next_revision_note: str | None = Field(default=None, max_length=255)


class WorkOrderStatusUpdateRequest(BaseModel):
    status: WorkOrderStatus
    cancellation_reason: str | None = None
    warranty_days: int | None = Field(default=None, ge=0, le=1825)
    next_revision_days: int | None = Field(default=None, ge=0, le=730)
    next_revision_note: str | None = Field(default=None, max_length=255)


class WorkOrderItemCreateRequest(BaseModel):
    item_type: WorkOrderItemType
    product_id: uuid.UUID | None = None
    service_code: str | None = Field(default=None, max_length=20)
    name: str | None = Field(default=None, max_length=150)
    quantity: int = Field(..., ge=1)
    unit_price: str = Field(..., pattern=r"^\d+(\.\d{1,2})?$")

    @field_validator("service_code")
    @classmethod
    def strip_service_code(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        return stripped if stripped else None


class PaginatedWorkOrdersResponse(BaseModel):
    items: list[WorkOrderOwnerResponse | WorkOrderEmployeeResponse]
    total: int
    page: int
    page_size: int
