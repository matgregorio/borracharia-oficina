from decimal import Decimal
import uuid
from fastapi.testclient import TestClient
import pytest
from sqlalchemy.orm import Session

from app.core.audit.models import AuditLog
from app.core.clients.models import Client
from app.core.modules.models import UnitModule
from app.core.units.models import Unit
from app.core.vehicles.models import Vehicle, VehicleType
from app.modules.inventory.models import Product, ProductCategory, TireCondition
from app.modules.work_orders.models import FuelLevel, WorkOrderStatus
from tests.conftest import login_and_get_tokens


@pytest.fixture()
def setup_phase3_base(client: TestClient, db_session: Session, seed_core_data: dict) -> dict:
    borracharia: Unit = seed_core_data["borracharia"]
    mecanica: Unit = seed_core_data["mecanica"]
    owner = seed_core_data["owner"]

    c1 = Client(
        full_name="Carlos Cliente",
        phone="11999998888",
        created_by=owner.id,
        is_active=True,
    )
    db_session.add(c1)
    db_session.flush()

    v1 = Vehicle(
        client_id=c1.id,
        license_plate="BRA2E19",
        vehicle_type=VehicleType.CAR.value,
        brand="Fiat",
        model="Palio",
        is_active=True,
    )
    db_session.add(v1)
    db_session.flush()

    prod_borr = Product(
        unit_id=borracharia.id,
        sku="PNEU-1757014-TEST",
        name="Pneu Teste 175/70 R14",
        category=ProductCategory.TIRE.value,
        is_tire=True,
        cost_price=Decimal("200.00"),
        sale_price=Decimal("300.00"),
        stock_quantity=10,
        min_stock_quantity=2,
        is_active=True,
        created_by=owner.id,
    )
    db_session.add(prod_borr)
    db_session.commit()

    return {
        "borracharia": borracharia,
        "mecanica": mecanica,
        "client": c1,
        "vehicle": v1,
        "product": prod_borr,
    }


def test_work_order_sequential_number_and_multi_unit(
    client: TestClient, setup_phase3_base: dict
) -> None:
    owner_tokens = login_and_get_tokens(client, "dono")
    headers = {"Authorization": f"Bearer {owner_tokens['access_token']}"}

    borr: Unit = setup_phase3_base["borracharia"]
    mec: Unit = setup_phase3_base["mecanica"]
    c = setup_phase3_base["client"]
    v = setup_phase3_base["vehicle"]

    # 1. Cria OS #1 na Borracharia
    resp_b1 = client.post(
        f"/api/v1/units/{borr.id}/work-orders",
        headers=headers,
        json={
            "client_id": str(c.id),
            "vehicle_id": str(v.id),
            "description": "Primeira OS da Borracharia",
        },
    )
    assert resp_b1.status_code == 201, resp_b1.text
    assert resp_b1.json()["number"] == 1

    # 2. Cria OS #2 na Borracharia
    resp_b2 = client.post(
        f"/api/v1/units/{borr.id}/work-orders",
        headers=headers,
        json={
            "client_id": str(c.id),
            "vehicle_id": str(v.id),
            "description": "Segunda OS da Borracharia",
        },
    )
    assert resp_b2.status_code == 201
    assert resp_b2.json()["number"] == 2

    # 3. Cria OS #1 na Mecânica de Motos (numeração independente por unidade)
    resp_m1 = client.post(
        f"/api/v1/units/{mec.id}/work-orders",
        headers=headers,
        json={
            "client_id": str(c.id),
            "vehicle_id": str(v.id),
            "description": "Primeira OS da Mecânica",
        },
    )
    assert resp_m1.status_code == 201
    assert resp_m1.json()["number"] == 1


