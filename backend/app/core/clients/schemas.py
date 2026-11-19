import re
import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, Field, field_validator

from app.core.vehicles.schemas import VehicleResponse


def normalize_cpf_cnpj(value: str | None) -> str | None:
    if value is None:
        return None
    digits = re.sub(r"\D+", "", value)
    return digits if digits else None


def format_decimal_str(value: Decimal | None) -> str | None:
    if value is None:
        return None
    return f"{value.quantize(Decimal('0.01'))}"


class ClientResponse(BaseModel):
    id: uuid.UUID
    full_name: str
    nickname: str | None = None
    phone: str
    cpf_cnpj: str | None = None
    notes: str | None = None
    credit_limit: str | None = None
    is_active: bool
    vehicles_count: int
    created_at: datetime


class ClientDetailResponse(ClientResponse):
    vehicles: list[VehicleResponse]


class ClientCreateRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=150)
    nickname: str | None = Field(default=None, max_length=100)
    phone: str = Field(..., min_length=8, max_length=30)
    cpf_cnpj: str | None = Field(default=None, max_length=20)
    notes: str | None = None
    credit_limit: str | None = Field(default=None, pattern=r"^\d+(\.\d{1,2})?$")

    @field_validator("full_name", "phone")
    @classmethod
    def strip_required(cls, value: str) -> str:
        return value.strip()

    @field_validator("cpf_cnpj")
    @classmethod
    def normalize_doc(cls, value: str | None) -> str | None:
        return normalize_cpf_cnpj(value)


class ClientUpdateRequest(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=150)
    nickname: str | None = Field(default=None, max_length=100)
    phone: str | None = Field(default=None, min_length=8, max_length=30)
    cpf_cnpj: str | None = Field(default=None, max_length=20)
    notes: str | None = None
    credit_limit: str | None = Field(default=None, pattern=r"^\d+(\.\d{1,2})?$")
    is_active: bool | None = None

    @field_validator("cpf_cnpj")
    @classmethod
    def normalize_doc(cls, value: str | None) -> str | None:
        return normalize_cpf_cnpj(value)


class PaginatedClientsResponse(BaseModel):
    items: list[ClientResponse]
    total: int
    page: int
    page_size: int
