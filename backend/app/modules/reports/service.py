from datetime import date, datetime, time, timezone
from decimal import Decimal

import sqlalchemy as sa
from sqlalchemy.orm import Session
import uuid

from app.core.clients.models import Client
from app.modules.cash_register.models import CashMovement, CashMovementType
from app.modules.receivables.models import Receivable, ReceivableStatus
from app.modules.reports.schemas import (
    CashSummaryReportResponse,
    ClientReceivableSummary,
    DreReportResponse,
    ReceivablesReportResponse,
    TopReportItem,
)
from app.modules.work_orders.models import (
    WorkOrder,
    WorkOrderItem,
    WorkOrderItemType,
    WorkOrderStatus,
)


def format_decimal(value: Decimal | None) -> str:
    if value is None:
        return "0.00"
    return f"{value:.2f}"


class ReportService:
    """Serviço de relatórios financeiros e gerenciais da oficina."""

    def get_cash_summary(
        self,
        db: Session,
        unit_id: uuid.UUID,
        start_date: date | None = None,
        end_date: date | None = None,
    ) -> CashSummaryReportResponse:
        query = sa.select(CashMovement).where(CashMovement.unit_id == unit_id)

        if start_date:
            dt_start = datetime.combine(start_date, time.min, tzinfo=timezone.utc)
            query = query.where(CashMovement.created_at >= dt_start)
        if end_date:
            dt_end = datetime.combine(end_date, time.max, tzinfo=timezone.utc)
            query = query.where(CashMovement.created_at <= dt_end)

        movements = db.execute(query).scalars().all()

        total_inflows = Decimal("0.00")
        total_outflows = Decimal("0.00")
        by_payment: dict[str, Decimal] = {}
        by_category: dict[str, Decimal] = {}

        for m in movements:
            amount = m.amount
            if m.movement_type == CashMovementType.INFLOW.value:
                total_inflows += amount
            else:
                total_outflows += amount

            by_payment[m.payment_method] = by_payment.get(m.payment_method, Decimal("0.00")) + amount
            by_category[m.category] = by_category.get(m.category, Decimal("0.00")) + amount

        net_balance = total_inflows - total_outflows

        return CashSummaryReportResponse(
            start_date=start_date,
            end_date=end_date,
            total_inflows=format_decimal(total_inflows),
            total_outflows=format_decimal(total_outflows),
            net_balance=format_decimal(net_balance),
            by_payment_method={k: format_decimal(v) for k, v in by_payment.items()},
            by_category={k: format_decimal(v) for k, v in by_category.items()},
        )

    def get_dre(
        self,
        db: Session,
        unit_id: uuid.UUID,
        start_date: date | None = None,
        end_date: date | None = None,
    ) -> DreReportResponse:
        # 1. Faturamento bruto e custos de peças a partir das OSs concluídas
        wo_query = sa.select(WorkOrder).where(
            WorkOrder.unit_id == unit_id,
            WorkOrder.status == WorkOrderStatus.COMPLETED.value,
        )

        if start_date:
            dt_start = datetime.combine(start_date, time.min, tzinfo=timezone.utc)
            wo_query = wo_query.where(WorkOrder.created_at >= dt_start)
        if end_date:
            dt_end = datetime.combine(end_date, time.max, tzinfo=timezone.utc)
            wo_query = wo_query.where(WorkOrder.created_at <= dt_end)

        work_orders = db.execute(wo_query).scalars().all()

        gross_revenue = Decimal("0.00")
        parts_cost = Decimal("0.00")
        services_agg: dict[str, dict] = {}
        products_agg: dict[str, dict] = {}

        for wo in work_orders:
            gross_revenue += wo.total_amount
            for item in wo.items:
                item_name = (item.name or "Item").strip() or "Item"
                item_total = item.total_price or (item.unit_price * Decimal(item.quantity))
                if item.item_type == WorkOrderItemType.PRODUCT.value:
                    item_cost = (item.cost_price or Decimal("0.00")) * Decimal(item.quantity)
                    parts_cost += item_cost
                    entry = products_agg.setdefault(
                        item_name, {"count": 0, "total": Decimal("0.00")}
                    )
                    entry["count"] += int(item.quantity)
                    entry["total"] += item_total
                else:
                    entry = services_agg.setdefault(
                        item_name, {"count": 0, "total": Decimal("0.00")}
                    )
                    entry["count"] += int(item.quantity)
                    entry["total"] += item_total

        top_services = [
            TopReportItem(
                name=name,
                count=data["count"],
                total=format_decimal(data["total"]),
            )
            for name, data in sorted(
                services_agg.items(),
                key=lambda kv: (kv[1]["total"], kv[1]["count"]),
                reverse=True,
            )[:5]
        ]
        top_products = [
            TopReportItem(
                name=name,
                count=data["count"],
                total=format_decimal(data["total"]),
            )
            for name, data in sorted(
                products_agg.items(),
                key=lambda kv: (kv[1]["total"], kv[1]["count"]),
                reverse=True,
            )[:5]
        ]

        gross_margin = gross_revenue - parts_cost
        if gross_revenue > Decimal("0.00"):
            gross_margin_percent = (gross_margin / gross_revenue) * Decimal("100.00")
        else:
            gross_margin_percent = Decimal("0.00")

        # 2. Despesas operacionais a partir das saídas registradas no caixa
        exp_query = sa.select(
            sa.func.coalesce(sa.func.sum(CashMovement.amount), Decimal("0.00"))
        ).where(
            CashMovement.unit_id == unit_id,
            CashMovement.movement_type == CashMovementType.OUTFLOW.value,
        )

        if start_date:
            dt_start = datetime.combine(start_date, time.min, tzinfo=timezone.utc)
            exp_query = exp_query.where(CashMovement.created_at >= dt_start)
        if end_date:
            dt_end = datetime.combine(end_date, time.max, tzinfo=timezone.utc)
            exp_query = exp_query.where(CashMovement.created_at <= dt_end)

        operating_expenses = Decimal(db.execute(exp_query).scalar_one())

        net_profit = gross_margin - operating_expenses
        if gross_revenue > Decimal("0.00"):
            net_margin_percent = (net_profit / gross_revenue) * Decimal("100.00")
        else:
            net_margin_percent = Decimal("0.00")

        return DreReportResponse(
            start_date=start_date,
            end_date=end_date,
            gross_revenue=format_decimal(gross_revenue),
            parts_cost=format_decimal(parts_cost),
            gross_margin=format_decimal(gross_margin),
            gross_margin_percent=format_decimal(gross_margin_percent),
            operating_expenses=format_decimal(operating_expenses),
            net_profit=format_decimal(net_profit),
            net_margin_percent=format_decimal(net_margin_percent),
            top_services=top_services,
            top_products=top_products,
        )

    def get_receivables_report(
        self,
        db: Session,
        unit_id: uuid.UUID,
    ) -> ReceivablesReportResponse:
        today = date.today()

        receivables = db.execute(
            sa.select(Receivable)
            .outerjoin(Client, Receivable.client_id == Client.id)
            .where(
                Receivable.unit_id == unit_id,
                Receivable.status.in_([ReceivableStatus.PENDING.value, ReceivableStatus.PARTIALLY_PAID.value]),
            )
        ).scalars().all()

        total_receivable = Decimal("0.00")
        overdue_amount = Decimal("0.00")
        overdue_count = 0

        clients_dict: dict[str, dict] = {}

        for r in receivables:
            balance = r.current_balance
            total_receivable += balance
            is_overdue = r.due_date < today

            if is_overdue:
                overdue_amount += balance
                overdue_count += 1

            group_key = str(r.client_id) if r.client_id else f"avulso:{r.customer_name or 'Cliente Avulso'}"
            if group_key not in clients_dict:
                clients_dict[group_key] = {
                    "client_id": r.client_id,
                    "client_name": (
                        r.client.full_name
                        if r.client
                        else (r.customer_name or "Cliente Avulso")
                    ),
                    "total_debt": Decimal("0.00"),
                    "overdue_debt": Decimal("0.00"),
                    "oldest_due_date": r.due_date,
                }

            clients_dict[group_key]["total_debt"] += balance
            if is_overdue:
                clients_dict[group_key]["overdue_debt"] += balance

            if r.due_date < clients_dict[group_key]["oldest_due_date"]:
                clients_dict[group_key]["oldest_due_date"] = r.due_date

        summary_list = [
            ClientReceivableSummary(
                client_id=v["client_id"],
                client_name=v["client_name"],
                total_debt=format_decimal(v["total_debt"]),
                overdue_debt=format_decimal(v["overdue_debt"]),
                oldest_due_date=v["oldest_due_date"],
            )
            for v in clients_dict.values()
        ]

        summary_list.sort(key=lambda x: Decimal(x.overdue_debt), reverse=True)

        return ReceivablesReportResponse(
            total_receivable=format_decimal(total_receivable),
            overdue_amount=format_decimal(overdue_amount),
            overdue_count=overdue_count,
            clients_summary=summary_list,
        )


report_service = ReportService()
