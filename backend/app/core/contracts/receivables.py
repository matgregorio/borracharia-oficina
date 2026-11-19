from datetime import date
from decimal import Decimal
from typing import Protocol
import uuid
from sqlalchemy.orm import Session


class ReceivableServiceContract(Protocol):
    """Contrato abstrato do módulo de Fiado / Contas a Receber."""

    def create_receivable(
        self,
        db: Session,
        unit_id: uuid.UUID,
        client_id: uuid.UUID,
        amount: Decimal,
        due_date: date,
        description: str,
        user_id: uuid.UUID,
        work_order_id: uuid.UUID | None = None,
        approved_by: uuid.UUID | None = None,
    ) -> uuid.UUID:
        """Cria um título a receber respeitando o limite de crédito."""
        ...

    def get_client_debt(
        self,
        db: Session,
        client_id: uuid.UUID,
        unit_id: uuid.UUID | None = None,
    ) -> Decimal:
        """Retorna o saldo devedor acumulado do cliente."""
        ...
