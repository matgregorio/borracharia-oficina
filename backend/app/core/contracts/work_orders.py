from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
from typing import Any, Protocol
import uuid
from sqlalchemy.orm import Session


@dataclass(frozen=True)
class WorkOrderSummary:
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
    description: str


@dataclass(frozen=True)
class WorkOrderFiscalItemSnapshot:
    """Item da OS para composição fiscal (sem custos internos ou margens)."""

    id: uuid.UUID
    item_type: str
    product_id: uuid.UUID | None
    service_code: str | None
    name: str
    quantity: int
    unit_price: Decimal
    total_price: Decimal


@dataclass(frozen=True)
class WorkOrderFiscalSnapshot:
    """Snapshot imutável de Ordem de Serviço para emissão fiscal desacoplada."""

    id: uuid.UUID
    unit_id: uuid.UUID
    number: int
    status: str
    description: str
    client_id: uuid.UUID
    client_name: str
    client_cpf_cnpj: str | None
    client_phone: str | None
    client_address: str | None
    vehicle_id: uuid.UUID
    vehicle_plate: str
    vehicle_brand: str | None
    vehicle_model: str | None
    subtotal_services: Decimal
    subtotal_products: Decimal
    discount: Decimal
    total_amount: Decimal
    opened_at: datetime
    completed_at: datetime | None
    items: list[WorkOrderFiscalItemSnapshot]

    @property
    def service_items(self) -> list[WorkOrderFiscalItemSnapshot]:
        return [item for item in self.items if item.item_type == "SERVICE"]

    @property
    def product_items(self) -> list[WorkOrderFiscalItemSnapshot]:
        return [item for item in self.items if item.item_type == "PRODUCT"]


class WorkOrderServiceContract(Protocol):
    """Contrato abstrato do módulo de Ordens de Serviço."""

    def create_from_quote(
        self,
        db: Session,
        unit_id: uuid.UUID,
        client_id: uuid.UUID,
        vehicle_id: uuid.UUID,
        description: str,
        items: list[dict[str, Any]],
        created_by: uuid.UUID,
        discount: Decimal = Decimal("0.00"),
    ) -> uuid.UUID:
        """Cria uma Ordem de Serviço convertida a partir de um orçamento aprovado."""
        ...

    def create_from_schedule(
        self,
        db: Session,
        unit_id: uuid.UUID,
        client_id: uuid.UUID,
        vehicle_id: uuid.UUID,
        description: str,
        created_by: uuid.UUID,
    ) -> tuple[uuid.UUID, int]:
        """Cria uma Ordem de Serviço convertida a partir de um agendamento.
        Retorna (work_order_id, work_order_number)."""
        ...

    def get_summary(
        self,
        db: Session,
        unit_id: uuid.UUID,
        work_order_id: uuid.UUID,
    ) -> WorkOrderSummary | None:
        """Retorna resumo da OS para WhatsApp e integrações."""
        ...

    def get_fiscal_snapshot(
        self,
        db: Session,
        unit_id: uuid.UUID,
        work_order_id: uuid.UUID,
    ) -> WorkOrderFiscalSnapshot | None:
        """Retorna snapshot fiscal completo da OS (itens separados e dados do cliente, sem custos)."""
        ...
