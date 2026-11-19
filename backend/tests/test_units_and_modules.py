from fastapi.testclient import TestClient
from sqlalchemy.orm import Session
import uuid

from app.core.audit.models import AuditLog
from app.core.contracts import service_registry
from app.core.contracts.fiscal import FiscalConfigStatusContract
from app.core.units.models import Unit
from tests.conftest import login_and_get_tokens


def test_units_visibility_by_role(
    client: TestClient, seed_core_data: dict
) -> None:
    owner_tokens = login_and_get_tokens(client, "dono")
    emp_tokens = login_and_get_tokens(client, "func_borracharia")
    borracharia: Unit = seed_core_data["borracharia"]
    mecanica: Unit = seed_core_data["mecanica"]

    owner_units = client.get(
        "/api/v1/units",
        headers={"Authorization": f"Bearer {owner_tokens['access_token']}"},
    )
    assert owner_units.status_code == 200
    assert len(owner_units.json()) == 2

    emp_units = client.get(
        "/api/v1/units",
        headers={"Authorization": f"Bearer {emp_tokens['access_token']}"},
    )
    assert emp_units.status_code == 200
    assert len(emp_units.json()) == 1
    assert emp_units.json()[0]["id"] == str(borracharia.id)

    # Funcionário não acessa a outra unidade
    forbidden = client.get(
        f"/api/v1/units/{mecanica.id}",
        headers={"Authorization": f"Bearer {emp_tokens['access_token']}"},
    )
    assert forbidden.status_code == 403


def test_modules_visibility_and_dependency_rules(
    client: TestClient, db_session: Session, seed_core_data: dict
) -> None:
    owner_tokens = login_and_get_tokens(client, "dono")
    emp_tokens = login_and_get_tokens(client, "func_borracharia")
    borracharia: Unit = seed_core_data["borracharia"]

    owner_headers = {"Authorization": f"Bearer {owner_tokens['access_token']}"}
    emp_headers = {"Authorization": f"Bearer {emp_tokens['access_token']}"}

    # OWNER vê todos os 10 módulos (fiscal desligado por padrão)
    owner_mods = client.get(
        f"/api/v1/units/{borracharia.id}/modules", headers=owner_headers
    )
    assert owner_mods.status_code == 200
    mods_data = owner_mods.json()
    assert len(mods_data) == 10
    fiscal = next(m for m in mods_data if m["module_code"] == "fiscal")
    assert fiscal["is_enabled"] is False

    # EMPLOYEE não vê owner_only (cash_register, reports) nem desligados (fiscal)
    emp_mods = client.get(
        f"/api/v1/units/{borracharia.id}/modules", headers=emp_headers
    )
    assert emp_mods.status_code == 200
    emp_codes = {m["module_code"] for m in emp_mods.json()}
    assert "cash_register" not in emp_codes
    assert "reports" not in emp_codes
    assert "fiscal" not in emp_codes

    # EMPLOYEE não pode alterar estado de módulo
    emp_patch = client.patch(
        f"/api/v1/units/{borracharia.id}/modules/scheduling",
        headers=emp_headers,
        json={"is_enabled": False},
    )
    assert emp_patch.status_code == 403

    # Ligar fiscal sem configuração completa -> 409 Conflict
    fiscal_on = client.patch(
        f"/api/v1/units/{borracharia.id}/modules/fiscal",
        headers=owner_headers,
        json={"is_enabled": True},
    )
    assert fiscal_on.status_code == 409
    assert fiscal_on.json()["code"] == "FISCAL_CONFIG_INCOMPLETE"

    # Desligar inventory com dependentes ativos -> 409 Conflict
    inv_off_fail = client.patch(
        f"/api/v1/units/{borracharia.id}/modules/inventory",
        headers=owner_headers,
        json={"is_enabled": False},
    )
    assert inv_off_fail.status_code == 409
    assert inv_off_fail.json()["code"] == "MODULE_HAS_ACTIVE_DEPENDENTS"

    # Desligando dependentes na ordem correta e depois inventory
    for code in ("reports", "receivables", "receipts", "whatsapp", "quotes", "work_orders"):
        resp = client.patch(
            f"/api/v1/units/{borracharia.id}/modules/{code}",
            headers=owner_headers,
            json={"is_enabled": False},
        )
        assert resp.status_code == 200, f"Falha ao desligar {code}: {resp.text}"

    inv_off = client.patch(
        f"/api/v1/units/{borracharia.id}/modules/inventory",
        headers=owner_headers,
        json={"is_enabled": False},
    )
    assert inv_off.status_code == 200
    assert inv_off.json()["is_enabled"] is False

    # Rota protegida por require_module_enabled("inventory") deve retornar 403 MODULE_DISABLED
    guard_resp = client.get(
        f"/api/v1/units/{borracharia.id}/_test-module/inventory",
        headers=owner_headers,
    )
    assert guard_resp.status_code == 403
    assert guard_resp.json()["code"] == "MODULE_DISABLED"

    # Tentar ligar work_orders com inventory desligado -> 409 Conflict
    wo_on_fail = client.patch(
        f"/api/v1/units/{borracharia.id}/modules/work_orders",
        headers=owner_headers,
        json={"is_enabled": True},
    )
    assert wo_on_fail.status_code == 409
    assert wo_on_fail.json()["code"] == "MODULE_DEPENDENCY_DISABLED"

    # Auditoria registrada
    audit_count = (
        db_session.query(AuditLog)
        .filter(AuditLog.action == "MODULE_TOGGLED", AuditLog.unit_id == borracharia.id)
        .count()
    )
    assert audit_count == 7


def test_fiscal_module_activation_uses_fiscal_config_contract(
    client: TestClient, seed_core_data: dict
) -> None:
    owner_tokens = login_and_get_tokens(client, "dono")
    borracharia: Unit = seed_core_data["borracharia"]
    mecanica: Unit = seed_core_data["mecanica"]
    owner_headers = {"Authorization": f"Bearer {owner_tokens['access_token']}"}

    class _StubFiscalConfigStatus:
        def __init__(self, ready_units: set[uuid.UUID]) -> None:
            self._ready_units = ready_units

        def is_config_complete(self, db: Session, unit_id: uuid.UUID) -> bool:
            return unit_id in self._ready_units

    previous = service_registry.get(FiscalConfigStatusContract)
    try:
        service_registry.register(
            FiscalConfigStatusContract,
            _StubFiscalConfigStatus({borracharia.id}),
        )

        # Mecânica não está pronta -> 409 FISCAL_CONFIG_INCOMPLETE
        mec_fail = client.patch(
            f"/api/v1/units/{mecanica.id}/modules/fiscal",
            headers=owner_headers,
            json={"is_enabled": True},
        )
        assert mec_fail.status_code == 409
        assert mec_fail.json()["code"] == "FISCAL_CONFIG_INCOMPLETE"

        # Borracharia pronta -> habilita com 200
        borr_ok = client.patch(
            f"/api/v1/units/{borracharia.id}/modules/fiscal",
            headers=owner_headers,
            json={"is_enabled": True},
        )
        assert borr_ok.status_code == 200
        assert borr_ok.json()["is_enabled"] is True
    finally:
        if previous is not None:
            service_registry.register(FiscalConfigStatusContract, previous)
        else:
            service_registry._providers.pop(FiscalConfigStatusContract, None)
