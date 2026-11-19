from collections import defaultdict
from collections.abc import Callable
from typing import Any

from sqlalchemy.orm import Session

EventHandler = Callable[[Session, dict[str, Any]], None]


class EventBus:
    """Barramento síncrono de eventos internos executado na mesma sessão SQLAlchemy."""

    def __init__(self) -> None:
        self._subscribers: dict[str, list[EventHandler]] = defaultdict(list)

    def subscribe(self, event_name: str, handler: EventHandler) -> None:
        if handler not in self._subscribers[event_name]:
            self._subscribers[event_name].append(handler)

    def publish(self, db: Session, event_name: str, payload: dict[str, Any]) -> None:
        for handler in self._subscribers.get(event_name, ()):
            handler(db, payload)

    def clear(self) -> None:
        self._subscribers.clear()


event_bus = EventBus()
