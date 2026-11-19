from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.clients.models import Client
from app.core.modules.models import UnitModule
from app.core.payment_methods.models import PaymentMethod
from app.core.units.models import Unit
from app.core.users.models import User
from app.core.vehicles.models import Vehicle
from app.seed import seed_data
from tests.conftest import login_and_get_tokens


def test_clients_crud_permissions_and_plate_search(
    client: TestClient, seed_core_data: dict
) -> None:
    owner_tokens = login_and_get_tokens(client, "dono")
    emp_borr_tokens = login_and_get_tokens(client, "func_borracharia")
    emp_motos_tokens = login_and_get_tokens(client, "func_motos")

    owner_headers = {"Authorization": f"Bearer {owner_tokens['access_token']}"}
    emp_borr_headers = {"Authorization": f"Bearer {emp_borr_tokens['access_token']}"}
    emp_motos_headers = {"Authorization": f"Bearer {emp_motos_tokens['access_token']}"}

    # Funcionário não pode definir credit_limit > 0.00
    emp_forbidden_create = client.post(
        "/api/v1/clients",
        headers=emp_borr_headers,
        json={
            "full_name": "Cliente Teste",
            "phone": "11999998888",
            "credit_limit": "500.00",
        },
    )
    assert emp_forbidden_create.status_code == 403

    # Dono cria cliente com limite em Decimal string
    created_client = client.post(
        "/api/v1/clients",
        headers=owner_headers,
        json={
            "full_name": "Roberto Carlos",
            "nickname": "Beto",
            "phone": "(11) 97777-6666",
            "cpf_cnpj": "123.456.789-00",
            "credit_limit": "450.5",
        },
    )
    assert created_client.status_code == 201
    client_data = created_client.json()
    assert client_data["credit_limit"] == "450.50"
    assert client_data["cpf_cnpj"] == "12345678900"
    client_id = client_data["id"]

    # CPF/CNPJ duplicado -> 409
    dup_cpf = client.post(
        "/api/v1/clients",
        headers=owner_headers,
        json={
            "full_name": "Outro",
            "phone": "11911112222",
            "cpf_cnpj": "12345678900",
        },
    )
    assert dup_cpf.status_code == 409

    # Funcionário da unidade motos vê o cliente compartilhado, mas credit_limit é None
    emp_list = client.get("/api/v1/clients", headers=emp_motos_headers)
    assert emp_list.status_code == 200
    assert emp_list.json()["total"] == 1
    assert emp_list.json()["items"][0]["credit_limit"] is None

    # Funcionário não pode alterar credit_limit no PATCH
    emp_patch_limit = client.patch(
        f"/api/v1/clients/{client_id}",
        headers=emp_borr_headers,
        json={"credit_limit": "1000.00"},
    )
    assert emp_patch_limit.status_code == 403

    # Cadastro de veículo com placa normalizada (hífen e minúsculas)
    created_vehicle = client.post(
        "/api/v1/vehicles",
        headers=emp_borr_headers,
        json={
            "client_id": client_id,
            "license_plate": "xyz-9a87",
            "vehicle_type": "CAR",
            "brand": "Chevrolet",
            "model": "Onix",
            "year": 2022,
        },
    )
    assert created_vehicle.status_code == 201
    assert created_vehicle.json()["license_plate"] == "XYZ9A87"

    # Placa duplicada (mesmo com formato diferente) -> 409
    dup_plate = client.post(
        "/api/v1/vehicles",
        headers=emp_motos_headers,
        json={
            "client_id": client_id,
            "license_plate": "XYZ 9a87",
            "vehicle_type": "CAR",
            "brand": "Chevrolet",
            "model": "Onix",
        },
    )
    assert dup_plate.status_code == 409

    # Busca de cliente por placa do veículo vinculado a partir da outra unidade
    search_by_plate = client.get(
        "/api/v1/clients?q=xyz-9a87", headers=emp_motos_headers
    )
    assert search_by_plate.status_code == 200
    assert search_by_plate.json()["total"] == 1
    assert search_by_plate.json()["items"][0]["id"] == client_id
    assert search_by_plate.json()["items"][0]["vehicles_count"] == 1

    # Detalhes do cliente para funcionário oculta credit_limit e traz veículos
    detail = client.get(f"/api/v1/clients/{client_id}", headers=emp_motos_headers)
    assert detail.status_code == 200
    assert detail.json()["credit_limit"] is None
    assert len(detail.json()["vehicles"]) == 1

    # Busca de veículos por tipo e nome do cliente
    vehicles_list = client.get(
        "/api/v1/vehicles?q=Roberto&vehicle_type=CAR", headers=owner_headers
    )
    assert vehicles_list.status_code == 200
    assert vehicles_list.json()["total"] == 1


