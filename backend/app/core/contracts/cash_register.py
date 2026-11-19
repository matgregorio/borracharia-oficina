from decimal import Decimal
from typing import Protocol
import uuid
from sqlalchemy.orm import Session


class CashRegisterServiceContract(Protocol):
    """Contrato abstrato do módulo de Caixa Diário."""

    def record_inflow(
        self,
        db: Session,
        unit_id: uuid.UUID,
        amount: Decimal,
        payment_method: str,
        category: str,
        description: str,
        user_id: uuid.UUID,
        reference_type: str | None = None,
        reference_id: uuid.UUID | None = None,
    ) -> uuid.UUID:
        """Registra uma movimentação de entrada no caixa atualmente aberto da unidade."""
        ...

    def record_outflow(
        self,
        db: Session,
        unit_id: uuid.UUID,
        amount: Decimal,
        payment_method: str,
        category: str,
        description: str,
        user_id: uuid.UUID,
        reference_type: str | None = None,
        reference_id: uuid.UUID | None = None,
    ) -> uuid.UUID:
        """Registra uma movimentação de saída no caixa atualmente aberto da unidade."""
        ...

    def has_open_register(self, db: Session, unit_id: uuid.UUID) -> bool:
        """Verifica se existe um caixa com status OPEN na unidade."""
        ...
