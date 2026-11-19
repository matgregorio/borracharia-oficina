from typing import Any

from app.core.contracts import service_registry
from app.core.contracts.receivables import ReceivableServiceContract
from app.modules.receivables.service import receivable_service

MODULE_CODE = "receivables"
NAME = "Fiado / Contas a Receber"
DESCRIPTION = "Gestão de vendas a prazo, controle de limite de crédito, amortizações e cobrança."
PHASE = 4
DEPENDS_ON: tuple[str, ...] = ("work_orders", "cash_register")
OWNER_ONLY = False


class ReceivableContractAdapter:
    """Adaptador para o contrato ReceivableServiceContract."""

    def create_receivable(
        self,
        db: Any,
        unit_id: Any,
        client_id: Any,
        amount: Any,
        due_date: Any,
        description: Any,
        user_id: Any,
        work_order_id: Any = None,
        approved_by: Any = None,
    ) -> Any:
        return receivable_service.create_receivable_contract(
            db=db,
            unit_id=unit_id,
            client_id=client_id,
            amount=amount,
            due_date=due_date,
            description=description,
            user_id=user_id,
            work_order_id=work_order_id,
            approved_by=approved_by,
        )

    def get_client_debt(
        self,
        db: Any,
        client_id: Any,
        unit_id: Any = None,
    ) -> Any:
        return receivable_service.get_client_debt(
            db=db,
            client_id=client_id,
            unit_id=unit_id,
        )


def register_module(app: Any) -> None:
    """Registra contrato de serviço do módulo de fiado / contas a receber."""
    service_registry.register(ReceivableServiceContract, ReceivableContractAdapter())
