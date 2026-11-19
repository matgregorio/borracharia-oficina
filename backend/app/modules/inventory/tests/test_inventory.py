from decimal import Decimal
import uuid

from fastapi.testclient import TestClient
import pytest
from sqlalchemy.orm import Session

from app.core.audit.models import AuditLog
from app.core.contracts import service_registry
from app.core.contracts.inventory import InventoryServiceContract
from app.core.events.bus import event_bus
from app.core.units.models import Unit
from app.core.users.models import User
from app.modules.inventory.models import (
    Product,
    ProductCategory,
    StockMovement,
    StockMovementType,
    Supplier,
)
from app.seed import seed_data
from tests.conftest import login_and_get_tokens


def test_inventory_supplier_and_product_crud_and_permissions(
    client: TestClient, seed_core_data: dict
) -> None:
    owner_tokens = login_and_get_tokens(client, "dono")
    emp_tokens = login_and_get_tokens(client, "func_borracharia")
    borracharia: Unit = seed_core_data["borracharia"]
    mecanica: Unit = seed_core_data["mecanica"]

    owner_headers = {"Authorization": f"Bearer {owner_tokens['access_token']}"}
    emp_headers = {"Authorization": f"Bearer {emp_tokens['access_token']}"}

    # 1. Funcionário não pode criar fornecedor (403)
    emp_supp_create = client.post(
        f"/api/v1/units/{borracharia.id}/inventory/suppliers",
        headers=emp_headers,
        json={"name": "Fornecedor Tentativa"},
    )
    assert emp_supp_create.status_code == 403

    # 2. Dono cria fornecedor com sucesso
    owner_supp_create = client.post(
        f"/api/v1/units/{borracharia.id}/inventory/suppliers",
        headers=owner_headers,
        json={
            "name": "Pneus do Vale Distribuidora",
            "phone": "11988887777",
            "cpf_cnpj": "12.345.678/0001-90",
            "notes": "Entrega rápida",
        },
    )
    assert owner_supp_create.status_code == 201
    supp_data = owner_supp_create.json()
    assert supp_data["cpf_cnpj"] == "12345678000190"
    supplier_id = supp_data["id"]

    # 3. Funcionário não pode criar produto (403)
    emp_prod_create = client.post(
        f"/api/v1/units/{borracharia.id}/inventory/products",
        headers=emp_headers,
        json={
            "name": "Pneu Teste",
            "category": "TIRE",
            "sale_price": "200.00",
        },
    )
    assert emp_prod_create.status_code == 403

    # 4. Fornecedor de outra unidade não pode ser vinculado a produto (400)
    bad_supp_product = client.post(
        f"/api/v1/units/{mecanica.id}/inventory/products",
        headers=owner_headers,
        json={
            "name": "Pneu Outra Unidade",
            "category": "TIRE",
            "sale_price": "250.00",
            "supplier_id": supplier_id,  # Fornecedor pertence à Borracharia!
        },
    )
    assert bad_supp_product.status_code == 400
    assert bad_supp_product.json()["code"] == "INVALID_SUPPLIER"

    # 5. Dono cria produto com pneu e saldo inicial (201)
    owner_prod_create = client.post(
        f"/api/v1/units/{borracharia.id}/inventory/products",
        headers=owner_headers,
        json={
            "sku": "PN-1757014",
            "name": "Pneu 175/70 R14 Pirelli P1",
            "category": "TIRE",
            "is_tire": True,
            "tire_measure": "175/70 R14",
            "tire_brand": "Pirelli",
            "tire_model": "Cinturato P1",
            "tire_condition": "NEW",
            "cost_price": "100.00",
            "sale_price": "160.00",
            "initial_stock": 10,
            "min_stock_quantity": 4,
            "supplier_id": supplier_id,
        },
    )
    assert owner_prod_create.status_code == 201
    prod_data = owner_prod_create.json()
    product_id = prod_data["id"]

    # Valida cálculo de margem para OWNER
    assert prod_data["cost_price"] == "100.00"
    assert prod_data["sale_price"] == "160.00"
    assert prod_data["margin_amount"] == "60.00"
    assert prod_data["margin_percent"] == "37.50"
    assert prod_data["stock_quantity"] == 10
    assert prod_data["supplier_name"] == "Pneus do Vale Distribuidora"

    # SKU duplicado na mesma unidade -> 409
    dup_sku = client.post(
        f"/api/v1/units/{borracharia.id}/inventory/products",
        headers=owner_headers,
        json={
            "sku": "PN-1757014",
            "name": "Pneu Repetido",
            "category": "TIRE",
            "sale_price": "180.00",
        },
    )
    assert dup_sku.status_code == 409
    assert dup_sku.json()["code"] == "SKU_ALREADY_EXISTS"

    # Mesmo SKU na outra unidade é permitido (isolamento por unidade)
    other_unit_sku = client.post(
        f"/api/v1/units/{mecanica.id}/inventory/products",
        headers=owner_headers,
        json={
            "sku": "PN-1757014",
            "name": "Pneu na Mecânica",
            "category": "TIRE",
            "is_tire": False,  # Deve ser promovido para is_tire=True automaticamente
            "sale_price": "180.00",
        },
    )
    assert other_unit_sku.status_code == 201
    assert other_unit_sku.json()["is_tire"] is True

    # Atualizar categoria para TIRE promove is_tire para True
    prod_other = client.post(
        f"/api/v1/units/{borracharia.id}/inventory/products",
        headers=owner_headers,
        json={
            "name": "Item Outros",
            "category": "OTHER",
            "sale_price": "50.00",
        },
    )
    assert prod_other.status_code == 201
    assert prod_other.json()["is_tire"] is False

    updated_to_tire = client.patch(
        f"/api/v1/units/{borracharia.id}/inventory/products/{prod_other.json()['id']}",
        headers=owner_headers,
        json={"category": "TIRE"},
    )
    assert updated_to_tire.status_code == 200
    assert updated_to_tire.json()["is_tire"] is True


