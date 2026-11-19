from datetime import date, timedelta
from decimal import Decimal
import uuid
from fastapi.testclient import TestClient
import pytest
from sqlalchemy.orm import Session

from app.core.clients.models import Client
from app.core.units.models import Unit
from app.core.vehicles.models import Vehicle, VehicleType
from app.modules.cash_register.models import CashMovement, CashMovementType, CashRegister, CashRegisterStatus
from app.modules.receivables.models import Receivable, ReceivableStatus
from app.modules.work_orders.models import WorkOrder, WorkOrderItem, WorkOrderStatus
from tests.conftest import login_and_get_tokens


def test_reports_owner_restriction_and_financial_kpis(
    client: TestClient, db_session: Session, seed_core_data: dict
) -> None:
    owner_tokens = login_and_get_tokens(client, "dono")
    owner_headers = {"Authorization": f"Bearer {owner_tokens['access_token']}"}

    emp_tokens = login_and_get_tokens(client, "func_borracharia")
    emp_headers = {"Authorization": f"Bearer {emp_tokens['access_token']}"}

    borr: Unit = seed_core_data["borracharia"]
    owner = seed_core_data["owner"]

    # 1. Funcionário recebe 403 Forbidden em todos os relatórios
    for ep in ["cash-summary", "dre", "receivables"]:
        resp_emp = client.get(
            f"/api/v1/units/{borr.id}/reports/{ep}",
            headers=emp_headers,
        )
        assert resp_emp.status_code == 403
        assert resp_emp.json()["code"] == "FORBIDDEN"

    # Prepara dados para os relatórios:
    # A. Caixa e Movimentações
    reg = CashRegister(
        unit_id=borr.id,
        status=CashRegisterStatus.OPEN.value,
        opened_by=owner.id,
        opening_balance=Decimal("100.00"),
        expected_balance=Decimal("220.00"),
        total_inflows=Decimal("150.00"),
        total_outflows=Decimal("30.00"),
    )
    db_session.add(reg)
    db_session.flush()

    mov_in = CashMovement(
        cash_register_id=reg.id,
        unit_id=borr.id,
        movement_type=CashMovementType.INFLOW.value,
        category="SERVICE_PAYMENT",
        payment_method="CASH",
        amount=Decimal("150.00"),
        description="Entrada serviço",
        created_by=owner.id,
    )
    mov_out = CashMovement(
        cash_register_id=reg.id,
        unit_id=borr.id,
        movement_type=CashMovementType.OUTFLOW.value,
        category="EXPENSE",
        payment_method="CASH",
        amount=Decimal("30.00"),
        description="Café e material",
        created_by=owner.id,
    )
    db_session.add_all([mov_in, mov_out])

    # B. OS Concluída com peças e serviços
    c = Client(full_name="Cliente DRE", phone="11999995555", created_by=owner.id, is_active=True)
    db_session.add(c)
    db_session.flush()

    v = Vehicle(
        client_id=c.id,
        license_plate="DRE1234",
        vehicle_type=VehicleType.CAR.value,
        brand="VW",
        model="Gol",
        is_active=True,
    )
    db_session.add(v)
    db_session.flush()

    wo = WorkOrder(
        unit_id=borr.id,
        number=50,
        client_id=c.id,
        vehicle_id=v.id,
        status=WorkOrderStatus.COMPLETED.value,
        description="Revisão geral e peças",
        total_amount=Decimal("500.00"),
        created_by=owner.id,
    )
    db_session.add(wo)
    db_session.flush()

    # Peça: venda R$ 300, custo R$ 180 (quantidade 2 -> custo total R$ 360)
    item_part = WorkOrderItem(
        work_order_id=wo.id,
        item_type="PRODUCT",
        name="Pneu Teste DRE",
        quantity=2,
        cost_price=Decimal("180.00"),
        unit_price=Decimal("200.00"),
        total_price=Decimal("400.00"),
    )
    # Serviço: mão de obra R$ 100
    item_serv = WorkOrderItem(
        work_order_id=wo.id,
        item_type="SERVICE",
        name="Instalação",
        quantity=1,
        unit_price=Decimal("100.00"),
        total_price=Decimal("100.00"),
    )
    db_session.add_all([item_part, item_serv])

    # C. Fiados: 1 em dia e 1 vencido
    rec_ok = Receivable(
        unit_id=borr.id,
        client_id=c.id,
        status=ReceivableStatus.PENDING.value,
        original_amount=Decimal("200.00"),
        current_balance=Decimal("200.00"),
        due_date=date.today() + timedelta(days=10),
        description="Fiado em dia",
        created_by=owner.id,
    )
    rec_late = Receivable(
        unit_id=borr.id,
        client_id=c.id,
        status=ReceivableStatus.PENDING.value,
        original_amount=Decimal("100.00"),
        current_balance=Decimal("100.00"),
        due_date=date.today() - timedelta(days=5),
        description="Fiado atrasado",
        created_by=owner.id,
    )
    db_session.add_all([rec_ok, rec_late])
    db_session.commit()

    # 2. Relatório de Resumo de Caixa
    resp_cash = client.get(
        f"/api/v1/units/{borr.id}/reports/cash-summary",
        headers=owner_headers,
    )
    assert resp_cash.status_code == 200, resp_cash.text
    cash_data = resp_cash.json()
    assert cash_data["total_inflows"] == "150.00"
    assert cash_data["total_outflows"] == "30.00"
    assert cash_data["net_balance"] == "120.00"
    assert "CASH" in cash_data["by_payment_method"]

    # 3. Relatório DRE
    resp_dre = client.get(
        f"/api/v1/units/{borr.id}/reports/dre",
        headers=owner_headers,
    )
    assert resp_dre.status_code == 200, resp_dre.text
    dre_data = resp_dre.json()
    assert dre_data["gross_revenue"] == "500.00"
    assert dre_data["parts_cost"] == "360.00"
    assert dre_data["gross_margin"] == "140.00"
    assert dre_data["operating_expenses"] == "30.00"
    assert dre_data["net_profit"] == "110.00"

    # 4. Relatório de Fiado e Inadimplência
    resp_rec_rep = client.get(
        f"/api/v1/units/{borr.id}/reports/receivables",
        headers=owner_headers,
    )
    assert resp_rec_rep.status_code == 200, resp_rec_rep.text
    rec_rep_data = resp_rec_rep.json()
    assert rec_rep_data["total_receivable"] == "300.00"
    assert rec_rep_data["overdue_amount"] == "100.00"
    assert rec_rep_data["overdue_count"] == 1
    assert len(rec_rep_data["clients_summary"]) == 1
    assert rec_rep_data["clients_summary"][0]["client_name"] == "Cliente DRE"
    assert rec_rep_data["clients_summary"][0]["overdue_debt"] == "100.00"
