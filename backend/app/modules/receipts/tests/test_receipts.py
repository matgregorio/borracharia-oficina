from datetime import date, timedelta
from decimal import Decimal
import uuid
from fastapi.testclient import TestClient
import pytest
from sqlalchemy.orm import Session

from app.core.clients.models import Client
from app.core.units.models import Unit
from app.core.vehicles.models import Vehicle, VehicleType
from app.modules.inventory.models import Product, ProductCategory
from app.modules.work_orders.models import WorkOrder, WorkOrderItem, WorkOrderStatus
from tests.conftest import login_and_get_tokens


def test_work_order_receipt_and_receivable_payment_receipt(
    client: TestClient, db_session: Session, seed_core_data: dict
) -> None:
    owner_tokens = login_and_get_tokens(client, "dono")
    headers = {"Authorization": f"Bearer {owner_tokens['access_token']}"}

    borr: Unit = seed_core_data["borracharia"]
    owner = seed_core_data["owner"]

    c = Client(full_name="Marcos Vinicius", phone="11999994444", created_by=owner.id, is_active=True)
    db_session.add(c)
    db_session.flush()

    v = Vehicle(
        client_id=c.id,
        license_plate="REC9988",
        vehicle_type=VehicleType.CAR.value,
        brand="Fiat",
        model="Uno",
        is_active=True,
    )
    db_session.add(v)
    db_session.flush()

    # Cria OS aberta
    wo = WorkOrder(
        unit_id=borr.id,
        number=10,
        client_id=c.id,
        vehicle_id=v.id,
        status=WorkOrderStatus.OPEN.value,
        description="Troca de 2 pneus e válvulas",
        total_amount=Decimal("400.00"),
        created_by=owner.id,
    )
    db_session.add(wo)
    db_session.flush()

    # Adiciona item
    item = WorkOrderItem(
        work_order_id=wo.id,
        item_type="SERVICE",
        name="Troca e Vulcanização",
        quantity=2,
        unit_price=Decimal("200.00"),
        total_price=Decimal("400.00"),
    )
    db_session.add(item)
    db_session.commit()

    # 1. Recibo de OS que ainda não está COMPLETED -> 404 WORK_ORDER_NOT_COMPLETED
    resp_not_comp = client.get(
        f"/api/v1/units/{borr.id}/receipts/work-order/{wo.id}",
        headers=headers,
    )
    assert resp_not_comp.status_code == 404
    assert resp_not_comp.json()["code"] == "WORK_ORDER_NOT_COMPLETED"

    # Marca OS como concluída
    wo.status = WorkOrderStatus.COMPLETED.value
    db_session.commit()

    # 2. Recibo de OS concluída -> 200 OK
    resp_wo_receipt = client.get(
        f"/api/v1/units/{borr.id}/receipts/work-order/{wo.id}",
        headers=headers,
    )
    assert resp_wo_receipt.status_code == 200, resp_wo_receipt.text
    receipt_data = resp_wo_receipt.json()
    assert receipt_data["order_number"] == "#0010"
    assert receipt_data["unit_name"] == borr.name
    assert receipt_data["client_name"] == "Marcos Vinicius"
    assert receipt_data["vehicle_plate"] == "REC9988"
    assert receipt_data["total_amount"] == "400.00"
    assert len(receipt_data["items"]) == 1

    # 3. Recibo de pagamento de fiado
    # Abre caixa primeiro
    client.post(
        f"/api/v1/units/{borr.id}/cash-registers/open",
        headers=headers,
        json={"initial_balance": "100.00"},
    )

    # Cria fiado
    resp_rec = client.post(
        f"/api/v1/units/{borr.id}/receivables",
        headers=headers,
        json={
            "client_id": str(c.id),
            "amount": "200.00",
            "due_date": str(date.today() + timedelta(days=10)),
            "description": "Serviço pendente a prazo",
        },
    )
    assert resp_rec.status_code == 201
    receivable_id = resp_rec.json()["id"]

    # Registra pagamento parcial
    resp_pay = client.post(
        f"/api/v1/units/{borr.id}/receivables/{receivable_id}/payments",
        headers=headers,
        json={"amount": "80.00", "payment_method": "PIX"},
    )
    assert resp_pay.status_code == 201
    payment_id = resp_pay.json()["id"]

    # Consulta recibo de pagamento
    resp_pay_receipt = client.get(
        f"/api/v1/units/{borr.id}/receipts/receivable-payment/{payment_id}",
        headers=headers,
    )
    assert resp_pay_receipt.status_code == 200
    pay_data = resp_pay_receipt.json()
    assert pay_data["client_name"] == "Marcos Vinicius"
    assert pay_data["amount_paid"] == "80.00"
    assert pay_data["remaining_balance"] == "120.00"
    assert pay_data["payment_method"] == "PIX"
