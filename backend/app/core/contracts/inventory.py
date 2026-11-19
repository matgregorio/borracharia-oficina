from dataclasses import dataclass
from decimal import Decimal
from typing import Protocol
import uuid
from sqlalchemy.orm import Session


@dataclass(frozen=True)
class InventoryItemSnapshot:
    product_id: uuid.UUID
    unit_id: uuid.UUID
    name: str
    sale_price: Decimal
    cost_price: Decimal
    stock_quantity: int
    is_active: bool
    ncm: str | None
    cfop: str | None
    unit_measure: str
    cest: str | None = None
    sku: str | None = None


class InventoryServiceContract(Protocol):
    """Contrato abstrato do módulo de estoque consumido por OS e Faturamento."""

    def get_product_snapshot(
        self,
        db: Session,
        unit_id: uuid.UUID,
        product_id: uuid.UUID,
    ) -> InventoryItemSnapshot | None:
        """Retorna snapshot imutável do produto para composição de item em OS/Orçamento/Fiscal."""
        ...

    def get_products_snapshots(
        self,
        db: Session,
        unit_id: uuid.UUID,
        product_ids: list[uuid.UUID],
    ) -> dict[uuid.UUID, InventoryItemSnapshot]:
        """Retorna mapa de snapshots imutáveis indexado por product_id na unidade."""
        ...

    def deduct_for_work_order(
        self,
        db: Session,
        unit_id: uuid.UUID,
        work_order_id: uuid.UUID,
        items: list[tuple[uuid.UUID, int]],
        actor_user_id: uuid.UUID,
    ) -> dict[uuid.UUID, Decimal]:
        """Realiza baixa atômica de estoque por OS finalizada em SELECT ... FOR UPDATE.

        Retorna dicionário mapeando product_id para o cost_price congelado no momento da baixa.
        Levanta AppException(409, 'INSUFFICIENT_STOCK') se algum produto não tiver saldo suficiente.
        """
        ...

    def reverse_for_work_order(
        self,
        db: Session,
        unit_id: uuid.UUID,
        work_order_id: uuid.UUID,
        items: list[tuple[uuid.UUID, int]],
        actor_user_id: uuid.UUID,
    ) -> None:
        """Estorna movimentações de OS cancelada em transação atômica."""
        ...
