from typing import Any

from app.core.contracts import service_registry
from app.core.contracts.fiscal import FiscalConfigStatusContract
from app.modules.fiscal.service import fiscal_service

MODULE_CODE = "fiscal"
NAME = "Nota Fiscal"
DESCRIPTION = "Emissão manual de NFS-e, NFC-e e NF-e (entregue desabilitado por padrão)."
PHASE = 6
DEPENDS_ON: tuple[str, ...] = ("inventory", "work_orders")
OWNER_ONLY = False


def register_module(app: Any) -> None:
    """Registra o contrato de completude fiscal no registro central de serviços."""
    service_registry.register(FiscalConfigStatusContract, fiscal_service)
