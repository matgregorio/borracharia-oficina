from datetime import date
import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.auth.dependencies import require_module_enabled, require_owner
from app.core.users.models import User
from app.database import get_db
from app.modules.reports.schemas import (
    CashSummaryReportResponse,
    DreReportResponse,
    ReceivablesReportResponse,
)
from app.modules.reports.service import report_service

router = APIRouter(
    prefix="/api/v1/units/{unit_id}/reports",
    tags=["Reports"],
    dependencies=[
        Depends(require_module_enabled("reports")),
        Depends(require_owner),
    ],
)


@router.get(
    "/cash-summary",
    response_model=CashSummaryReportResponse,
    summary="Resumo consolidado de entradas, saídas e formas de pagamento no período (Restrito OWNER)",
)
def get_cash_summary_report(
    unit_id: uuid.UUID,
    start_date: date | None = Query(None),
    end_date: date | None = Query(None),
    db: Session = Depends(get_db),
    actor: User = Depends(require_owner),
) -> CashSummaryReportResponse:
    return report_service.get_cash_summary(
        db=db,
        unit_id=unit_id,
        start_date=start_date,
        end_date=end_date,
    )


@router.get(
    "/dre",
    response_model=DreReportResponse,
    summary="Demonstrativo de Resultado do Exercício (Receitas, Custos de Peças, Despesas, Lucro Líquido) (Restrito OWNER)",
)
def get_dre_report(
    unit_id: uuid.UUID,
    start_date: date | None = Query(None),
    end_date: date | None = Query(None),
    db: Session = Depends(get_db),
    actor: User = Depends(require_owner),
) -> DreReportResponse:
    return report_service.get_dre(
        db=db,
        unit_id=unit_id,
        start_date=start_date,
        end_date=end_date,
    )


@router.get(
    "/receivables",
    response_model=ReceivablesReportResponse,
    summary="Relatório de fiado, inadimplência e clientes com saldo devedor atrasado (Restrito OWNER)",
)
def get_receivables_report(
    unit_id: uuid.UUID,
    db: Session = Depends(get_db),
    actor: User = Depends(require_owner),
) -> ReceivablesReportResponse:
    return report_service.get_receivables_report(
        db=db,
        unit_id=unit_id,
    )
