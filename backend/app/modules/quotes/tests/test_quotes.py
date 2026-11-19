from decimal import Decimal
import uuid
from fastapi.testclient import TestClient
import pytest
from sqlalchemy.orm import Session

from app.core.clients.models import Client
from app.core.modules.models import UnitModule
from app.core.units.models import Unit
from app.core.vehicles.models import Vehicle, VehicleType
from app.modules.inventory.models import Product, ProductCategory
from app.modules.quotes.models import Quote, QuoteStatus
from tests.conftest import login_and_get_tokens


@pytest.fixture()
def setup_quotes_base(client: TestClient, db_session: Session, seed_core_data: dict) -> dict:
    borracharia: Unit = seed_core_data["borracharia"]
    mecanica: Unit = seed_core_data["mecanica"]
    owner = seed_core_data["owner"]

    c1 = Client(
        full_name="Maria Silva",
        phone="11977776666",
        created_by=owner.id,
        is_active=True,
    )
    db_session.add(c1)
    db_session.flush()

    v1 = Vehicle(
        client_id=c1.id,
        license_plate="QTE1A23",
        vehicle_type=VehicleType.CAR.value,
        brand="Chevrolet",
        model="Onix",
        is_active=True,
    )
    db_session.add(v1)
    db_session.flush()

    prod = Product(
        unit_id=borracharia.id,
        sku="PNEU-1856015-QTE",
        name="Pneu 185/60 R15",
        category=ProductCategory.TIRE.value,
        cost_price=Decimal("210.00"),
        sale_price=Decimal("320.00"),
        stock_quantity=10,
        min_stock_quantity=2,
        is_active=True,
        created_by=owner.id,
    )
    db_session.add(prod)
    db_session.commit()

    return {
        "borracharia": borracharia,
        "mecanica": mecanica,
        "client": c1,
        "vehicle": v1,
        "product": prod,
    }


def test_quote_creation_listing_and_numbering(
    client: TestClient, setup_quotes_base: dict
) -> None:
    owner_tokens = login_and_get_tokens(client, "dono")
    headers = {"Authorization": f"Bearer {owner_tokens['access_token']}"}

    borr: Unit = setup_quotes_base["borracharia"]
    mec: Unit = setup_quotes_base["mecanica"]
    c = setup_quotes_base["client"]
    v = setup_quotes_base["vehicle"]

    # Cria Orçamento #1 na Borracharia
    resp_b1 = client.post(
        f"/api/v1/units/{borr.id}/quotes",
        headers=headers,
        json={
            "client_id": str(c.id),
            "vehicle_id": str(v.id),
            "description": "Orçamento de pneus novos",
            "items": [
                {
                    "item_type": "SERVICE",
                    "name": "Instalação e Valvulas",
                    "quantity": 2,
                    "unit_price": "20.00",
                }
            ],
        },
    )
    assert resp_b1.status_code == 201
    assert resp_b1.json()["number"] == 1
    assert resp_b1.json()["total_amount"] == "40.00"

    # Cria Orçamento #2 na Borracharia
    resp_b2 = client.post(
        f"/api/v1/units/{borr.id}/quotes",
        headers=headers,
        json={
            "client_id": str(c.id),
            "vehicle_id": str(v.id),
            "description": "Segundo orçamento",
        },
    )
    assert resp_b2.status_code == 201
    assert resp_b2.json()["number"] == 2

    # Cria Orçamento #1 na Mecânica (independente)
    resp_m1 = client.post(
        f"/api/v1/units/{mec.id}/quotes",
        headers=headers,
        json={
            "client_id": str(c.id),
            "vehicle_id": str(v.id),
            "description": "Orçamento Mecânica",
        },
    )
    assert resp_m1.status_code == 201
    assert resp_m1.json()["number"] == 1