def test_schema_segregation_and_employee_read(
    client: TestClient, seed_core_data: dict
) -> None:
    owner_tokens = login_and_get_tokens(client, "dono")
    emp_tokens = login_and_get_tokens(client, "func_borracharia")
    borracharia: Unit = seed_core_data["borracharia"]

    owner_headers = {"Authorization": f"Bearer {owner_tokens['access_token']}"}
    emp_headers = {"Authorization": f"Bearer {emp_tokens['access_token']}"}

    # Dono cria produto com custo
    created = client.post(
        f"/api/v1/units/{borracharia.id}/inventory/products",
        headers=owner_headers,
        json={
            "name": "Câmara de Ar Aro 14",
            "category": "ACCESSORY",
            "cost_price": "25.00",
            "sale_price": "50.00",
            "initial_stock": 5,
            "min_stock_quantity": 2,
        },
    )
    assert created.status_code == 201
    prod_id = created.json()["id"]

    # Dono recebe campos financeiros no GET detalhe e lista
    owner_detail = client.get(
        f"/api/v1/units/{borracharia.id}/inventory/products/{prod_id}",
        headers=owner_headers,
    )
    assert owner_detail.status_code == 200
    owner_json = owner_detail.json()
    assert "cost_price" in owner_json
    assert "margin_amount" in owner_json
    assert "margin_percent" in owner_json
    assert owner_json["cost_price"] == "25.00"

    # Funcionário NUNCA recebe cost_price, margin_amount ou margin_percent
    emp_detail = client.get(
        f"/api/v1/units/{borracharia.id}/inventory/products/{prod_id}",
        headers=emp_headers,
    )
    assert emp_detail.status_code == 200
    emp_json = emp_detail.json()
    assert "cost_price" not in emp_json
    assert "margin_amount" not in emp_json
    assert "margin_percent" not in emp_json
    assert emp_json["sale_price"] == "50.00"
    assert emp_json["stock_quantity"] == 5

    # Idem na listagem
    emp_list = client.get(
        f"/api/v1/units/{borracharia.id}/inventory/products",
        headers=emp_headers,
    )
    assert emp_list.status_code == 200
    for item in emp_list.json()["items"]:
        assert "cost_price" not in item
        assert "margin_amount" not in item
        assert "margin_percent" not in item


