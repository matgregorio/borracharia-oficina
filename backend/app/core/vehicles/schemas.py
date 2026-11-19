import re
import uuid
from datetime import datetime

from pydantic import BaseModel, Field, field_validator

from app.core.vehicles.models import VehicleType


def normalize_license_plate(plate: str) -> str:
    cleaned = re.sub(r"[\s-]+", "", plate).upper()
    if len(cleaned) < 7 or len(cleaned) > 10:
        raise ValueError("Placa deve conter entre 7 e 10 caracteres alfanuméricos.")
    return cleaned


class VehicleResponse(BaseModel):
    id: uuid.UUID
    client_id: uuid.UUID
    client_name: str
    license_plate: str
    vehicle_type: VehicleType
    brand: str
    model: str
    year: int | None = None
    color: str | None = None
    notes: str | None = None
    is_active: bool
    created_at: datetime


class VehicleCreateRequest(BaseModel):
    client_id: uuid.UUID
    license_plate: str = Field(..., min_length=7, max_length=10)
    vehicle_type: VehicleType
    brand: str = Field(..., min_length=1, max_length=80)
    model: str = Field(..., min_length=1, max_length=100)
    year: int | None = Field(default=None, ge=1930, le=2100)
    color: str | None = Field(default=None, max_length=40)
    notes: str | None = None

    @field_validator("license_plate")
    @classmethod
    def validate_plate(cls, value: str) -> str:
        return normalize_license_plate(value)

    @field_validator("brand", "model")
    @classmethod
    def strip_required_text(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("Campo obrigatório não pode ficar em branco.")
        return stripped


class VehicleUpdateRequest(BaseModel):
    client_id: uuid.UUID | None = None
    license_plate: str | None = Field(default=None, min_length=7, max_length=10)
    vehicle_type: VehicleType | None = None
    brand: str | None = Field(default=None, min_length=1, max_length=80)
    model: str | None = Field(default=None, min_length=1, max_length=100)
    year: int | None = Field(default=None, ge=1930, le=2100)
    color: str | None = Field(default=None, max_length=40)
    notes: str | None = None
    is_active: bool | None = None

    @field_validator("license_plate")
    @classmethod
    def validate_plate(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return normalize_license_plate(value)


class PaginatedVehiclesResponse(BaseModel):
    items: list[VehicleResponse]
    total: int
    page: int
    page_size: int
