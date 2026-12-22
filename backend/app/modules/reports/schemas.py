from datetime import date
from decimal import Decimal
import uuid

from pydantic import BaseModel


class ClientReceivableSummary(BaseModel):
    client_id: uuid.UUID | None = None
    client_name: str
    total_debt: str
    overdue_debt: str
    oldest_due_date: date


class TopReportItem(BaseModel):
    name: str
    count: int
    total: str


class CashSummaryReportResponse(BaseModel):
    start_date: date | None = None
    end_date: date | None = None
    total_inflows: str
    total_outflows: str
    net_balance: str
    by_payment_method: dict[str, str]
    by_category: dict[str, str]


class DreReportResponse(BaseModel):
    start_date: date | None = None
    end_date: date | None = None
    gross_revenue: str
    parts_cost: str
    gross_margin: str
    gross_margin_percent: str
    operating_expenses: str
    net_profit: str
    net_margin_percent: str
    top_services: list[TopReportItem] = []
    top_products: list[TopReportItem] = []


class ReceivablesReportResponse(BaseModel):
    total_receivable: str
    overdue_amount: str
    overdue_count: int
    clients_summary: list[ClientReceivableSummary]
