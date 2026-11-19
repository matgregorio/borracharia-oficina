from datetime import date, timedelta
from decimal import Decimal
import uuid
from fastapi.testclient import TestClient
import pytest
from sqlalchemy.orm import Session

from app.core.clients.models import Client
from app.core.units.models import Unit
from tests.conftest import login_and_get_tokens


def test_receivables_credit_limit_and_payment_flow(
    client: TestClient, db_session: Session, seed_core_data: dict
) -> None:
    owner_tokens = login_and_get_tokens(client, "dono")
    owner_headers = {"Authorization": f"Bearer {owner_tokens['access_token']}"}

    emp_tokens = login_and_get_tokens(client, "func_borracharia")
    emp_headers = {"Authorization": f"Bearer {emp_tokens['access_token']}"}

    borr: Unit = seed_core_data["borracharia"]
    owner = seed_core_data["owner"]

    # Cria cliente com limite de crédito de R$ 300.00
    c1 = Client(
        full_name="Roberto do Frete",
        phone="11999993333",
        credit_limit=Decimal("300.00"),
        created_by=owner.id,
        is_active=True,
    )
    db_session.add(c1)
    db_session.commit()

    due = str(date.today() + timedelta(days=10))

    # 1. Funcionário tenta lançar fiado de R$ 400.00 (excede limite de R$ 300.00) sem aprovador -> 409
    resp_over = client.post(
        f"/api/v1/units/{borr.id}/receivables",
        headers=emp_headers,
        json={
            "client_id": str(c1.id),
            "amount": "400.00",
            "due_date": due,
            "description": "2 Pneus remold a prazo",
        },
    )
    assert resp_over.status_code == 409
    assert resp_over.json()["code"] == "CREDIT_LIMIT_EXCEEDED"

    # 2. Dono lança o mesmo fiado de R$ 400.00 (Dono tem autoridade para exceder) -> 201 Created
    resp_create = client.post(
        f"/api/v1/units/{borr.id}/receivables",
        headers=owner_headers,
        json={
            "client_id": str(c1.id),
            "amount": "400.00",
            "due_date": due,
            "description": "2 Pneus remold a prazo",
        },
    )
    assert resp_create.status_code == 201, resp_create.text
    rec_data = resp_create.json()
    rec_id = rec_data["id"]
    assert rec_data["status"] == "PENDING"
    assert rec_data["original_amount"] == "400.00"
    assert rec_data["current_balance"] == "400.00"

    # 3. Tentativa de amortizar sem caixa aberto na unidade -> 409 CASH_REGISTER_NOT_OPEN
    resp_pay_nocash = client.post(
        f"/api/v1/units/{borr.id}/receivables/{rec_id}/payments",
        headers=emp_headers,
        json={"amount": "100.00", "payment_method": "CASH"},
    )
    assert resp_pay_nocash.status_code == 409
    assert resp_pay_nocash.json()["code"] == "CASH_REGISTER_NOT_OPEN"

    # 4. Dono abre caixa
    resp_open = client.post(
        f"/api/v1/units/{borr.id}/cash-registers/open",
        headers=owner_headers,
        json={"initial_balance": "100.00"},
    )
    assert resp_open.status_code == 201

    # 5. Tentativa de pagamento com valor maior que o saldo devedor -> 400 AMOUNT_EXCEEDS_BALANCE
    resp_pay_excess = client.post(
        f"/api/v1/units/{borr.id}/receivables/{rec_id}/payments",
        headers=emp_headers,
        json={"amount": "500.00", "payment_method": "CASH"},
    )
    assert resp_pay_excess.status_code == 400
    assert resp_pay_excess.json()["code"] == "AMOUNT_EXCEEDS_BALANCE"

    # 6. Amortização parcial de R$ 150.00 via Pix -> Status vira PARTIALLY_PAID
    resp_pay1 = client.post(
        f"/api/v1/units/{borr.id}/receivables/{rec_id}/payments",
        headers=emp_headers,
        json={
            "amount": "150.00",
            "payment_method": "PIX",
            "notes": "Primeira parcela paga via Pix",
        },
    )
    assert resp_pay1.status_code == 201, resp_pay1.text
    assert resp_pay1.json()["amount"] == "150.00"

    # Verifica título: saldo devedor R$ 250.00 e status PARTIALLY_PAID
    resp_get1 = client.get(
        f"/api/v1/units/{borr.id}/receivables/{rec_id}",
        headers=emp_headers,
    )
    assert resp_get1.status_code == 200
    assert resp_get1.json()["current_balance"] == "250.00"
    assert resp_get1.json()["status"] == "PARTIALLY_PAID"
    assert len(resp_get1.json()["payments"]) == 1

    # Verifica se gerou entrada no caixa aberto
    resp_curr_reg = client.get(
        f"/api/v1/units/{borr.id}/cash-registers/current",
        headers=owner_headers,
    )
    assert resp_curr_reg.status_code == 200
    # Inicial (100) + entrada de fiado (150) = 250.00
    assert resp_curr_reg.json()["current_balance"] == "250.00"

    # 7. Quitação final do saldo devedor restante (R$ 250.00) -> Status vira PAID
    resp_pay2 = client.post(
        f"/api/v1/units/{borr.id}/receivables/{rec_id}/payments",
        headers=emp_headers,
        json={"amount": "250.00", "payment_method": "CASH"},
    )
    assert resp_pay2.status_code == 201

    resp_get2 = client.get(
        f"/api/v1/units/{borr.id}/receivables/{rec_id}",
        headers=emp_headers,
    )
    assert resp_get2.status_code == 200
    assert resp_get2.json()["current_balance"] == "0.00"
    assert resp_get2.json()["status"] == "PAID"
    assert len(resp_get2.json()["payments"]) == 2

    # 8. Tentativa de pagar título já quitado -> 400 RECEIVABLE_ALREADY_PAID
    resp_pay_done = client.post(
        f"/api/v1/units/{borr.id}/receivables/{rec_id}/payments",
        headers=emp_headers,
        json={"amount": "50.00", "payment_method": "CASH"},
    )
    assert resp_pay_done.status_code == 400
    assert resp_pay_done.json()["code"] == "RECEIVABLE_ALREADY_PAID"


