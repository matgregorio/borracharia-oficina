from datetime import date, datetime, time
from typing import Literal
import uuid
from pydantic import BaseModel, Field

from app.modules.scheduling.models import SchedulePickupMode, ScheduleStatus


def format_time_str(val: time | str) -> str:
    if isinstance(val, time):
        return val.strftime("%H:%M")
    if isinstance(val, str):
        parts = val.split(":")
        if len(parts) >= 2:
            return f"{parts[0].zfill(2)}:{parts[1].zfill(2)}"
    return str(val)


class ScheduleCreateRequest(BaseModel):
    client_id: uuid.UUID
    vehicle_id: uuid.UUID | None = None
    scheduled_date: date
    scheduled_time: str = Field(..., description="Horário de início (HH:MM)")
    estimated_duration_minutes: int = Field(30, ge=5, le=480)
    service_description: str = Field(..., min_length=2)
    notes: str | None = None
    pickup_mode: SchedulePickupMode = SchedulePickupMode.CLIENT_BRINGS
    pickup_address: str | None = Field(default=None, max_length=255)


class ScheduleUpdateRequest(BaseModel):
    scheduled_date: date | None = None
    scheduled_time: str | None = None
    estimated_duration_minutes: int | None = Field(None, ge=5, le=480)
    service_description: str | None = None
    notes: str | None = None
    pickup_mode: SchedulePickupMode | None = None
    pickup_address: str | None = Field(default=None, max_length=255)
    status: ScheduleStatus | None = None


class ScheduleResponse(BaseModel):
    id: uuid.UUID
    unit_id: uuid.UUID
    client_id: uuid.UUID
    client_name: str
    client_phone: str | None = None
    vehicle_id: uuid.UUID | None = None
    vehicle_plate: str | None = None
    vehicle_model: str | None = None
    scheduled_date: date
    scheduled_time: str
    estimated_duration_minutes: int
    service_description: str
    notes: str | None = None
    pickup_mode: SchedulePickupMode = SchedulePickupMode.CLIENT_BRINGS
    pickup_address: str | None = None
    status: ScheduleStatus
    work_order_id: uuid.UUID | None = None
    work_order_number: int | None = None
    created_by: uuid.UUID
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class ScheduleListResponse(BaseModel):
    items: list[ScheduleResponse]
    total: int


class ScheduleConvertToWorkOrderResponse(BaseModel):
    schedule_id: uuid.UUID
    work_order_id: uuid.UUID
    work_order_number: int
    message: str


class ScheduleWhatsAppMessageResponse(BaseModel):
    schedule_id: uuid.UUID
    phone: str
    content: str
    whatsapp_url: str
