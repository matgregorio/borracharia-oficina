from typing import Any

MODULE_CODE = "reports"
NAME = "Relatórios"
DESCRIPTION = "DRE contábil, resumo de caixa, inadimplência e indicadores de gestão (exclusivo OWNER)."
PHASE = 4
DEPENDS_ON: tuple[str, ...] = ("inventory", "work_orders", "cash_register", "receivables")
OWNER_ONLY = True


def register_module(app: Any) -> None:
    """Registra módulo de relatórios."""
    pass
