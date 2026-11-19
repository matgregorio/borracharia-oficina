from typing import Any

MODULE_CODE = "receipts"
NAME = "Recibos"
DESCRIPTION = "Geração de comprovantes de pagamento e ordens de serviço concluídas."
PHASE = 4
DEPENDS_ON: tuple[str, ...] = ("work_orders",)
OWNER_ONLY = False


def register_module(app: Any) -> None:
    """Registra módulo de recibos."""
    pass
