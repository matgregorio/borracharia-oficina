from typing import Any

from app.core.contracts import service_registry
from app.core.contracts.cash_register import CashRegisterServiceContract
from app.core.events.bus import event_bus
from app.modules.cash_register.service import (
    cash_register_service,
    on_work_order_completed,
)

MODULE_CODE = "cash_register"
NAME = "Caixa Diário"
DESCRIPTION = "Abertura de caixa, movimentações de entrada/saída, sangria e fechamento cego."
PHASE = 4
DEPENDS_ON: tuple[str, ...] = ()
OWNER_ONLY = True


def register_module(app: Any) -> None:
    """Registra contrato de serviço e eventos do módulo de caixa diário."""
    service_registry.register(CashRegisterServiceContract, cash_register_service)
    event_bus.subscribe("work_order.completed", on_work_order_completed)

