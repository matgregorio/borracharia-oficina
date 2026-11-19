from typing import Any, TypeVar

TContract = TypeVar("TContract")


class ServiceRegistry:
    """Registro central de contratos abstratos para comunicação sem acoplamento entre módulos."""

    def __init__(self) -> None:
        self._providers: dict[type[Any], Any] = {}

    def register(self, contract: type[TContract], implementation: TContract) -> None:
        self._providers[contract] = implementation

    def get(self, contract: type[TContract]) -> TContract | None:
        return self._providers.get(contract)

    def clear(self) -> None:
        self._providers.clear()


service_registry = ServiceRegistry()