def test_purchases_adjustments_concurrency_and_insufficient_stock(
    client: TestClient, db_session: Session, seed_core_data: dict
) -> None:
    owner_tokens = login_and_get_tokens(client, "dono")
    emp_tokens = login_and_get_tokens(client, "func_borracharia")
    borracharia: Unit = seed_core_data["borracharia"]

    owner_headers = {"Authorization": f"Bearer {owner_tokens['access_token']}"}
    emp_headers = {"Authorization": f"Bearer {emp_tokens['access_token']}"}

    # Cria produto com saldo 10 e custo 40.00
    prod_res = client.post(
        f"/api/v1/units/{borracharia.id}/inventory/products",
        headers=owner_headers,
        json={
            "name": "Óleo 15W40 Mineral",
            "category": "FLUID",
            "cost_price": "40.00",
            "sale_price": "70.00",
            "initial_stock": 10,
        },
    )
    prod_id = prod_res.json()["id"]

    # 1. Funcionário não pode dar entrada de compra (403)
    emp_purchase = client.post(
        f"/api/v1/units/{borracharia.id}/inventory/purchases",
        headers=emp_headers,
        json={
            "product_id": prod_id,
            "quantity": 5,
            "unit_cost": "45.00",
        },
    )
    assert emp_purchase.status_code == 403

    # 2. Dono registra entrada de compra com atualização de custo
    purchase_res = client.post(
        f"/api/v1/units/{borracharia.id}/inventory/purchases",
        headers=owner_headers,
        json={
            "product_id": prod_id,
            "quantity": 5,
            "unit_cost": "45.00",
            "update_product_cost": True,
            "invoice_number": "NF-12345",
            "notes": "Compra reposição",
        },
    )
    assert purchase_res.status_code == 201
    purch_json = purchase_res.json()
    assert purch_json["previous_quantity"] == 10
    assert purch_json["new_quantity"] == 15
    assert purch_json["quantity_delta"] == 5
    assert purch_json["unit_cost"] == "45.00"

    # Verifica saldo e novo custo atualizado no produto
    prod_updated = client.get(
        f"/api/v1/units/{borracharia.id}/inventory/products/{prod_id}",
        headers=owner_headers,
    ).json()
    assert prod_updated["stock_quantity"] == 15
    assert prod_updated["cost_price"] == "45.00"

    # 3. Ajuste manual negativo válido
    adj_res = client.post(
        f"/api/v1/units/{borracharia.id}/inventory/adjustments",
        headers=owner_headers,
        json={
            "product_id": prod_id,
            "quantity_delta": -3,
            "reason": "Frascos avariados no transporte",
        },
    )
    assert adj_res.status_code == 201
    adj_json = adj_res.json()
    assert adj_json["previous_quantity"] == 15
    assert adj_json["new_quantity"] == 12
    assert adj_json["quantity_delta"] == -3

    # 4. Ajuste manual negativo com saldo insuficiente -> 409 INSUFFICIENT_STOCK
    fail_adj = client.post(
        f"/api/v1/units/{borracharia.id}/inventory/adjustments",
        headers=owner_headers,
        json={
            "product_id": prod_id,
            "quantity_delta": -20,  # saldo atual é 12
            "reason": "Tentativa de baixa excessiva",
        },
    )
    assert fail_adj.status_code == 409
    assert fail_adj.json()["code"] == "INSUFFICIENT_STOCK"

    # 5. Ajuste manual por new_quantity
    adj_new = client.post(
        f"/api/v1/units/{borracharia.id}/inventory/adjustments",
        headers=owner_headers,
        json={
            "product_id": prod_id,
            "new_quantity": 20,
            "reason": "Contagem física do inventário",
        },
    )
    assert adj_new.status_code == 201
    assert adj_new.json()["previous_quantity"] == 12
    assert adj_new.json()["new_quantity"] == 20
    assert adj_new.json()["quantity_delta"] == 8

    # 6. Histórico de movimentações: EMPLOYEE não recebe unit_cost
    emp_movs = client.get(
        f"/api/v1/units/{borracharia.id}/inventory/movements?product_id={prod_id}",
        headers=emp_headers,
    )
    assert emp_movs.status_code == 200
    for mov in emp_movs.json()["items"]:
        assert "unit_cost" not in mov or mov.get("unit_cost") is None

    # Histórico de movimentações: OWNER recebe unit_cost
    owner_movs = client.get(
        f"/api/v1/units/{borracharia.id}/inventory/movements?product_id={prod_id}",
        headers=owner_headers,
    )
    assert owner_movs.status_code == 200
    assert any(mov.get("unit_cost") is not None for mov in owner_movs.json()["items"])


