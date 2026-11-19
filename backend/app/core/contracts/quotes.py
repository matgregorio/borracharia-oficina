from dataclasses import dataclass
from decimal import Decimal
from typing import Protocol
import datetime
import uuid
from sqlalchemy.orm import Session


@dataclass(frozen=True)
class QuoteItemSummary:
    item_type: str
    name: str
    quantity: int
    unit_price: Decimal
    total_price: Decimal


@dataclass(frozen=True)
class QuoteSummary:
    id: uuid.UUID
    unit_id: uuid.UUID
    number: int
    client_id: uuid.UUID
    client_name: str
    client_phone: str | None
    vehicle_plate: str
    vehicle_model: str | None
    status: str
    total_amount: Decimal
    valid_until: datetime.date | None
    items: list[QuoteItemSummary]


class QuoteServiceContract(Protocol):
    """Contrato abstrato do módulo de Orçamentos."""

    def get_summary(
        self,
        db: Session,
        unit_id: uuid.UUID,
        quote_id: uuid.UUID,
    ) -> QuoteSummary | None:
        """Retorna resumo do orçamento para WhatsApp e integrações."""
        ...