def test_work_order_items_and_financial_segregation(
    client: TestClient, setup_phase3_base: dict
) -> None:
    owner_tokens = login_and_get_tokens(client, "dono")
    emp_tokens = login_and_get_tokens(client, "func_borracharia")
    owner_headers = {"Authorization": f"Bearer {owner_tokens['access_token']}"}
    emp_headers = {"Authorization": f"Bearer {emp_tokens['access_token']}"}

    borr: Unit = setup_phase3_base["borracharia"]
    c = setup_phase3_base["client"]
    v = setup_phase3_base["vehicle"]
    p = setup_phase3_base["product"]

    # Dono cria OS
    resp_create = client.post(
        f"/api/v1/units/{borr.id}/work-orders",
        headers=owner_headers,
        json={
            "client_id": str(c.id),
            "vehicle_id": str(v.id),
            "description": "Troca de pneus e serviço",
        },
    )
    wo_id = resp_create.json()["id"]

    # Adiciona item de serviço (R$ 80.00)
    client.post(
        f"/api/v1/units/{borr.id}/work-orders/{wo_id}/items",
        headers=owner_headers,
        json={
            "item_type": "SERVICE",
            "name": "Alinhamento e Balanceamento",
            "quantity": 1,
            "unit_price": "80.00",
        },
    )

    # Adiciona item de produto (2x R$ 300.00)
    resp_item_prod = client.post(
        f"/api/v1/units/{borr.id}/work-orders/{wo_id}/items",
        headers=owner_headers,
        json={
            "item_type": "PRODUCT",
            "product_id": str(p.id),
            "name": p.name,
            "quantity": 2,
            "unit_price": "300.00",
        },
    )
    assert resp_item_prod.status_code == 201
    data = resp_item_prod.json()
    assert data["subtotal_services"] == "80.00"
    assert data["subtotal_products"] == "600.00"
    assert data["total_amount"] == "680.00"

    # VISÃO DO DONO: contém total_cost, total_profit, margin_percent
    get_owner = client.get(
        f"/api/v1/units/{borr.id}/work-orders/{wo_id}", headers=owner_headers
    )
    assert get_owner.status_code == 200
    owner_data = get_owner.json()
    assert "total_cost" in owner_data
    assert "total_profit" in owner_data
    assert "margin_percent" in owner_data

    # VISÃO DO FUNCIONÁRIO: NUNCA contém total_cost, total_profit, margin_percent, nem cost_price nos itens
    get_emp = client.get(
        f"/api/v1/units/{borr.id}/work-orders/{wo_id}", headers=emp_headers
    )
    assert get_emp.status_code == 200
    emp_data = get_emp.json()
    assert "total_cost" not in emp_data
    assert "total_profit" not in emp_data
    assert "margin_percent" not in emp_data
    for it in emp_data["items"]:
        assert "cost_price" not in it


def test_work_order_checklist_upsert(
    client: TestClient, setup_phase3_base: dict
) -> None:
    owner_tokens = login_and_get_tokens(client, "dono")
    headers = {"Authorization": f"Bearer {owner_tokens['access_token']}"}

    borr: Unit = setup_phase3_base["borracharia"]
    c = setup_phase3_base["client"]
    v = setup_phase3_base["vehicle"]

    resp = client.post(
        f"/api/v1/units/{borr.id}/work-orders",
        headers=headers,
        json={
            "client_id": str(c.id),
            "vehicle_id": str(v.id),
            "description": "OS com checklist",
        },
    )
    wo_id = resp.json()["id"]

    # Salva checklist
    resp_chk = client.put(
        f"/api/v1/units/{borr.id}/work-orders/{wo_id}/checklist",
        headers=headers,
        json={
            "fuel_level": "HALF",
            "odometer": 45000,
            "notes": "Vidro dianteiro trincado",
        },
    )
    assert resp_chk.status_code == 200
    assert resp_chk.json()["fuel_level"] == "HALF"
    assert resp_chk.json()["odometer"] == 45000
    assert resp_chk.json()["notes"] == "Vidro dianteiro trincado"

    # Obtém checklist
    get_chk = client.get(
        f"/api/v1/units/{borr.id}/work-orders/{wo_id}/checklist", headers=headers
    )
    assert get_chk.status_code == 200
    assert get_chk.json()["odometer"] == 45000