def test_receivables_zero_credit_limit_requires_owner_approval(
    client: TestClient, db_session: Session, seed_core_data: dict
) -> None:
    emp_tokens = login_and_get_tokens(client, "func_borracharia")
    emp_headers = {"Authorization": f"Bearer {emp_tokens['access_token']}"}

    owner_tokens = login_and_get_tokens(client, "dono")
    owner_headers = {"Authorization": f"Bearer {owner_tokens['access_token']}"}

    borr: Unit = seed_core_data["borracharia"]
    owner = seed_core_data["owner"]

    # Cliente cadastrado com limite de crédito padrão de R$ 0.00 (sem crédito liberado)
    c_zero = Client(
        full_name="Cliente Sem Crédito",
        phone="11999990000",
        credit_limit=Decimal("0.00"),
        created_by=owner.id,
        is_active=True,
    )
    db_session.add(c_zero)
    db_session.commit()

    due = str(date.today() + timedelta(days=5))

    # Funcionário tenta lançar qualquer valor de fiado -> Bloqueado com 409
    resp_block = client.post(
        f"/api/v1/units/{borr.id}/receivables",
        headers=emp_headers,
        json={
            "client_id": str(c_zero.id),
            "amount": "50.00",
            "due_date": due,
            "description": "Tentativa de fiado para cliente com limite zero",
        },
    )
    assert resp_block.status_code == 409
    assert resp_block.json()["code"] == "CREDIT_LIMIT_EXCEEDED"

    # Dono pode liberar mesmo com limite zero
    resp_ok = client.post(
        f"/api/v1/units/{borr.id}/receivables",
        headers=owner_headers,
        json={
            "client_id": str(c_zero.id),
            "amount": "50.00",
            "due_date": due,
            "description": "Fiado autorizado pelo dono para cliente limite zero",
        },
    )
    assert resp_ok.status_code == 201
    assert resp_ok.json()["status"] == "PENDING"