def test_seed_is_idempotent(db_session: Session) -> None:
    seed_data(db_session)
    first_counts = {
        "units": db_session.query(Unit).count(),
        "payment_methods": db_session.query(PaymentMethod).count(),
        "unit_modules": db_session.query(UnitModule).count(),
        "users": db_session.query(User).count(),
        "clients": db_session.query(Client).count(),
        "vehicles": db_session.query(Vehicle).count(),
    }

    assert first_counts["units"] == 2
    assert first_counts["payment_methods"] == 2
    assert first_counts["unit_modules"] == 20
    assert first_counts["users"] == 4
    assert first_counts["clients"] == 3
    assert first_counts["vehicles"] == 4

    fiscal_modules = (
        db_session.query(UnitModule).filter(UnitModule.module_code == "fiscal").all()
    )
    assert len(fiscal_modules) == 2
    assert all(mod.is_enabled is False for mod in fiscal_modules)

    # Executar novamente não pode duplicar registros
    seed_data(db_session)
    second_counts = {
        "units": db_session.query(Unit).count(),
        "payment_methods": db_session.query(PaymentMethod).count(),
        "unit_modules": db_session.query(UnitModule).count(),
        "users": db_session.query(User).count(),
        "clients": db_session.query(Client).count(),
        "vehicles": db_session.query(Vehicle).count(),
    }
    assert second_counts == first_counts


def test_search_escapes_like_wildcards(
    client: TestClient, seed_core_data: dict
) -> None:
    owner_tokens = login_and_get_tokens(client, "dono")
    headers = {"Authorization": f"Bearer {owner_tokens['access_token']}"}

    c1 = client.post(
        "/api/v1/clients",
        headers=headers,
        json={"full_name": "Auto Center 100%", "phone": "11999990001"},
    )
    assert c1.status_code == 201
    c2 = client.post(
        "/api/v1/clients",
        headers=headers,
        json={"full_name": "Oficina_Central", "phone": "11999990002"},
    )
    assert c2.status_code == 201
    c3 = client.post(
        "/api/v1/clients",
        headers=headers,
        json={"full_name": "Cliente Comum", "phone": "11999990003"},
    )
    assert c3.status_code == 201

    v1 = client.post(
        "/api/v1/vehicles",
        headers=headers,
        json={
            "client_id": c1.json()["id"],
            "license_plate": "AAA1B23",
            "vehicle_type": "CAR",
            "brand": "Fiat_Uno",
            "model": "Mille",
        },
    )
    assert v1.status_code == 201
    v2 = client.post(
        "/api/v1/vehicles",
        headers=headers,
        json={
            "client_id": c3.json()["id"],
            "license_plate": "BBB2C34",
            "vehicle_type": "CAR",
            "brand": "VW",
            "model": "Gol",
        },
    )
    assert v2.status_code == 201

    pct_clients = client.get("/api/v1/clients?q=%", headers=headers)
    assert pct_clients.status_code == 200
    assert pct_clients.json()["total"] == 1
    assert pct_clients.json()["items"][0]["full_name"] == "Auto Center 100%"

    underscore_clients = client.get("/api/v1/clients?q=_", headers=headers)
    assert underscore_clients.status_code == 200
    assert underscore_clients.json()["total"] == 1
    assert underscore_clients.json()["items"][0]["full_name"] == "Oficina_Central"

    underscore_vehicles = client.get("/api/v1/vehicles?q=_", headers=headers)
    assert underscore_vehicles.status_code == 200
    assert underscore_vehicles.json()["total"] == 1
    assert underscore_vehicles.json()["items"][0]["brand"] == "Fiat_Uno"
