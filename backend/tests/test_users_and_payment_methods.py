from fastapi.testclient import TestClient

from app.core.units.models import Unit
from tests.conftest import login_and_get_tokens


def test_users_crud_and_permissions(
    client: TestClient, seed_core_data: dict
) -> None:
    owner_tokens = login_and_get_tokens(client, "dono")
    emp_tokens = login_and_get_tokens(client, "func_borracharia")
    borracharia: Unit = seed_core_data["borracharia"]

    owner_headers = {"Authorization": f"Bearer {owner_tokens['access_token']}"}
    emp_headers = {"Authorization": f"Bearer {emp_tokens['access_token']}"}

    # EMPLOYEE não acessa /users
    assert client.get("/api/v1/users", headers=emp_headers).status_code == 403

    # EMPLOYEE sem unit_id -> 400
    bad_emp = client.post(
        "/api/v1/users",
        headers=owner_headers,
        json={
            "username": "novo_func",
            "full_name": "Novo Funcionário",
            "password": "SenhaSegura123",
            "role": "EMPLOYEE",
        },
    )
    assert bad_emp.status_code == 400

    # Criação válida
    created = client.post(
        "/api/v1/users",
        headers=owner_headers,
        json={
            "username": "novo_func",
            "full_name": "Novo Funcionário",
            "password": "SenhaSegura123",
            "role": "EMPLOYEE",
            "unit_id": str(borracharia.id),
        },
    )
    assert created.status_code == 201
    user_id = created.json()["id"]

    # Username duplicado -> 409
    dup = client.post(
        "/api/v1/users",
        headers=owner_headers,
        json={
            "username": "novo_func",
            "full_name": "Outro",
            "password": "SenhaSegura123",
            "role": "OWNER",
        },
    )
    assert dup.status_code == 409

    # Desativar usuário revoga refresh tokens e impede login
    new_tokens = login_and_get_tokens(client, "novo_func", "SenhaSegura123")
    patch_resp = client.patch(
        f"/api/v1/users/{user_id}",
        headers=owner_headers,
        json={"is_active": False},
    )
    assert patch_resp.status_code == 200
    assert patch_resp.json()["is_active"] is False

    refresh_after_disable = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": new_tokens["refresh_token"]},
    )
    assert refresh_after_disable.status_code == 401


def test_payment_methods_list_and_create(
    client: TestClient, seed_core_data: dict
) -> None:
    owner_tokens = login_and_get_tokens(client, "dono")
    emp_tokens = login_and_get_tokens(client, "func_borracharia")

    owner_headers = {"Authorization": f"Bearer {owner_tokens['access_token']}"}
    emp_headers = {"Authorization": f"Bearer {emp_tokens['access_token']}"}

    list_resp = client.get("/api/v1/payment-methods", headers=emp_headers)
    assert list_resp.status_code == 200
    assert {pm["code"] for pm in list_resp.json()} == {"pix", "fiado"}

    # EMPLOYEE não pode criar forma de pagamento
    emp_create = client.post(
        "/api/v1/payment-methods",
        headers=emp_headers,
        json={"code": "dinheiro", "name": "Dinheiro"},
    )
    assert emp_create.status_code == 403

    owner_create = client.post(
        "/api/v1/payment-methods",
        headers=owner_headers,
        json={"code": "dinheiro", "name": "Dinheiro"},
    )
    assert owner_create.status_code == 201

    # Código duplicado -> 409
    dup_create = client.post(
        "/api/v1/payment-methods",
        headers=owner_headers,
        json={"code": "dinheiro", "name": "Dinheiro"},
    )
    assert dup_create.status_code == 409
