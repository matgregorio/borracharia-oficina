from datetime import datetime
from decimal import Decimal
import uuid
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.core.clients.schemas import normalize_cpf_cnpj
from app.modules.inventory.models import (
    ProductCategory,
    StockMovementType,
    TireCondition,
)


def format_decimal(value: Decimal | None) -> str | None:
    if value is None:
        return None
    return f"{value.quantize(Decimal('0.01'))}"


def calculate_margins(cost_price: Decimal, sale_price: Decimal) -> tuple[str, str]:
    margin_amount = sale_price - cost_price
    if sale_price <= Decimal("0.00"):
        margin_percent = Decimal("0.00")
    else:
        margin_percent = ((margin_amount / sale_price) * Decimal("100")).quantize(
            Decimal("0.01")
        )
    return format_decimal(margin_amount), format_decimal(margin_percent)


def _validate_photo_url(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    if len(cleaned) > 650_000:
        raise ValueError("A foto do produto excede o limite máximo permitido (~450KB).")
    lower = cleaned.lower()
    if lower.startswith(("data:image/jpeg;base64,", "data:image/jpg;base64,", "data:image/png;base64,", "data:image/webp;base64,")):
        return cleaned
    if lower.startswith(("https://", "http://")):
        return cleaned
    raise ValueError("Formato de imagem inválido. Envie JPG, PNG ou WebP.")


class MotorcycleCompatibilityItem(BaseModel):
    brand: str = Field(..., min_length=1, max_length=80)
    model: str = Field(..., min_length=1, max_length=120)
    year_start: int | None = Field(default=None, ge=1960, le=2035)
    year_end: int | None = Field(default=None, ge=1960, le=2035)

    @field_validator("brand", "model")
    @classmethod
    def strip_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Marca e modelo são obrigatórios.")
        return cleaned


# --- Suppliers ---

class SupplierResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    unit_id: uuid.UUID
    name: str
    phone: str | None = None
    cpf_cnpj: str | None = None
    notes: str | None = None
    is_active: bool
    created_at: datetime


class SupplierCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=150)
    phone: str | None = Field(default=None, max_length=30)
    cpf_cnpj: str | None = Field(default=None, max_length=20)
    notes: str | None = None

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        stripped = value.strip()
        if len(stripped) < 2:
            raise ValueError("Nome deve ter ao menos 2 caracteres.")
        return stripped

    @field_validator("cpf_cnpj")
    @classmethod
    def normalize_doc(cls, value: str | None) -> str | None:
        return normalize_cpf_cnpj(value)


class SupplierUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=150)
    phone: str | None = Field(default=None, max_length=30)
    cpf_cnpj: str | None = Field(default=None, max_length=20)
    notes: str | None = None
    is_active: bool | None = None

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        if len(stripped) < 2:
            raise ValueError("Nome deve ter ao menos 2 caracteres.")
        return stripped

    @field_validator("cpf_cnpj")
    @classmethod
    def normalize_doc(cls, value: str | None) -> str | None:
        return normalize_cpf_cnpj(value)


# --- Products ---

class ProductEmployeeResponse(BaseModel):
    id: uuid.UUID
    unit_id: uuid.UUID
    sku: str | None = None
    name: str
    category: ProductCategory
    is_tire: bool
    tire_measure: str | None = None
    tire_brand: str | None = None
    tire_model: str | None = None
    tire_condition: TireCondition | None = None
    sale_price: str
    stock_quantity: int
    min_stock_quantity: int
    is_low_stock: bool
    supplier_id: uuid.UUID | None = None
    supplier_name: str | None = None
    location: str | None = None
    unit_measure: str
    ncm: str | None = None
    cfop: str | None = None
    cest: str | None = None
    photo_url: str | None = None
    compatible_motorcycles: list[MotorcycleCompatibilityItem] = Field(default_factory=list)
    is_active: bool
    created_at: datetime


class ProductOwnerResponse(ProductEmployeeResponse):
    cost_price: str
    margin_amount: str
    margin_percent: str