def test_work_order_completion_atomic_deduction_and_reversal(
    client: TestClient, db_session: Session, setup_phase3_base: dict
) -> None:
    owner_tokens = login_and_get_tokens(client, "dono")
    headers = {"Authorization": f"Bearer {owner_tokens['access_token']}"}

    borr: Unit = setup_phase3_base["borracharia"]
    c = setup_phase3_base["client"]
    v = setup_phase3_base["vehicle"]
    p: Product = setup_phase3_base["product"]

    # Saldo inicial = 10
    resp = client.post(
        f"/api/v1/units/{borr.id}/work-orders",
        headers=headers,
        json={
            "client_id": str(c.id),
            "vehicle_id": str(v.id),
            "description": "OS com baixa de estoque",
        },
    )
    wo_id = resp.json()["id"]

    # Adiciona 4 unidades do produto
    client.post(
        f"/api/v1/units/{borr.id}/work-orders/{wo_id}/items",
        headers=headers,
        json={
            "item_type": "PRODUCT",
            "product_id": str(p.id),
            "name": p.name,
            "quantity": 4,
            "unit_price": "300.00",
        },
    )

    # Muda para COMPLETED -> aciona InventoryServiceContract.deduct_for_work_order
    resp_comp = client.patch(
        f"/api/v1/units/{borr.id}/work-orders/{wo_id}/status",
        headers=headers,
        json={"status": "COMPLETED"},
    )
    assert resp_comp.status_code == 200
    assert resp_comp.json()["status"] == "COMPLETED"
    assert resp_comp.json()["completed_at"] is not None

    # Verifica que o saldo foi reduzido de 10 para 6
    db_session.expire_all()
    p_updated = db_session.get(Product, p.id)
    assert p_updated.stock_quantity == 6

    # Verifica que o cost_price foi congelado no item
    item_updated = resp_comp.json()["items"][0]
    assert item_updated["cost_price"] == "200.00"

    # Cancela a OS concluída -> estorno automático
    resp_cancel = client.patch(
        f"/api/v1/units/{borr.id}/work-orders/{wo_id}/status",
        headers=headers,
        json={"status": "CANCELED", "cancellation_reason": "Cliente desistiu"},
    )
    assert resp_cancel.status_code == 200
    assert resp_cancel.json()["status"] == "CANCELED"

    # Verifica que o saldo foi estornado de volta para 10
    db_session.expire_all()
    p_restored = db_session.get(Product, p.id)
    assert p_restored.stock_quantity == 10


def test_work_order_insufficient_stock_block(
    client: TestClient, setup_phase3_base: dict
) -> None:
    owner_tokens = login_and_get_tokens(client, "dono")
    headers = {"Authorization": f"Bearer {owner_tokens['access_token']}"}

    borr: Unit = setup_phase3_base["borracharia"]
    c = setup_phase3_base["client"]
    v = setup_phase3_base["vehicle"]
    p: Product = setup_phase3_base["product"]

    # Saldo atual = 10
    resp = client.post(
        f"/api/v1/units/{borr.id}/work-orders",
        headers=headers,
        json={
            "client_id": str(c.id),
            "vehicle_id": str(v.id),
            "description": "OS com quantidade excessiva",
        },
    )
    wo_id = resp.json()["id"]

    # Adiciona 15 unidades (maior que o estoque de 10)
    client.post(
        f"/api/v1/units/{borr.id}/work-orders/{wo_id}/items",
        headers=headers,
        json={
            "item_type": "PRODUCT",
            "product_id": str(p.id),
            "name": p.name,
            "quantity": 15,
            "unit_price": "300.00",
        },
    )

    # Tenta concluir -> deve falhar com 409 INSUFFICIENT_STOCK
    resp_comp = client.patch(
        f"/api/v1/units/{borr.id}/work-orders/{wo_id}/status",
        headers=headers,
        json={"status": "COMPLETED"},
    )
    assert resp_comp.status_code == 409
    assert resp_comp.json()["code"] == "INSUFFICIENT_STOCK"


def test_work_order_unit_isolation_and_module_disabled(
    client: TestClient, db_session: Session, setup_phase3_base: dict
) -> None:
    emp_borr_tokens = login_and_get_tokens(client, "func_borracharia")
    headers_borr = {"Authorization": f"Bearer {emp_borr_tokens['access_token']}"}
    owner_tokens = login_and_get_tokens(client, "dono")
    headers_owner = {"Authorization": f"Bearer {owner_tokens['access_token']}"}

    borr: Unit = setup_phase3_base["borracharia"]
    mec: Unit = setup_phase3_base["mecanica"]
    c = setup_phase3_base["client"]
    v = setup_phase3_base["vehicle"]

    # Funcionário da Borracharia não acessa OSs da Mecânica (403 UNIT_ACCESS_DENIED)
    resp = client.get(f"/api/v1/units/{mec.id}/work-orders", headers=headers_borr)
    assert resp.status_code == 403
    assert resp.json()["code"] == "UNIT_ACCESS_DENIED"

    # Desativa módulo work_orders na Borracharia
    um = (
        db_session.query(UnitModule)
        .filter(
            UnitModule.unit_id == borr.id,
            UnitModule.module_code == "work_orders",
        )
        .first()
    )
    um.is_enabled = False
    db_session.commit()

    # Rota bloqueia com 403 MODULE_DISABLED
    resp_disabled = client.get(
        f"/api/v1/units/{borr.id}/work-orders", headers=headers_owner
    )
    assert resp_disabled.status_code == 403
    assert resp_disabled.json()["code"] == "MODULE_DISABLED"


