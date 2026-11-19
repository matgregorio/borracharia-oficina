from typing import Any

from app.core.events.bus import event_bus
from app.modules.scheduling.service import on_work_order_completed

MODULE_CODE = "scheduling"
NAME = "Agendamento"
DESCRIPTION = "Agenda simples por unidade vinculada a cliente e veículo com lembretes via WhatsApp e conversão em OS em 1 toque."
PHASE = 5
DEPENDS_ON: tuple[str, ...] = ()
OWNER_ONLY = False


def register_module(app: Any) -> None:
    """Registra subscrições de eventos do módulo de agendamento."""
    event_bus.subscribe("work_order.completed", on_work_order_completed)
