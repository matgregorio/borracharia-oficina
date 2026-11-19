from typing import Protocol
import uuid
from sqlalchemy.orm import Session


class FiscalConfigStatusContract(Protocol):
    """Contrato abstrato do módulo fiscal para verificação de completude de configuração."""

    def is_config_complete(
        self,
        db: Session,
        unit_id: uuid.UUID,
    ) -> bool:
        """Retorna True se a configuração fiscal da unidade estiver completa e válida para ativação."""
        ...