def test_disabled_module_blocks_inventory_routes(
    client: TestClient, seed_core_data: dict
) -> None:
    owner_tokens = login_and_get_tokens(client, "dono")
    borracharia: Unit = seed_core_data["borracharia"]
    owner_headers = {"Authorization": f"Bearer {owner_tokens['access_token']}"}

    # Desliga módulos dependentes e depois inventory
    for code in ("reports", "receivables", "receipts", "whatsapp", "quotes", "work_orders", "inventory"):
        res = client.patch(
            f"/api/v1/units/{borracharia.id}/modules/{code}",
            headers=owner_headers,
            json={"is_enabled": False},
        )
        assert res.status_code == 200

    # Rota de inventory deve responder 403 MODULE_DISABLED
    blocked_get = client.get(
        f"/api/v1/units/{borracharia.id}/inventory/products",
        headers=owner_headers,
    )
    assert blocked_get.status_code == 403
    assert blocked_get.json()["code"] == "MODULE_DISABLED"

    blocked_post = client.post(
        f"/api/v1/units/{borracharia.id}/inventory/products",
        headers=owner_headers,
        json={"name": "Bloqueado", "category": "PART", "sale_price": "10.00"},
    )
    assert blocked_post.status_code == 403
    assert blocked_post.json()["code"] == "MODULE_DISABLED"


def test_inventory_contract_and_event_bus(
    client: TestClient, db_session: Session, seed_core_data: dict
) -> None:
    borracharia: Unit = seed_core_data["borracharia"]
    owner: User = seed_core_data["owner"]

    contract = service_registry.get(InventoryServiceContract)
    assert contract is not None

    # Cria produto direto no banco
    product = Product(
        unit_id=borracharia.id,
        sku="PAST-FREIO-01",
        name="Pastilha Freio Traseira",
        category=ProductCategory.PART.value,
        cost_price=Decimal("30.00"),
        sale_price=Decimal("60.00"),
        stock_quantity=10,
        min_stock_quantity=2,
        ncm="87141000",
        cfop="5102",
        cest="0100100",
        is_active=True,
        created_by=owner.id,
    )
    db_session.add(product)
    db_session.commit()

    # 1. Snapshot individual e em lote com campos fiscais
    snapshot = contract.get_product_snapshot(db_session, borracharia.id, product.id)
    assert snapshot is not None
    assert snapshot.name == "Pastilha Freio Traseira"
    assert snapshot.sale_price == Decimal("60.00")
    assert snapshot.cost_price == Decimal("30.00")
    assert snapshot.stock_quantity == 10
    assert snapshot.ncm == "87141000"
    assert snapshot.cfop == "5102"
    assert snapshot.cest == "0100100"
    assert snapshot.sku == "PAST-FREIO-01"

    batch = contract.get_products_snapshots(db_session, borracharia.id, [product.id])
    assert product.id in batch
    assert batch[product.id].cest == "0100100"

    # 2. Evento work_order.completed realiza baixa atômica
    wo_id = uuid.uuid4()
    event_bus.publish(
        db_session,
        "work_order.completed",
        {
            "unit_id": str(borracharia.id),
            "work_order_id": str(wo_id),
            "actor_user_id": str(owner.id),
            "items": [{"type": "PRODUCT", "product_id": str(product.id), "quantity": 4}],
        },
    )
    db_session.commit()

    db_session.refresh(product)
    assert product.stock_quantity == 6

    # Verifica movimentação WORK_ORDER_OUT
    mov_out = (
        db_session.query(StockMovement)
        .filter(
            StockMovement.product_id == product.id,
            StockMovement.movement_type == StockMovementType.WORK_ORDER_OUT.value,
        )
        .first()
    )
    assert mov_out is not None
    assert mov_out.quantity_delta == -4
    assert mov_out.unit_cost == Decimal("30.00")

    # 3. Evento work_order.canceled realiza estorno atômico
    event_bus.publish(
        db_session,
        "work_order.canceled",
        {
            "unit_id": str(borracharia.id),
            "work_order_id": str(wo_id),
            "actor_user_id": str(owner.id),
            "items": [{"type": "PRODUCT", "product_id": str(product.id), "quantity": 4}],
        },
    )
    db_session.commit()

    db_session.refresh(product)
    assert product.stock_quantity == 10

    # Verifica movimentação WORK_ORDER_REVERSAL
    mov_rev = (
        db_session.query(StockMovement)
        .filter(
            StockMovement.product_id == product.id,
            StockMovement.movement_type == StockMovementType.WORK_ORDER_REVERSAL.value,
        )
        .first()
    )
    assert mov_rev is not None
    assert mov_rev.quantity_delta == 4