def test_work_order_vehicle_client_mismatch(
    client: TestClient, db_session: Session, setup_phase3_base: dict
) -> None:
    owner_tokens = login_and_get_tokens(client, "dono")
    headers = {"Authorization": f"Bearer {owner_tokens['access_token']}"}

    borr: Unit = setup_phase3_base["borracharia"]
    c1 = setup_phase3_base["client"]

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

    # Tentativa de criar OS vinculando C1 ao veículo V2 (que é de C2) -> 400 VEHICLE_CLIENT_MISMATCH
    resp = client.post(
        f"/api/v1/units/{borr.id}/work-orders",
        headers=headers,
        json={
            "client_id": str(c1.id),
            "vehicle_id": str(v2.id),
            "description": "Tentativa com veículo de outro cliente",
        },
    )
    assert resp.status_code == 400
    assert resp.json()["code"] == "VEHICLE_CLIENT_MISMATCH"


def test_work_order_service_code_and_fiscal_snapshot_contract(
    client: TestClient, db_session: Session, setup_phase3_base: dict
) -> None:
    from app.core.contracts import service_registry
    from app.core.contracts.work_orders import WorkOrderServiceContract

    owner_tokens = login_and_get_tokens(client, "dono")
    emp_tokens = login_and_get_tokens(client, "func_borracharia")
    owner_headers = {"Authorization": f"Bearer {owner_tokens['access_token']}"}
    emp_headers = {"Authorization": f"Bearer {emp_tokens['access_token']}"}

    borr: Unit = setup_phase3_base["borracharia"]
    mec: Unit = setup_phase3_base["mecanica"]
    c: Client = setup_phase3_base["client"]
    c.cpf_cnpj = "12345678901"
    db_session.commit()

    v = setup_phase3_base["vehicle"]
    p = setup_phase3_base["product"]

    resp_create = client.post(
        f"/api/v1/units/{borr.id}/work-orders",
        headers=owner_headers,
        json={
            "client_id": str(c.id),
            "vehicle_id": str(v.id),
            "description": "Serviço com código municipal e pneu",
        },
    )
    assert resp_create.status_code == 201
    wo_id = uuid.UUID(resp_create.json()["id"])

    resp_svc = client.post(
        f"/api/v1/units/{borr.id}/work-orders/{wo_id}/items",
        headers=emp_headers,
        json={
            "item_type": "SERVICE",
            "service_code": " 14.01 ",
            "name": "Troca e balanceamento",
            "quantity": 1,
            "unit_price": "90.00",
        },
    )
    assert resp_svc.status_code == 201
    svc_item = resp_svc.json()["items"][0]
    assert svc_item["service_code"] == "14.01"
    assert "cost_price" not in svc_item

    resp_prod = client.post(
        f"/api/v1/units/{borr.id}/work-orders/{wo_id}/items",
        headers=emp_headers,
        json={
            "item_type": "PRODUCT",
            "product_id": str(p.id),
            "service_code": "IGNORED",
            "name": p.name,
            "quantity": 2,
            "unit_price": "300.00",
        },
    )
    assert resp_prod.status_code == 201
    prod_item = next(i for i in resp_prod.json()["items"] if i["item_type"] == "PRODUCT")
    assert prod_item["service_code"] is None
    assert "cost_price" not in prod_item

    contract = service_registry.get(WorkOrderServiceContract)
    assert contract is not None

    # Isolamento por unidade: não retorna OS de outra unidade
    assert contract.get_fiscal_snapshot(db_session, mec.id, wo_id) is None

    snapshot = contract.get_fiscal_snapshot(db_session, borr.id, wo_id)
    assert snapshot is not None
    assert snapshot.client_cpf_cnpj == "12345678901"
    assert snapshot.subtotal_services == Decimal("90.00")
    assert snapshot.subtotal_products == Decimal("600.00")
    assert snapshot.total_amount == Decimal("690.00")
    assert len(snapshot.service_items) == 1
    assert snapshot.service_items[0].service_code == "14.01"
    assert len(snapshot.product_items) == 1
    assert snapshot.product_items[0].product_id == p.id
    assert not hasattr(snapshot.product_items[0], "cost_price")

