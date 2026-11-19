from typing import Any

from app.core.contracts import service_registry
from app.core.contracts.quotes import QuoteServiceContract
from app.modules.quotes.service import quote_service

MODULE_CODE = "quotes"
NAME = "Orçamentos"
DESCRIPTION = "Elaboração, envio e conversão rápida de orçamentos em ordens de serviço."
PHASE = 3
DEPENDS_ON: tuple[str, ...] = ("inventory", "work_orders")
OWNER_ONLY = False


def register_module(app: Any) -> None:
    """Registra contrato de serviço do módulo de orçamentos."""
    service_registry.register(QuoteServiceContract, quote_service)