def test_inventory_alerts_and_wildcard_search(
    client: TestClient, seed_core_data: dict
) -> None:
    owner_tokens = login_and_get_tokens(client, "dono")
    borracharia: Unit = seed_core_data["borracharia"]
    headers = {"Authorization": f"Bearer {owner_tokens['access_token']}"}

    # Cria item com estoque baixo (1 <= 5) e outro com estoque normal (10 > 2)
    client.post(
        f"/api/v1/units/{borracharia.id}/inventory/products",
        headers=headers,
        json={
            "name": "Pneu Especial 50% Off",
            "category": "TIRE",
            "sale_price": "200.00",
            "initial_stock": 1,
            "min_stock_quantity": 5,
        },
    )
    client.post(
        f"/api/v1/units/{borracharia.id}/inventory/products",
        headers=headers,
        json={
            "name": "Pneu_Comum_14",
            "category": "TIRE",
            "sale_price": "180.00",
            "initial_stock": 10,
            "min_stock_quantity": 2,
        },
    )

    # 1. Alertas
    alerts_res = client.get(f"/api/v1/units/{borracharia.id}/inventory/alerts", headers=headers)
    assert alerts_res.status_code == 200
    alerts_data = alerts_res.json()
    assert alerts_data["low_stock_count"] >= 1
    assert any(item["name"] == "Pneu Especial 50% Off" for item in alerts_data["items"])

    # 2. Busca rápida com escape de curingas '%' e '_'
    pct_search = client.get(
        f"/api/v1/units/{borracharia.id}/inventory/products?q=%", headers=headers
    )
    assert pct_search.status_code == 200
    assert pct_search.json()["total"] == 1
    assert pct_search.json()["items"][0]["name"] == "Pneu Especial 50% Off"

    und_search = client.get(
        f"/api/v1/units/{borracharia.id}/inventory/products?q=_", headers=headers
    )
    assert und_search.status_code == 200
    assert und_search.json()["total"] == 1
    assert und_search.json()["items"][0]["name"] == "Pneu_Comum_14"


def test_seed_idempotency_with_inventory(db_session: Session) -> None:
    seed_data(db_session)
    counts1 = {
        "suppliers": db_session.query(Supplier).count(),
        "products": db_session.query(Product).count(),
        "movements": db_session.query(StockMovement).count(),
    }
    assert counts1["suppliers"] == 2
    assert counts1["products"] == 10
    assert counts1["movements"] >= 8

    # Executa seed novamente para testar idempotência estrita
    seed_data(db_session)
    counts2 = {
        "suppliers": db_session.query(Supplier).count(),
        "products": db_session.query(Product).count(),
        "movements": db_session.query(StockMovement).count(),
    }
    assert counts2 == counts1
