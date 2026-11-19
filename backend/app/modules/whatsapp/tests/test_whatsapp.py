from decimal import Decimal
import uuid
from fastapi.testclient import TestClient
import pytest
from sqlalchemy.orm import Session

from app.core.clients.models import Client
from app.core.units.models import Unit
from app.core.vehicles.models import Vehicle, VehicleType
from tests.conftest import login_and_get_tokens


@pytest.fixture()
def setup_whatsapp_base(client: TestClient, db_session: Session, seed_core_data: dict) -> dict:
    borracharia: Unit = seed_core_data["borracharia"]
    owner = seed_core_data["owner"]

    c1 = Client(
        full_name="Lucas Santos",
        phone="(11) 98765-4321",
        created_by=owner.id,
        is_active=True,
    )
    c_nophone = Client(
        full_name="Cliente Sem Zap",
        phone="",
        created_by=owner.id,
        is_active=True,
    )
    db_session.add_all([c1, c_nophone])
    db_session.flush()

    v1 = Vehicle(
        client_id=c1.id,
        license_plate="WPP1A23",
        vehicle_type=VehicleType.CAR.value,
        brand="Volkswagen",
        model="Gol",
        is_active=True,
    )
    v_nophone = Vehicle(
        client_id=c_nophone.id,
        license_plate="NOP1A23",
        vehicle_type=VehicleType.CAR.value,
        brand="Fiat",
        model="Mobi",
        is_active=True,
    )
    db_session.add_all([v1, v_nophone])
    db_session.commit()

    return {
        "borracharia": borracharia,
        "client": c1,
        "client_nophone": c_nophone,
        "vehicle": v1,
        "vehicle_nophone": v_nophone,
    }


def test_whatsapp_quote_send_and_work_order_ready(
    client: TestClient, setup_whatsapp_base: dict
) -> None:
    owner_tokens = login_and_get_tokens(client, "dono")
    headers = {"Authorization": f"Bearer {owner_tokens['access_token']}"}

    borr: Unit = setup_whatsapp_base["borracharia"]
    c = setup_whatsapp_base["client"]
    v = setup_whatsapp_base["vehicle"]

    # 1. Cria Orçamento
    resp_quote = client.post(
        f"/api/v1/units/{borr.id}/quotes",
        headers=headers,
        json={
            "client_id": str(c.id),
            "vehicle_id": str(v.id),
            "description": "Orçamento de alinhamento",
            "items": [
                {
                    "item_type": "SERVICE",
                    "name": "Alinhamento 3D",
                    "quantity": 1,
                    "unit_price": "75.00",
                }
            ],
        },
    )
    quote_id = resp_quote.json()["id"]

    # Dispara geração WhatsApp para o orçamento
    resp_zap_q = client.post(
        f"/api/v1/units/{borr.id}/whatsapp/messages",
        headers=headers,
        json={
            "message_type": "QUOTE_SEND",
            "reference_type": "QUOTE",
            "reference_id": quote_id,
        },
    )
    assert resp_zap_q.status_code == 201, resp_zap_q.text
    data_q = resp_zap_q.json()
    assert data_q["phone"] == "5511987654321"
    assert "https://wa.me/5511987654321?text=" in data_q["whatsapp_url"]
    assert "Orçamento #0001" in data_q["content"]

    # 2. Cria OS e conclui
    resp_wo = client.post(
        f"/api/v1/units/{borr.id}/work-orders",
        headers=headers,
        json={
            "client_id": str(c.id),
            "vehicle_id": str(v.id),
            "description": "Troca de pneu",
        },
    )
    wo_id = resp_wo.json()["id"]

    client.patch(
        f"/api/v1/units/{borr.id}/work-orders/{wo_id}/status",
        headers=headers,
        json={"status": "COMPLETED"},
    )

    # Dispara geração WhatsApp avisando que o carro está pronto
    resp_zap_wo = client.post(
        f"/api/v1/units/{borr.id}/whatsapp/messages",
        headers=headers,
        json={
            "message_type": "WORK_ORDER_READY",
            "reference_type": "WORK_ORDER",
            "reference_id": wo_id,
        },
    )
    assert resp_zap_wo.status_code == 201
    data_wo = resp_zap_wo.json()
    assert "pronto" in data_wo["content"]
    assert "https://wa.me/5511987654321?text=" in data_wo["whatsapp_url"]

    # 3. Listagem de mensagens
    resp_list = client.get(
        f"/api/v1/units/{borr.id}/whatsapp/messages", headers=headers
    )
    assert resp_list.status_code == 200
    assert resp_list.json()["total"] >= 2


def test_whatsapp_invalid_phone_block(
    client: TestClient, setup_whatsapp_base: dict
) -> None:
    owner_tokens = login_and_get_tokens(client, "dono")
    headers = {"Authorization": f"Bearer {owner_tokens['access_token']}"}

    borr: Unit = setup_whatsapp_base["borracharia"]
    c_nophone = setup_whatsapp_base["client_nophone"]
    v_nophone = setup_whatsapp_base["vehicle_nophone"]

    resp_wo = client.post(
        f"/api/v1/units/{borr.id}/work-orders",
        headers=headers,
        json={
            "client_id": str(c_nophone.id),
            "vehicle_id": str(v_nophone.id),
            "description": "OS sem telefone no cadastro",
        },
    )
    wo_id = resp_wo.json()["id"]

    resp_zap = client.post(
        f"/api/v1/units/{borr.id}/whatsapp/messages",
        headers=headers,
        json={
            "message_type": "WORK_ORDER_READY",
            "reference_type": "WORK_ORDER",
            "reference_id": wo_id,
        },
    )
    assert resp_zap.status_code == 400
    assert resp_zap.json()["code"] == "INVALID_PHONE"
