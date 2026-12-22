from enum import Enum
from typing import Any, Literal

from pydantic import BaseModel, Field


class AiActionType(str, Enum):
    CREATE_CLIENT = "CREATE_CLIENT"
    CREATE_VEHICLE = "CREATE_VEHICLE"
    CREATE_SCHEDULE = "CREATE_SCHEDULE"
    CREATE_WORK_ORDER = "CREATE_WORK_ORDER"
    CREATE_QUOTE = "CREATE_QUOTE"
    CREATE_CASH_MOVEMENT = "CREATE_CASH_MOVEMENT"


class AiLineItemData(BaseModel):
    item_type: Literal["SERVICE", "PRODUCT"] = "SERVICE"
    name: str = Field(..., min_length=1, max_length=150)
    quantity: int = Field(default=1, ge=1)
    unit_price: float = Field(default=0.0, ge=0.0)


class CreateClientActionData(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=150)
    phone: str = Field(default="", max_length=30)
    nickname: str | None = Field(default=None, max_length=100)
    cpf_cnpj: str | None = Field(default=None, max_length=20)
    notes: str | None = None


class CreateVehicleActionData(BaseModel):
    license_plate: str = Field(default="", max_length=10)
    model: str = Field(..., min_length=1, max_length=100)
    brand: str | None = Field(default=None, max_length=80)
    vehicle_type: Literal["CAR", "MOTORCYCLE", "TRUCK_BUS", "TRACTOR_AGRI"] | None = None
    year: int | None = Field(default=None, ge=1930, le=2100)
    color: str | None = Field(default=None, max_length=40)
    client_id: str | None = None
    client_name: str | None = None


class CreateScheduleActionData(BaseModel):
    scheduled_date: str = Field(..., description="YYYY-MM-DD")
    scheduled_time: str = Field(..., description="HH:MM")
    service_description: str = Field(..., min_length=1)
    estimated_duration_minutes: int | None = Field(default=30, ge=5, le=480)
    notes: str | None = None
    client_id: str | None = None
    client_name: str | None = None
    vehicle_id: str | None = None
    vehicle_plate: str | None = None


class CreateWorkOrderActionData(BaseModel):
    description: str = Field(..., min_length=1)
    client_id: str | None = None
    client_name: str | None = None
    vehicle_id: str | None = None
    vehicle_plate: str | None = None
    items: list[AiLineItemData] | None = None


class CreateQuoteActionData(BaseModel):
    description: str = Field(..., min_length=1)
    client_id: str | None = None
    client_name: str | None = None
    vehicle_id: str | None = None
    vehicle_plate: str | None = None
    valid_until: str | None = None
    items: list[AiLineItemData] | None = None


class CreateCashMovementActionData(BaseModel):
    type: Literal["INFLOW", "OUTFLOW"]
    amount: float = Field(..., gt=0.0)
    payment_method: str = Field(default="CASH", max_length=30)
    category: str = Field(default="Outro", max_length=40)
    description: str = Field(..., min_length=1, max_length=255)


class AiProposedAction(BaseModel):
    action_type: AiActionType
    summary: str = Field(..., min_length=1, max_length=300)
    data: dict[str, Any] = Field(default_factory=dict)


class AiInterpretResponse(BaseModel):
    transcript: str
    assistant_message: str
    actions: list[AiProposedAction] = Field(default_factory=list)
    needs_clarification: bool = False
    provider: Literal["gemini", "local_nlp"]
    form_fill: dict[str, Any] | None = None
    screen_id: str | None = None


class AiExecuteRequest(BaseModel):
    actions: list[AiProposedAction] = Field(..., min_length=1, max_length=20)


class AiExecutedItem(BaseModel):
    action_type: AiActionType
    id: str
    title: str
    subtitle: str
    route: str


class AiExecuteResponse(BaseModel):
    assistant_message: str
    created: list[AiExecutedItem] = Field(default_factory=list)


class AiPurchaseForecastItem(BaseModel):
    product_id: str | None = None
    product_name: str
    category: str = "PART"
    current_stock: int = 0
    min_stock: int = 0
    suggested_qty: int = Field(..., ge=1)
    estimated_unit_cost: float = Field(default=0.0, ge=0.0)
    estimated_total_cost: float = Field(default=0.0, ge=0.0)
    urgency: Literal["HIGH", "MEDIUM", "LOW"] = "MEDIUM"
    reason: str


class AiPurchaseForecastResponse(BaseModel):
    summary: str
    items: list[AiPurchaseForecastItem] = Field(default_factory=list)
    total_estimated_cost: float = 0.0
    provider: Literal["gemini", "local_nlp"]
    generated_at: str