class ProductCreateRequest(BaseModel):
    sku: str | None = Field(default=None, max_length=60)
    name: str = Field(..., min_length=2, max_length=150)
    category: ProductCategory
    is_tire: bool = False
    tire_measure: str | None = Field(default=None, max_length=40)
    tire_brand: str | None = Field(default=None, max_length=80)
    tire_model: str | None = Field(default=None, max_length=80)
    tire_condition: TireCondition | None = None
    cost_price: str = Field(default="0.00", pattern=r"^\d+(\.\d{1,2})?$")
    sale_price: str = Field(..., pattern=r"^\d+(\.\d{1,2})?$")
    initial_stock: int = Field(default=0, ge=0)
    min_stock_quantity: int = Field(default=0, ge=0)
    supplier_id: uuid.UUID | None = None
    location: str | None = Field(default=None, max_length=80)
    unit_measure: str = Field(default="UN", max_length=10)
    ncm: str | None = Field(default=None, max_length=10)
    cfop: str | None = Field(default=None, max_length=10)
    cest: str | None = Field(default=None, max_length=10)
    photo_url: str | None = None
    compatible_motorcycles: list[MotorcycleCompatibilityItem] = Field(default_factory=list)

    @field_validator("photo_url")
    @classmethod
    def validate_photo(cls, value: str | None) -> str | None:
        return _validate_photo_url(value)

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        stripped = value.strip()
        if len(stripped) < 2:
            raise ValueError("Nome deve ter ao menos 2 caracteres.")
        return stripped

    @field_validator("sku")
    @classmethod
    def strip_sku(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        return stripped if stripped else None


class ProductUpdateRequest(BaseModel):
    sku: str | None = Field(default=None, max_length=60)
    name: str | None = Field(default=None, min_length=2, max_length=150)
    category: ProductCategory | None = None
    is_tire: bool | None = None
    tire_measure: str | None = Field(default=None, max_length=40)
    tire_brand: str | None = Field(default=None, max_length=80)
    tire_model: str | None = Field(default=None, max_length=80)
    tire_condition: TireCondition | None = None
    cost_price: str | None = Field(default=None, pattern=r"^\d+(\.\d{1,2})?$")
    sale_price: str | None = Field(default=None, pattern=r"^\d+(\.\d{1,2})?$")
    min_stock_quantity: int | None = Field(default=None, ge=0)
    supplier_id: uuid.UUID | None = None
    location: str | None = Field(default=None, max_length=80)
    unit_measure: str | None = Field(default=None, max_length=10)
    ncm: str | None = Field(default=None, max_length=10)
    cfop: str | None = Field(default=None, max_length=10)
    cest: str | None = Field(default=None, max_length=10)
    photo_url: str | None = None
    compatible_motorcycles: list[MotorcycleCompatibilityItem] | None = None
    is_active: bool | None = None

    @field_validator("photo_url")
    @classmethod
    def validate_photo(cls, value: str | None) -> str | None:
        return _validate_photo_url(value)

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        if len(stripped) < 2:
            raise ValueError("Nome deve ter ao menos 2 caracteres.")
        return stripped

    @field_validator("sku")
    @classmethod
    def strip_sku(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        return stripped if stripped else None


class PaginatedProductsResponse(BaseModel):
    items: list[ProductOwnerResponse | ProductEmployeeResponse]
    total: int
    page: int
    page_size: int


# --- Stock Movements & Operations ---

class PurchaseEntryRequest(BaseModel):
    product_id: uuid.UUID
    quantity: int = Field(..., ge=1)
    unit_cost: str = Field(..., pattern=r"^\d+(\.\d{1,2})?$")
    update_product_cost: bool = True
    supplier_id: uuid.UUID | None = None
    invoice_number: str | None = Field(default=None, max_length=60)
    notes: str | None = Field(default=None, max_length=255)


class StockAdjustmentRequest(BaseModel):
    product_id: uuid.UUID
    quantity_delta: int | None = None
    new_quantity: int | None = Field(default=None, ge=0)
    reason: str = Field(..., min_length=3, max_length=255)

    @field_validator("reason")
    @classmethod
    def validate_adjustment(cls, value: str) -> str:
        stripped = value.strip()
        if len(stripped) < 3:
            raise ValueError("Motivo deve conter no mínimo 3 caracteres.")
        return stripped


class StockMovementEmployeeResponse(BaseModel):
    id: uuid.UUID
    unit_id: uuid.UUID
    product_id: uuid.UUID
    product_name: str
    movement_type: StockMovementType
    quantity_delta: int
    previous_quantity: int
    new_quantity: int
    supplier_id: uuid.UUID | None = None
    supplier_name: str | None = None
    invoice_number: str | None = None
    reason: str
    reference_type: str | None = None
    reference_id: str | None = None
    created_by_name: str
    created_at: datetime


class StockMovementOwnerResponse(StockMovementEmployeeResponse):
    unit_cost: str | None = None


class PaginatedStockMovementsResponse(BaseModel):
    items: list[StockMovementOwnerResponse | StockMovementEmployeeResponse]
    total: int
    page: int
    page_size: int


class InventoryAlertsResponse(BaseModel):
    low_stock_count: int
    out_of_stock_count: int
    items: list[ProductOwnerResponse | ProductEmployeeResponse]


class ProductPriceHistoryResponse(BaseModel):
    id: uuid.UUID
    unit_id: uuid.UUID
    product_id: uuid.UUID
    previous_cost_price: str | None = None
    new_cost_price: str
    previous_sale_price: str | None = None
    new_sale_price: str
    reason: str | None = None
    created_by: uuid.UUID
    created_at: datetime