def test_quote_convert_to_work_order(
    client: TestClient, db_session: Session, setup_quotes_base: dict
) -> None:
    owner_tokens = login_and_get_tokens(client, "dono")
    headers = {"Authorization": f"Bearer {owner_tokens['access_token']}"}

    borr: Unit = setup_quotes_base["borracharia"]
    c = setup_quotes_base["client"]
    v = setup_quotes_base["vehicle"]
    p: Product = setup_quotes_base["product"]

    # Cria orçamento com serviço e peça
    resp_create = client.post(
        f"/api/v1/units/{borr.id}/quotes",
        headers=headers,
        json={
            "client_id": str(c.id),
            "vehicle_id": str(v.id),
            "description": "Troca de 2 pneus e balanceamento",
            "items": [
                {
                    "item_type": "PRODUCT",
                    "product_id": str(p.id),
                    "name": p.name,
                    "quantity": 2,
                    "unit_price": "320.00",
                },
                {
                    "item_type": "SERVICE",
                    "name": "Balanceamento",
                    "quantity": 2,
                    "unit_price": "25.00",
                },
            ],
        },
    )
    assert resp_create.status_code == 201
    quote_id = resp_create.json()["id"]

    # Converte em OS com 1 clique
    resp_convert = client.post(
        f"/api/v1/units/{borr.id}/quotes/{quote_id}/convert-to-work-order",
        headers=headers,
    )
    assert resp_convert.status_code == 201, resp_convert.text
    wo_data = resp_convert.json()
    assert wo_data["status"] == "OPEN"
    assert len(wo_data["items"]) == 2
    assert wo_data["total_amount"] == "690.00"

    # Orçamento agora está CONVERTED
    resp_quote_get = client.get(
        f"/api/v1/units/{borr.id}/quotes/{quote_id}", headers=headers
    )
    assert resp_quote_get.status_code == 200
    assert resp_quote_get.json()["status"] == "CONVERTED"
    assert resp_quote_get.json()["converted_work_order_id"] == wo_data["id"]

    # Tentativa de converter novamente -> 409
    resp_reconvert = client.post(
        f"/api/v1/units/{borr.id}/quotes/{quote_id}/convert-to-work-order",
        headers=headers,
    )
    assert resp_reconvert.status_code == 409
    assert resp_reconvert.json()["code"] == "QUOTE_ALREADY_CONVERTED"

    # Tentativa de editar orçamento convertido -> 409
    resp_edit = client.patch(
        f"/api/v1/units/{borr.id}/quotes/{quote_id}",
        headers=headers,
        json={"description": "Tentativa de mudar descrição"},
    )
    assert resp_edit.status_code == 409
    assert resp_edit.json()["code"] == "QUOTE_ALREADY_CONVERTED"


def test_quote_vehicle_client_mismatch(
    client: TestClient, db_session: Session, setup_quotes_base: dict
) -> None:
    owner_tokens = login_and_get_tokens(client, "dono")
    headers = {"Authorization": f"Bearer {owner_tokens['access_token']}"}

    borr: Unit = setup_quotes_base["borracharia"]
    c1 = setup_quotes_base["client"]

    # Cria outro cliente C2
    c2 = Client(
        full_name="Outro Cliente",
        phone="11988887777",
        created_by=c1.created_by,
        is_active=True,
    )
    db_session.add(c2)
    db_session.flush()

    # Veículo V2 pertencente ao C2
    v2 = Vehicle(
        client_id=c2.id,
        license_plate="XYZ9K88",
        vehicle_type=VehicleType.CAR.value,
        brand="VW",
        model="Gol",
        is_active=True,
    )
    db_session.add(v2)
    db_session.commit()

    # Tentativa de criar orçamento vinculando C1 ao veículo V2 -> 400 VEHICLE_CLIENT_MISMATCH
    resp = client.post(
        f"/api/v1/units/{borr.id}/quotes",
        headers=headers,
        json={
            "client_id": str(c1.id),
            "vehicle_id": str(v2.id),
            "description": "Tentativa com veículo de outro cliente",
        },
    )
    assert resp.status_code == 400
    assert resp.json()["code"] == "VEHICLE_CLIENT_MISMATCH"

