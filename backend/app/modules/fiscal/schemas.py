from datetime import datetime
from decimal import Decimal
import re
import uuid

from pydantic import BaseModel, Field, field_validator

from app.modules.fiscal.enums import (
    FiscalAttemptOperation,
    FiscalAttemptStatus,
    FiscalDocumentStatus,
    FiscalDocumentType,
    FiscalEnvironment,
    FiscalTaxRegime,
)

_DIGITS_RE = re.compile(r"\D+")


def digits_only(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = _DIGITS_RE.sub("", value)
    return cleaned if cleaned else None


def strip_optional(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    return cleaned if cleaned else None


def format_decimal(value: Decimal | None) -> str | None:
    if value is None:
        return None
    return f"{Decimal(value).quantize(Decimal('0.01'))}"


class FiscalUnitConfigResponse(BaseModel):
    id: uuid.UUID | None = None
    unit_id: uuid.UUID
    cnpj: str | None = None
    legal_name: str | None = None
    trade_name: str | None = None
    state_registration: str | None = None
    municipal_registration: str | None = None
    cnae_main: str | None = None
    tax_regime: FiscalTaxRegime | None = None
    cep: str | None = None
    street: str | None = None
    address_number: str | None = None
    complement: str | None = None
    neighborhood: str | None = None
    city: str | None = None
    city_ibge_code: str | None = None
    state: str | None = None
    phone: str | None = None
    email: str | None = None
    environment: FiscalEnvironment = FiscalEnvironment.HOMOLOGATION
    production_confirmed_at: datetime | None = None
    production_confirmed_by: uuid.UUID | None = None
    provider_name: str = "fake"
    provider_account_id: str | None = None
    has_provider_credentials: bool = False
    csc_id: str | None = None
    has_csc: bool = False
    has_certificate: bool = False
    has_certificate_password: bool = False
    certificate_filename: str | None = None
    certificate_subject: str | None = None
    certificate_expires_at: datetime | None = None
    certificate_uploaded_at: datetime | None = None
    nfse_enabled: bool = False
    nfse_series: str = "1"
    nfse_next_number: int = 1
    nfce_enabled: bool = False
    nfce_series: str = "1"
    nfce_next_number: int = 1
    nfe_enabled: bool = False
    nfe_series: str = "1"
    nfe_next_number: int = 1
    default_service_code: str | None = None
    default_iss_rate: str | None = None
    default_ncm: str | None = None
    default_cfop_product: str | None = None
    default_csosn: str | None = None
    is_complete: bool = False
    missing_fields: list[str] = Field(default_factory=list)
    updated_at: datetime | None = None


class FiscalUnitConfigUpdateRequest(BaseModel):
    cnpj: str | None = Field(default=None, max_length=18)
    legal_name: str | None = Field(default=None, max_length=200)
    trade_name: str | None = Field(default=None, max_length=200)
    state_registration: str | None = Field(default=None, max_length=30)
    municipal_registration: str | None = Field(default=None, max_length=30)
    cnae_main: str | None = Field(default=None, max_length=20)
    tax_regime: FiscalTaxRegime | None = None
    cep: str | None = Field(default=None, max_length=10)
    street: str | None = Field(default=None, max_length=200)
    address_number: str | None = Field(default=None, max_length=20)
    complement: str | None = Field(default=None, max_length=100)
    neighborhood: str | None = Field(default=None, max_length=100)
    city: str | None = Field(default=None, max_length=100)
    city_ibge_code: str | None = Field(default=None, max_length=10)
    state: str | None = Field(default=None, max_length=2)
    phone: str | None = Field(default=None, max_length=30)
    email: str | None = Field(default=None, max_length=150)
    provider_account_id: str | None = Field(default=None, max_length=120)
    provider_api_key: str | None = None
    provider_api_secret: str | None = None
    csc_id: str | None = Field(default=None, max_length=20)
    csc_token: str | None = None
    nfse_enabled: bool = False
    nfse_series: str = Field(default="1", min_length=1, max_length=10)
    nfse_next_number: int = Field(default=1, ge=1)
    nfce_enabled: bool = False
    nfce_series: str = Field(default="1", min_length=1, max_length=10)
    nfce_next_number: int = Field(default=1, ge=1)
    nfe_enabled: bool = False
    nfe_series: str = Field(default="1", min_length=1, max_length=10)
    nfe_next_number: int = Field(default=1, ge=1)
    default_service_code: str | None = Field(default=None, max_length=20)
    default_iss_rate: str | None = Field(default=None, pattern=r"^\d+(\.\d{1,2})?$")
    default_ncm: str | None = Field(default=None, max_length=10)
    default_cfop_product: str | None = Field(default=None, max_length=10)
    default_csosn: str | None = Field(default=None, max_length=10)

    @field_validator("cnpj")
    @classmethod
    def validate_cnpj(cls, v: str | None) -> str | None:
        cleaned = digits_only(v)
        if cleaned is not None and len(cleaned) != 14:
            raise ValueError("CNPJ deve conter exatamente 14 dígitos.")
        return cleaned

    @field_validator("cep")
    @classmethod
    def validate_cep(cls, v: str | None) -> str | None:
        cleaned = digits_only(v)
        if cleaned is not None and len(cleaned) != 8:
            raise ValueError("CEP deve conter exatamente 8 dígitos.")
        return cleaned

    @field_validator("city_ibge_code")
    @classmethod
    def validate_ibge(cls, v: str | None) -> str | None:
        cleaned = digits_only(v)
        if cleaned is not None and len(cleaned) != 7:
            raise ValueError("Código IBGE do município deve conter 7 dígitos.")
        return cleaned

    @field_validator("state")
    @classmethod
    def normalize_state(cls, v: str | None) -> str | None:
        cleaned = strip_optional(v)
        if cleaned is not None:
            cleaned = cleaned.upper()
            if len(cleaned) != 2 or not cleaned.isalpha():
                raise ValueError("UF deve conter 2 letras (ex.: SP, MG).")
        return cleaned

    @field_validator("default_iss_rate")
    @classmethod
    def validate_iss_rate(cls, v: str | None) -> str | None:
        if v is None:
            return None
        val = Decimal(v)
        if val < Decimal("0.00") or val > Decimal("100.00"):
            raise ValueError("Alíquota ISS deve estar entre 0.00 e 100.00.")
        return f"{val.quantize(Decimal('0.01'))}"

    @field_validator("default_ncm", "default_cfop_product")
    @classmethod
    def normalize_numeric_codes(cls, v: str | None) -> str | None:
        return digits_only(v)

    @field_validator(
        "legal_name",
        "trade_name",
        "state_registration",
        "municipal_registration",
        "cnae_main",
        "street",
        "address_number",
        "complement",
        "neighborhood",
        "city",
        "phone",
        "email",
        "provider_account_id",
        "csc_id",
        "default_service_code",
        "default_csosn",
    )
    @classmethod
    def strip_strings(cls, v: str | None) -> str | None:
        return strip_optional(v)

    @field_validator("nfse_series", "nfce_series", "nfe_series")
    @classmethod
    def strip_series(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Série da nota não pode ficar vazia.")
        return cleaned


class FiscalEnvironmentUpdateRequest(BaseModel):
    environment: FiscalEnvironment
    confirm_production: bool = False
    confirmation_phrase: str | None = None


class FiscalRecipientOverride(BaseModel):
    full_name: str | None = Field(default=None, max_length=150)
    cpf_cnpj: str | None = Field(default=None, max_length=18)
    ie_indicator: str | None = Field(default=None, pattern=r"^(1|2|9)$")
    cep: str | None = Field(default=None, max_length=10)
    street: str | None = Field(default=None, max_length=200)
    number: str | None = Field(default=None, max_length=20)
    complement: str | None = Field(default=None, max_length=100)
    neighborhood: str | None = Field(default=None, max_length=100)
    city: str | None = Field(default=None, max_length=100)
    city_ibge_code: str | None = Field(default=None, max_length=10)
    state: str | None = Field(default=None, max_length=2)

    @field_validator("cpf_cnpj")
    @classmethod
    def normalize_doc(cls, v: str | None) -> str | None:
        cleaned = digits_only(v)
        if cleaned is not None and len(cleaned) not in (11, 14):
            raise ValueError("CPF/CNPJ do destinatário deve ter 11 ou 14 dígitos.")
        return cleaned

    @field_validator("cep", "city_ibge_code")
    @classmethod
    def normalize_digits(cls, v: str | None) -> str | None:
        return digits_only(v)

    @field_validator("state")
    @classmethod
    def normalize_uf(cls, v: str | None) -> str | None:
        cleaned = strip_optional(v)
        return cleaned.upper() if cleaned else None


class FiscalEmitRequest(BaseModel):
    doc_type: FiscalDocumentType
    service_code_override: str | None = Field(default=None, max_length=20)
    recipient_override: FiscalRecipientOverride | None = None
    simulation_mode: str | None = Field(default=None, pattern=r"^(AUTHORIZE|REJECT|ASYNC_DELAY)$")


class FiscalCancelRequest(BaseModel):
    reason: str = Field(..., max_length=500)


class FiscalDocumentItemSnapshot(BaseModel):
    item_type: str
    product_id: uuid.UUID | None = None
    name: str
    quantity: int
    unit_price: str
    total_price: str
    unit_measure: str | None = None
    ncm: str | None = None
    cfop: str | None = None
    cest: str | None = None
    service_code: str | None = None


class FiscalRecipientSnapshot(BaseModel):
    full_name: str | None = None
    cpf_cnpj: str | None = None
    ie_indicator: str | None = None
    cep: str | None = None
    street: str | None = None
    number: str | None = None
    complement: str | None = None
    neighborhood: str | None = None
    city: str | None = None
    city_ibge_code: str | None = None
    state: str | None = None


class FiscalAttemptResponse(BaseModel):
    id: uuid.UUID
    attempt_number: int
    operation: FiscalAttemptOperation
    provider_name: str
    status: FiscalAttemptStatus
    http_status: int | None = None
    provider_code: str | None = None
    provider_message: str | None = None
    actor_user_id: uuid.UUID
    created_at: datetime


class FiscalDocumentResponse(BaseModel):
    id: uuid.UUID
    unit_id: uuid.UUID
    work_order_id: uuid.UUID
    work_order_number: int | None = None
    vehicle_plate: str | None = None
    client_name: str | None = None
    doc_type: FiscalDocumentType
    environment: FiscalEnvironment
    status: FiscalDocumentStatus
    series: str
    number: int | None = None
    provider_name: str
    external_id: str | None = None
    access_key: str | None = None
    protocol_number: str | None = None
    total_services: str
    total_products: str
    discount_amount: str
    total_amount: str
    has_xml: bool
    has_pdf: bool
    last_error_code: str | None = None
    last_error_message: str | None = None
    cancellation_reason: str | None = None
    issued_at: datetime | None = None
    authorized_at: datetime | None = None
    canceled_at: datetime | None = None
    created_by: uuid.UUID
    canceled_by: uuid.UUID | None = None
    created_at: datetime
    updated_at: datetime


class FiscalDocumentDetailResponse(FiscalDocumentResponse):
    items_snapshot: list[FiscalDocumentItemSnapshot]
    recipient_snapshot: FiscalRecipientSnapshot
    attempts: list[FiscalAttemptResponse]


class PaginatedFiscalDocumentsResponse(BaseModel):
    items: list[FiscalDocumentResponse]
    total: int
    page: int
    page_size: int
