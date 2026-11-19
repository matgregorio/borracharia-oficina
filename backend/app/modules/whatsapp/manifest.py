from typing import Any

MODULE_CODE = "whatsapp"
NAME = "WhatsApp"
DESCRIPTION = "Geração de deep links e mensagens para aprovação de orçamento e aviso de OS pronta."
PHASE = 3
DEPENDS_ON: tuple[str, ...] = ("work_orders",)
OWNER_ONLY = False


def register_module(app: Any) -> None:
    """Registra módulo de WhatsApp."""
    pass
