from decimal import Decimal
import uuid
from fastapi.testclient import TestClient
import pytest
from sqlalchemy.orm import Session

from app.core.units.models import Unit
from tests.conftest import login_and_get_tokens


def test_cash_register_lifecycle_and_owner_permission(
    client: TestClient, seed_core_data: dict
) -> None:
    owner_tokens = login_and_get_tokens(client, "dono")
    owner_headers = {"Authorization": f"Bearer {owner_tokens['access_token']}"}

    emp_tokens = login_and_get_tokens(client, "func_borracharia")
    emp_headers = {"Authorization": f"Bearer {emp_tokens['access_token']}"}

    borr: Unit = seed_core_data["borracharia"]

    # 1. Funcionário recebe 403 Forbidden ao tentar abrir ou consultar caixa
    resp_emp = client.get(
        f"/api/v1/units/{borr.id}/cash-registers/current",
        headers=emp_headers,
    )
    assert resp_emp.status_code == 403
    assert resp_emp.json()["code"] == "FORBIDDEN"

    resp_emp_open = client.post(
        f"/api/v1/units/{borr.id}/cash-registers/open",
        headers=emp_headers,
        json={"initial_balance": "100.00"},
    )
    assert resp_emp_open.status_code == 403

    # 2. Dono consulta caixa atual quando nenhum está aberto -> 404
    resp_cur404 = client.get(
        f"/api/v1/units/{borr.id}/cash-registers/current",
        headers=owner_headers,
    )
    assert resp_cur404.status_code == 404
    assert resp_cur404.json()["code"] == "CASH_REGISTER_NOT_FOUND"

    # 3. Dono abre caixa com fundo de troco R$ 150.00
    resp_open = client.post(
        f"/api/v1/units/{borr.id}/cash-registers/open",
        headers=owner_headers,
        json={"initial_balance": "150.00", "notes": "Troco inicial de moedas"},
    )
    assert resp_open.status_code == 201, resp_open.text
    reg_data = resp_open.json()
    assert reg_data["status"] == "OPEN"
    assert reg_data["initial_balance"] == "150.00"
    assert reg_data["current_balance"] == "150.00"
    assert reg_data["total_inflows"] == "0.00"
    assert reg_data["total_outflows"] == "0.00"

    # 4. Tentativa de abrir outro caixa com o atual aberto -> 409 Conflict
    resp_dup = client.post(
        f"/api/v1/units/{borr.id}/cash-registers/open",
        headers=owner_headers,
        json={"initial_balance": "50.00"},
    )
    assert resp_dup.status_code == 409
    assert resp_dup.json()["code"] == "CASH_REGISTER_ALREADY_OPEN"

    # 5. Registra entrada manual (suprimento ou serviço avulso)
    resp_in = client.post(
        f"/api/v1/units/{borr.id}/cash-registers/movements",
        headers=owner_headers,
        json={
            "type": "INFLOW",
            "amount": "50.00",
            "payment_method": "CASH",
            "category": "SERVICE_PAYMENT",
            "description": "Calibragem e remendo à vista",
        },
    )
    assert resp_in.status_code == 201
    assert resp_in.json()["amount"] == "50.00"

    # 6. Registra saída manual (despesa operacional)
    resp_out = client.post(
        f"/api/v1/units/{borr.id}/cash-registers/movements",
        headers=owner_headers,
        json={
            "type": "OUTFLOW",
            "amount": "30.00",
            "payment_method": "CASH",
            "category": "EXPENSE",
            "description": "Café e água mineral",
        },
    )
    assert resp_out.status_code == 201

    # 7. Tentativa de saída maior que o saldo em caixa (saldo atual: 150 + 50 - 30 = 170.00)
    resp_out_invalid = client.post(
        f"/api/v1/units/{borr.id}/cash-registers/movements",
        headers=owner_headers,
        json={
            "type": "OUTFLOW",
            "amount": "200.00",
            "payment_method": "CASH",
            "category": "SANGRIA",
            "description": "Sangria excessiva",
        },
    )
    assert resp_out_invalid.status_code == 409
    assert resp_out_invalid.json()["code"] == "INSUFFICIENT_FUNDS"

    # Consulta caixa atual -> saldo esperado R$ 170.00
    resp_curr = client.get(
        f"/api/v1/units/{borr.id}/cash-registers/current",
        headers=owner_headers,
    )
    assert resp_curr.status_code == 200
    assert resp_curr.json()["current_balance"] == "170.00"
    assert resp_curr.json()["total_inflows"] == "50.00"
    assert resp_curr.json()["total_outflows"] == "30.00"
    assert len(resp_curr.json()["movements"]) == 2

    # 8. Fechamento cego: operador contou R$ 165.00 (quebra/falta de R$ 5.00)
    resp_close = client.post(
        f"/api/v1/units/{borr.id}/cash-registers/close",
        headers=owner_headers,
        json={
            "counted_cash": "165.00",
            "notes": "Falta de R$ 5.00 em moedas",
        },
    )
    assert resp_close.status_code == 200, resp_close.text
    close_data = resp_close.json()
    assert close_data["expected_balance"] == "170.00"
    assert close_data["counted_cash"] == "165.00"
    assert close_data["difference"] == "-5.00"
    assert close_data["status"] == "SHORTAGE"
    assert close_data["cash_register"]["status"] == "CLOSED"

    # 9. Histórico exibe o caixa fechado
    resp_hist = client.get(
        f"/api/v1/units/{borr.id}/cash-registers/history",
        headers=owner_headers,
    )
    assert resp_hist.status_code == 200
    assert resp_hist.json()["total"] == 1
    assert resp_hist.json()["items"][0]["status"] == "CLOSED"
