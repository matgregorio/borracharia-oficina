from typing import Any

from app.core.contracts import service_registry
from app.core.contracts.work_orders import WorkOrderServiceContract
from app.modules.work_orders.service import work_order_service

MODULE_CODE = "work_orders"
NAME = "Ordens de Serviço"
DESCRIPTION = "Abertura, acompanhamento, checklist, baixa de peças e finalização de serviços."
PHASE = 3
DEPENDS_ON: tuple[str, ...] = ("inventory",)
OWNER_ONLY = False


def register_module(app: Any) -> None:
    """Registra contrato de serviço do módulo de ordens de serviço."""
    service_registry.register(WorkOrderServiceContract, work_order_service)
