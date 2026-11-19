from typing import Any

from app.core.contracts import service_registry
from app.core.contracts.inventory import InventoryServiceContract
from app.core.events.bus import event_bus
from app.modules.inventory.service import (
    inventory_service,
    on_work_order_canceled,
    on_work_order_completed,
)

MODULE_CODE = "inventory"
NAME = "Estoque"
DESCRIPTION = "Produtos, pneus, fornecedores, compras e movimentações de estoque."
PHASE = 2
DEPENDS_ON: tuple[str, ...] = ()
OWNER_ONLY = False


def register_module(app: Any) -> None:
    """Registra contrato de serviço e assinaturas de eventos do módulo de estoque."""
    service_registry.register(InventoryServiceContract, inventory_service)
    event_bus.subscribe("work_order.completed", on_work_order_completed)
    event_bus.subscribe("work_order.canceled", on_work_order_canceled)
