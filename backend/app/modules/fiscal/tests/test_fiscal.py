from datetime import datetime, timedelta, timezone
from pathlib import Path
import uuid

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.hazmat.primitives.serialization import pkcs12
from cryptography.x509.oid import NameOID
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.config import get_settings
from app.core.audit.models import AuditLog
from app.core.units.models import Unit
from app.modules.fiscal.models import FiscalAttempt, FiscalDocument, FiscalUnitConfig
from app.modules.fiscal.providers.fake import fake_fiscal_provider
from tests.conftest import login_and_get_tokens


def _generate_test_pfx(password: str = "SenhaCert123!", *, expired: bool = False) -> bytes:
    """Gera um arquivo PKCS#12 (.pfx) em memória para validação real nos testes."""
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    subject = issuer = x509.Name(
        [
            x509.NameAttribute(NameOID.COUNTRY_NAME, "BR"),
            x509.NameAttribute(NameOID.ORGANIZATION_NAME, "Borracharia Teste LTDA"),
            x509.NameAttribute(NameOID.COMMON_NAME, "Borracharia Teste:12345678000199"),
        ]
    )
    now = datetime.now(timezone.utc)
    if expired:
        not_before = now - timedelta(days=400)
        not_after = now - timedelta(days=10)
    else:
        not_before = now - timedelta(days=1)
        not_after = now + timedelta(days=365)

    cert = (
        x509.CertificateBuilder()
        .subject_name(subject)
        .issuer_name(issuer)
        .public_key(key.public_key())
        .serial_number(x509.random_serial_number())
        .not_valid_before(not_before)
        .not_valid_after(not_after)
        .sign(key, hashes.SHA256())
    )
    return pkcs12.serialize_key_and_certificates(
        name=b"test-a1",
        key=key,
        cert=cert,
        cas=None,
        encryption_algorithm=serialization.BestAvailableEncryption(password.encode("utf-8")),
    )


def _valid_config_payload() -> dict:
    return {
        "cnpj": "12.345.678/0001-99",
        "legal_name": "Borracharia Exemplo LTDA",
        "trade_name": "Borracharia do Pátio",
        "state_registration": "123456789",
        "municipal_registration": "987654",
        "cnae_main": "4520001",
        "tax_regime": "SIMPLES_NACIONAL",
        "cep": "01001-000",
        "street": "Rua das Oficinas",
        "address_number": "100",
        "complement": "Galpão A",
        "neighborhood": "Centro",
        "city": "São Paulo",
        "city_ibge_code": "3550308",
        "state": "sp",
        "phone": "11999990000",
        "email": "fiscal@borracharia.example",
        "provider_account_id": "acc-test-01",
        "provider_api_key": "super-secret-api-key",
        "provider_api_secret": "super-secret-api-secret",
        "csc_id": "000001",
        "csc_token": "super-secret-csc-token",
        "nfse_enabled": True,
        "nfse_series": "1",
        "nfse_next_number": 1,
        "nfce_enabled": True,
        "nfce_series": "1",
        "nfce_next_number": 1,
        "nfe_enabled": True,
        "nfe_series": "1",
        "nfe_next_number": 1,
        "default_service_code": "14.01",
        "default_iss_rate": "2.00",
        "default_cfop_product": "5102",
        "default_csosn": "102",
    }


def _configure_and_enable_fiscal(
    client: TestClient,
    unit_id: uuid.UUID,
    owner_headers: dict[str, str],
) -> None:
    put_resp = client.put(
        f"/api/v1/units/{unit_id}/fiscal/config",
        headers=owner_headers,
        json=_valid_config_payload(),
    )
    assert put_resp.status_code == 200, put_resp.text

    pfx_bytes = _generate_test_pfx("SenhaCert123!")
    cert_resp = client.post(
        f"/api/v1/units/{unit_id}/fiscal/config/certificate",
        headers=owner_headers,
        files={"certificate_file": ("certificado.pfx", pfx_bytes, "application/x-pkcs12")},
        data={"certificate_password": "SenhaCert123!"},
    )
    assert cert_resp.status_code == 200, cert_resp.text
    cfg = cert_resp.json()
    assert cfg["is_complete"] is True
    assert cfg["missing_fields"] == []

    toggle_resp = client.patch(
        f"/api/v1/units/{unit_id}/modules/fiscal",
        headers=owner_headers,
        json={"is_enabled": True},
    )
    assert toggle_resp.status_code == 200, toggle_resp.text
    assert toggle_resp.json()["is_enabled"] is True


def _create_work_order_with_mixed_items(
    client: TestClient,
    unit_id: uuid.UUID,
    headers: dict[str, str],
    *,
    cpf_cnpj: str | None = "12345678901",
    ncm: str | None = "40111000",
    cfop: str | None = "5102",
    service_code: str | None = "14.01",
    service_name: str = "Alinhamento e Balanceamento",
) -> dict:
    client_resp = client.post(
        "/api/v1/clients",
        headers=headers,
        json={
            "full_name": "Cliente Fiscal Teste",
            "phone": "11988887777",
            "cpf_cnpj": cpf_cnpj,
        },
    )
    assert client_resp.status_code == 201, client_resp.text
    client_data = client_resp.json()

    plate = f"TST{uuid.uuid4().hex[:4].upper()}"
    veh_resp = client.post(
        "/api/v1/vehicles",
        headers=headers,
        json={
            "client_id": client_data["id"],
            "license_plate": plate,
            "vehicle_type": "CAR",
            "brand": "Fiat",
            "model": "Uno",
        },
    )
    assert veh_resp.status_code == 201, veh_resp.text
    veh_data = veh_resp.json()

    prod_resp = client.post(
        f"/api/v1/units/{unit_id}/inventory/products",
        headers=headers,
        json={
            "name": "Pneu Aro 14 Novo",
            "category": "TIRE",
            "is_tire": True,
            "tire_measure": "175/70 R14",
            "cost_price": "180.00",
            "sale_price": "320.00",
            "initial_stock": 10,
            "min_stock_quantity": 2,
            "ncm": ncm,
            "cfop": cfop,
            "cest": "1600100",
        },
    )
    assert prod_resp.status_code == 201, prod_resp.text
    prod_data = prod_resp.json()

    wo_resp = client.post(
        f"/api/v1/units/{unit_id}/work-orders",
        headers=headers,
        json={
            "client_id": client_data["id"],
            "vehicle_id": veh_data["id"],
            "description": "Troca de pneu e alinhamento",
        },
    )
    assert wo_resp.status_code == 201, wo_resp.text
    wo_data = wo_resp.json()

    svc_item_resp = client.post(
        f"/api/v1/units/{unit_id}/work-orders/{wo_data['id']}/items",
        headers=headers,
        json={
            "item_type": "SERVICE",
            "name": service_name,
            "quantity": 1,
            "unit_price": "100.00",
            "service_code": service_code,
        },
    )
    assert svc_item_resp.status_code == 201, svc_item_resp.text

    prod_item_resp = client.post(
        f"/api/v1/units/{unit_id}/work-orders/{wo_data['id']}/items",
        headers=headers,
        json={
            "item_type": "PRODUCT",
            "product_id": prod_data["id"],
            "name": "Pneu Aro 14 Novo",
            "quantity": 2,
            "unit_price": "320.00",
        },
    )
    assert prod_item_resp.status_code == 201, prod_item_resp.text

    return {
        "client": client_data,
        "vehicle": veh_data,
        "product": prod_data,
        "work_order": prod_item_resp.json(),
    }


def test_fiscal_disabled_by_default_and_403_module_disabled(
    client: TestClient, seed_core_data: dict
) -> None:
    owner_tokens = login_and_get_tokens(client, "dono")
    emp_tokens = login_and_get_tokens(client, "func_borracharia")
    borr: Unit = seed_core_data["borracharia"]
    mec: Unit = seed_core_data["mecanica"]
    owner_headers = {"Authorization": f"Bearer {owner_tokens['access_token']}"}
    emp_headers = {"Authorization": f"Bearer {emp_tokens['access_token']}"}

    # 1. Módulo fiscal nasce desligado nas duas unidades
    for unit in (borr, mec):
        mods = client.get(f"/api/v1/units/{unit.id}/modules", headers=owner_headers)
        assert mods.status_code == 200
        fiscal_mod = next(m for m in mods.json() if m["module_code"] == "fiscal")
        assert fiscal_mod["is_enabled"] is False

        # Rotas operacionais retornam 403 MODULE_DISABLED
        docs_resp = client.get(
            f"/api/v1/units/{unit.id}/fiscal/documents", headers=owner_headers
        )
        assert docs_resp.status_code == 403
        assert docs_resp.json()["code"] == "MODULE_DISABLED"

        emit_resp = client.post(
            f"/api/v1/units/{unit.id}/fiscal/work-orders/{uuid.uuid4()}/emit",
            headers=owner_headers,
            json={"doc_type": "NFSE"},
        )
        assert emit_resp.status_code == 403
        assert emit_resp.json()["code"] == "MODULE_DISABLED"

    # 2. Configuração fiscal funciona mesmo com módulo desligado para OWNER e bloqueia EMPLOYEE
    cfg_owner = client.get(f"/api/v1/units/{borr.id}/fiscal/config", headers=owner_headers)
    assert cfg_owner.status_code == 200
    assert cfg_owner.json()["environment"] == "HOMOLOGATION"
    assert cfg_owner.json()["is_complete"] is False

    cfg_emp = client.get(f"/api/v1/units/{borr.id}/fiscal/config", headers=emp_headers)
    assert cfg_emp.status_code == 403


def test_incomplete_config_blocks_enable_certificate_validation_and_secret_protection(
    client: TestClient, db_session: Session, seed_core_data: dict, monkeypatch
) -> None:
    fake_fiscal_provider.reset()
    monkeypatch.setenv("FISCAL_ENCRYPTION_KEY", "dGVzdC1vbmx5LWZpc2NhbC1lbmNyeXB0aW9uLWtleTE=")
    get_settings.cache_clear()
    owner_tokens = login_and_get_tokens(client, "dono")
    borr: Unit = seed_core_data["borracharia"]
    owner_headers = {"Authorization": f"Bearer {owner_tokens['access_token']}"}

    # 1. Ligar módulo sem configuração -> 409 FISCAL_CONFIG_INCOMPLETE
    enable_fail = client.patch(
        f"/api/v1/units/{borr.id}/modules/fiscal",
        headers=owner_headers,
        json={"is_enabled": True},
    )
    assert enable_fail.status_code == 409
    assert enable_fail.json()["code"] == "FISCAL_CONFIG_INCOMPLETE"

    # 2. Validação rigorosa do upload de certificado A1
    bad_ext = client.post(
        f"/api/v1/units/{borr.id}/fiscal/config/certificate",
        headers=owner_headers,
        files={"certificate_file": ("cert.txt", b"invalid", "text/plain")},
        data={"certificate_password": "123"},
    )
    assert bad_ext.status_code == 422
    assert bad_ext.json()["code"] == "FISCAL_INVALID_CERTIFICATE"

    bad_bytes = client.post(
        f"/api/v1/units/{borr.id}/fiscal/config/certificate",
        headers=owner_headers,
        files={"certificate_file": ("cert.pfx", b"not-a-valid-pkcs12-payload", "application/x-pkcs12")},
        data={"certificate_password": "123"},
    )
    assert bad_bytes.status_code == 422
    assert bad_bytes.json()["code"] == "FISCAL_INVALID_CERTIFICATE"

    expired_pfx = _generate_test_pfx("SenhaCert123!", expired=True)
    expired_resp = client.post(
        f"/api/v1/units/{borr.id}/fiscal/config/certificate",
        headers=owner_headers,
        files={"certificate_file": ("expired.p12", expired_pfx, "application/x-pkcs12")},
        data={"certificate_password": "SenhaCert123!"},
    )
    assert expired_resp.status_code == 422
    assert expired_resp.json()["code"] == "FISCAL_INVALID_CERTIFICATE"

    valid_pfx = _generate_test_pfx("SenhaCert123!")
    empty_pwd = client.post(
        f"/api/v1/units/{borr.id}/fiscal/config/certificate",
        headers=owner_headers,
        files={"certificate_file": ("valid.pfx", valid_pfx, "application/x-pkcs12")},
        data={"certificate_password": ""},
    )
    assert empty_pwd.status_code == 422
    assert empty_pwd.json()["code"] == "FISCAL_INVALID_CERTIFICATE"

    wrong_pwd = client.post(
        f"/api/v1/units/{borr.id}/fiscal/config/certificate",
        headers=owner_headers,
        files={"certificate_file": ("valid.pfx", valid_pfx, "application/x-pkcs12")},
        data={"certificate_password": "SenhaErrada"},
    )
    assert wrong_pwd.status_code == 422
    assert wrong_pwd.json()["code"] == "FISCAL_INVALID_CERTIFICATE"

    # 3. Upload válido + PUT preservando segredos e ignorando tentativa de environment no PUT
    put_payload = _valid_config_payload()
    put_payload["environment"] = "PRODUCTION"  # Não pode alterar via PUT!
    put_resp = client.put(
        f"/api/v1/units/{borr.id}/fiscal/config",
        headers=owner_headers,
        json=put_payload,
    )
    assert put_resp.status_code == 200
    put_json = put_resp.json()
    assert put_json["environment"] == "HOMOLOGATION"
    assert put_json["has_provider_credentials"] is True
    assert put_json["has_csc"] is True
    # Jamais retorna segredos
    raw_text = put_resp.text
    assert "super-secret-api-key" not in raw_text
    assert "super-secret-api-secret" not in raw_text
    assert "super-secret-csc-token" not in raw_text

    # Atualiza novamente omitindo segredos -> preserva os salvos
    partial_update = _valid_config_payload()
    partial_update.pop("provider_api_key")
    partial_update.pop("provider_api_secret")
    partial_update.pop("csc_token")
    partial_update["trade_name"] = "Borracharia Atualizada"
    put_resp2 = client.put(
        f"/api/v1/units/{borr.id}/fiscal/config",
        headers=owner_headers,
        json=partial_update,
    )
    assert put_resp2.status_code == 200
    assert put_resp2.json()["has_provider_credentials"] is True
    assert put_resp2.json()["has_csc"] is True

    cert_ok = client.post(
        f"/api/v1/units/{borr.id}/fiscal/config/certificate",
        headers=owner_headers,
        files={"certificate_file": ("../../etc/passwd/../empresa.pfx", valid_pfx, "application/x-pkcs12")},
        data={"certificate_password": "SenhaCert123!"},
    )
    assert cert_ok.status_code == 200
    cert_json = cert_ok.json()
    assert cert_json["has_certificate"] is True
    assert cert_json["has_certificate_password"] is True
    assert cert_json["certificate_filename"] == "empresa.pfx"
    assert "Borracharia Teste" in (cert_json["certificate_subject"] or "")
    assert "SenhaCert123!" not in cert_ok.text
    assert cert_json["is_complete"] is True

    # 4. Troca para PRODUCTION exige confirmação explícita
    prod_fail = client.post(
        f"/api/v1/units/{borr.id}/fiscal/config/environment",
        headers=owner_headers,
        json={"environment": "PRODUCTION", "confirm_production": False},
    )
    assert prod_fail.status_code == 422
    assert prod_fail.json()["code"] == "FISCAL_PRODUCTION_CONFIRMATION_REQUIRED"

    prod_ok = client.post(
        f"/api/v1/units/{borr.id}/fiscal/config/environment",
        headers=owner_headers,
        json={
            "environment": "PRODUCTION",
            "confirm_production": True,
            "confirmation_phrase": "PRODUCAO",
        },
    )
    assert prod_ok.status_code == 200
    assert prod_ok.json()["environment"] == "PRODUCTION"

    # Volta para homologação
    hom_ok = client.post(
        f"/api/v1/units/{borr.id}/fiscal/config/environment",
        headers=owner_headers,
        json={"environment": "HOMOLOGATION"},
    )
    assert hom_ok.status_code == 200
    assert hom_ok.json()["environment"] == "HOMOLOGATION"

    # Em APP_ENV=production com provider == fake, transição para PRODUCTION deve ser bloqueada
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("JWT_SECRET_KEY", "a-very-strong-production-secret-key-32bytes!")
    get_settings.cache_clear()
    try:
        prod_blocked = client.post(
            f"/api/v1/units/{borr.id}/fiscal/config/environment",
            headers=owner_headers,
            json={
                "environment": "PRODUCTION",
                "confirm_production": True,
                "confirmation_phrase": "PRODUCAO",
            },
        )
        assert prod_blocked.status_code == 409
        assert prod_blocked.json()["code"] == "FISCAL_REAL_PROVIDER_REQUIRED"
    finally:
        monkeypatch.delenv("APP_ENV", raising=False)
        get_settings.cache_clear()

    # Garante que banco armazena apenas versões criptografadas e audit_logs não vaza segredos
    cfg_row = db_session.query(FiscalUnitConfig).filter_by(unit_id=borr.id).one()
    assert cfg_row.certificate_pfx_encrypted != valid_pfx
    assert cfg_row.certificate_password_encrypted != "SenhaCert123!"
    audits = db_session.query(AuditLog).filter(AuditLog.unit_id == borr.id).all()
    for audit in audits:
        assert "SenhaCert123!" not in str(audit.details)
        assert "super-secret-api-key" not in str(audit.details)


def test_emit_nfse_nfce_nfe_separation_idempotency_and_downloads(
    client: TestClient, db_session: Session, seed_core_data: dict, tmp_path, monkeypatch
) -> None:
    fake_fiscal_provider.reset()
    monkeypatch.setenv("STORAGE_DIR", str(tmp_path))
    get_settings.cache_clear()
    try:
        owner_tokens = login_and_get_tokens(client, "dono")
        borr: Unit = seed_core_data["borracharia"]
        owner_headers = {"Authorization": f"Bearer {owner_tokens['access_token']}"}

        _configure_and_enable_fiscal(client, borr.id, owner_headers)
        seeded = _create_work_order_with_mixed_items(client, borr.id, owner_headers)
        wo_id = seeded["work_order"]["id"]

        # 1. Emissão manual de NFS-e (pega apenas SERVICE, sem cost_price no snapshot)
        nfse_resp = client.post(
            f"/api/v1/units/{borr.id}/fiscal/work-orders/{wo_id}/emit",
            headers={**owner_headers, "X-Idempotency-Key": "idem-nfse-1"},
            json={"doc_type": "NFSE"},
        )
        assert nfse_resp.status_code == 201, nfse_resp.text
        nfse = nfse_resp.json()
        assert nfse["doc_type"] == "NFSE"
        assert nfse["status"] == "AUTHORIZED"
        assert nfse["number"] == 1
        assert nfse["total_services"] == "100.00"
        assert nfse["total_products"] == "0.00"
        assert nfse["total_amount"] == "100.00"
        assert len(nfse["items_snapshot"]) == 1
        assert nfse["items_snapshot"][0]["item_type"] == "SERVICE"
        assert "cost_price" not in nfse["items_snapshot"][0]
        assert nfse["has_xml"] is True
        assert nfse["has_pdf"] is True

        # 2. Idempotência: segunda chamada retorna 200 OK com o MESMO ID e número
        nfse_dup = client.post(
            f"/api/v1/units/{borr.id}/fiscal/work-orders/{wo_id}/emit",
            headers={**owner_headers, "X-Idempotency-Key": "idem-nfse-2"},
            json={"doc_type": "NFSE"},
        )
        assert nfse_dup.status_code == 200
        assert nfse_dup.json()["id"] == nfse["id"]
        assert nfse_dup.json()["number"] == 1

        # 3. Emissão de NFC-e na mesma OS (pega apenas PRODUCT, sem cost_price)
        nfce_resp = client.post(
            f"/api/v1/units/{borr.id}/fiscal/work-orders/{wo_id}/emit",
            headers=owner_headers,
            json={"doc_type": "NFCE"},
        )
        assert nfce_resp.status_code == 201, nfce_resp.text
        nfce = nfce_resp.json()
        assert nfce["doc_type"] == "NFCE"
        assert nfce["status"] == "AUTHORIZED"
        assert nfce["total_products"] == "640.00"
        assert nfce["total_services"] == "0.00"
        assert len(nfce["items_snapshot"]) == 1
        assert nfce["items_snapshot"][0]["item_type"] == "PRODUCT"
        assert nfce["items_snapshot"][0]["ncm"] == "40111000"
        assert nfce["items_snapshot"][0]["cfop"] == "5102"
        assert "cost_price" not in nfce["items_snapshot"][0]

        # 4. NF-e exige endereço completo do destinatário (422 se faltar; 201 quando informado)
        nfe_fail = client.post(
            f"/api/v1/units/{borr.id}/fiscal/work-orders/{wo_id}/emit",
            headers=owner_headers,
            json={"doc_type": "NFE"},
        )
        assert nfe_fail.status_code == 422
        assert nfe_fail.json()["code"] == "FISCAL_RECIPIENT_INCOMPLETE"

        nfe_ok = client.post(
            f"/api/v1/units/{borr.id}/fiscal/work-orders/{wo_id}/emit",
            headers=owner_headers,
            json={
                "doc_type": "NFE",
                "recipient_override": {
                    "cpf_cnpj": "12345678901",
                    "ie_indicator": "9",
                    "cep": "01001000",
                    "street": "Av. Paulista",
                    "number": "1000",
                    "neighborhood": "Bela Vista",
                    "city": "São Paulo",
                    "city_ibge_code": "3550308",
                    "state": "SP",
                },
            },
        )
        assert nfe_ok.status_code == 201, nfe_ok.text
        nfe = nfe_ok.json()
        assert nfe["doc_type"] == "NFE"
        assert nfe["status"] == "AUTHORIZED"

        # 5. Download de XML e PDF salvos em STORAGE_DIR/fiscal/{unit_id}/
        xml_resp = client.get(
            f"/api/v1/units/{borr.id}/fiscal/documents/{nfe['id']}/xml",
            headers=owner_headers,
        )
        assert xml_resp.status_code == 200
        assert "application/xml" in xml_resp.headers["content-type"]
        assert xml_resp.headers.get("x-content-type-options") == "nosniff"
        assert b"<NFE " in xml_resp.content

        pdf_resp = client.get(
            f"/api/v1/units/{borr.id}/fiscal/documents/{nfe['id']}/pdf",
            headers=owner_headers,
        )
        assert pdf_resp.status_code == 200
        assert "application/pdf" in pdf_resp.headers["content-type"]
        assert pdf_resp.headers.get("x-content-type-options") == "nosniff"
        assert pdf_resp.content.startswith(b"%PDF-1.4")

        stored_xml = Path(tmp_path) / "fiscal" / str(borr.id) / f"{nfe['id']}.xml"
        assert stored_xml.is_file()

        # 6. Mesma X-Idempotency-Key em outra OS não colide na UNIQUE constraint
        seeded_other = _create_work_order_with_mixed_items(client, borr.id, owner_headers)
        wo_other_id = seeded_other["work_order"]["id"]
        other_nfse_resp = client.post(
            f"/api/v1/units/{borr.id}/fiscal/work-orders/{wo_other_id}/emit",
            headers={**owner_headers, "X-Idempotency-Key": "idem-nfse-1"},
            json={"doc_type": "NFSE"},
        )
        assert other_nfse_resp.status_code == 201, other_nfse_resp.text
        assert other_nfse_resp.json()["id"] != nfse["id"]
    finally:
        get_settings.cache_clear()


def test_rejection_retry_async_delay_cancel_rbac_and_unit_isolation(
    client: TestClient, db_session: Session, seed_core_data: dict, tmp_path, monkeypatch
) -> None:
    fake_fiscal_provider.reset()
    monkeypatch.setenv("STORAGE_DIR", str(tmp_path))
    get_settings.cache_clear()
    try:
        owner_tokens = login_and_get_tokens(client, "dono")
        emp_borr_tokens = login_and_get_tokens(client, "func_borracharia")
        emp_motos_tokens = login_and_get_tokens(client, "func_motos")

        borr: Unit = seed_core_data["borracharia"]
        mec: Unit = seed_core_data["mecanica"]
        owner_headers = {"Authorization": f"Bearer {owner_tokens['access_token']}"}
        emp_borr_headers = {"Authorization": f"Bearer {emp_borr_tokens['access_token']}"}
        emp_motos_headers = {"Authorization": f"Bearer {emp_motos_tokens['access_token']}"}

        _configure_and_enable_fiscal(client, borr.id, owner_headers)
        seeded = _create_work_order_with_mixed_items(client, borr.id, owner_headers)
        wo_id = seeded["work_order"]["id"]
        prod_id = seeded["product"]["id"]

        # 1. Rejeição simulada não altera OS nem estoque e permite reenvio
        rej_resp = client.post(
            f"/api/v1/units/{borr.id}/fiscal/work-orders/{wo_id}/emit",
            headers=emp_borr_headers,
            json={"doc_type": "NFSE", "simulation_mode": "REJECT"},
        )
        assert rej_resp.status_code == 201, rej_resp.text
        rej_doc = rej_resp.json()
        assert rej_doc["status"] == "REJECTED"
        assert rej_doc["last_error_code"] == "SEFAZ_SIMULATED_REJECTION"
        assert len(rej_doc["attempts"]) == 1
        assert rej_doc["attempts"][0]["status"] == "REJECTED"

        # OS e estoque permanecem intocados
        wo_after_fail = client.get(
            f"/api/v1/units/{borr.id}/work-orders/{wo_id}", headers=owner_headers
        ).json()
        assert wo_after_fail["status"] == "OPEN"
        prod_after_fail = client.get(
            f"/api/v1/units/{borr.id}/inventory/products/{prod_id}", headers=owner_headers
        ).json()
        assert prod_after_fail["stock_quantity"] == 10

        # Reenvio após correção autoriza e registra tentativa #2
        retry_resp = client.post(
            f"/api/v1/units/{borr.id}/fiscal/documents/{rej_doc['id']}/retry",
            headers=emp_borr_headers,
            json={"doc_type": "NFSE", "simulation_mode": "AUTHORIZE"},
        )
        assert retry_resp.status_code == 200, retry_resp.text
        retried = retry_resp.json()
        assert retried["status"] == "AUTHORIZED"
        assert len(retried["attempts"]) == 2
        assert retried["attempts"][1]["operation"] == "RETRY"
        assert retried["attempts"][1]["status"] == "SUCCESS"

        # 2. Processamento demorado assíncrono + refresh-status
        async_resp = client.post(
            f"/api/v1/units/{borr.id}/fiscal/work-orders/{wo_id}/emit",
            headers=emp_borr_headers,
            json={"doc_type": "NFCE", "simulation_mode": "ASYNC_DELAY"},
        )
        assert async_resp.status_code == 201, async_resp.text
        async_doc = async_resp.json()
        assert async_doc["status"] == "PROCESSING"
        assert async_doc["has_xml"] is False

        refresh_resp = client.post(
            f"/api/v1/units/{borr.id}/fiscal/documents/{async_doc['id']}/refresh-status",
            headers=emp_borr_headers,
        )
        assert refresh_resp.status_code == 200, refresh_resp.text
        refreshed = refresh_resp.json()
        assert refreshed["status"] == "AUTHORIZED"
        assert refreshed["has_xml"] is True
        assert refreshed["has_pdf"] is True
        assert refreshed["attempts"][-1]["operation"] == "STATUS_CHECK"

        # 3. Cancelamento: EMPLOYEE bloqueado (403); OWNER exige >= 15 chars; após cancelar permite nova emissão
        emp_cancel = client.post(
            f"/api/v1/units/{borr.id}/fiscal/documents/{retried['id']}/cancel",
            headers=emp_borr_headers,
            json={"reason": "Tentativa de cancelamento por funcionario"},
        )
        assert emp_cancel.status_code == 403

        short_reason = client.post(
            f"/api/v1/units/{borr.id}/fiscal/documents/{retried['id']}/cancel",
            headers=owner_headers,
            json={"reason": "Curto demais"},
        )
        assert short_reason.status_code == 422

        owner_cancel = client.post(
            f"/api/v1/units/{borr.id}/fiscal/documents/{retried['id']}/cancel",
            headers=owner_headers,
            json={"reason": "Erro nos valores de mão de obra lançados na OS"},
        )
        assert owner_cancel.status_code == 200, owner_cancel.text
        canceled = owner_cancel.json()
        assert canceled["status"] == "CANCELED"
        assert canceled["cancellation_reason"] == "Erro nos valores de mão de obra lançados na OS"

        # Após cancelada, é possível emitir nova NFS-e para a mesma OS preservando a cancelada no histórico
        reemit_resp = client.post(
            f"/api/v1/units/{borr.id}/fiscal/work-orders/{wo_id}/emit",
            headers=owner_headers,
            json={"doc_type": "NFSE"},
        )
        assert reemit_resp.status_code == 201
        assert reemit_resp.json()["id"] != canceled["id"]

        # 4. Isolamento entre unidades (mecânica continua desligada e funcionário de motos não acessa borracharia)
        cross_unit_list = client.get(
            f"/api/v1/units/{borr.id}/fiscal/documents", headers=emp_motos_headers
        )
        assert cross_unit_list.status_code == 403

        mec_disabled = client.get(
            f"/api/v1/units/{mec.id}/fiscal/documents", headers=owner_headers
        )
        assert mec_disabled.status_code == 403
        assert mec_disabled.json()["code"] == "MODULE_DISABLED"

        # Confere contagens no banco
        assert db_session.query(FiscalDocument).filter_by(unit_id=borr.id).count() == 3
        assert db_session.query(FiscalAttempt).filter_by(unit_id=borr.id).count() >= 6
    finally:
        get_settings.cache_clear()



def test_work_order_eligibility_missing_tax_data_and_real_adapter_501(
    client: TestClient, seed_core_data: dict, monkeypatch
) -> None:
    fake_fiscal_provider.reset()
    owner_tokens = login_and_get_tokens(client, "dono")
    borr: Unit = seed_core_data["borracharia"]
    owner_headers = {"Authorization": f"Bearer {owner_tokens['access_token']}"}

    _configure_and_enable_fiscal(client, borr.id, owner_headers)

    # 1. Produto sem NCM/CFOP (e config sem default_ncm) -> 422 FISCAL_ITEM_MISSING_TAX_DATA
    seeded_no_tax = _create_work_order_with_mixed_items(
        client,
        borr.id,
        owner_headers,
        ncm=None,
        cfop=None,
    )
    wo_no_tax = seeded_no_tax["work_order"]["id"]
    missing_tax_resp = client.post(
        f"/api/v1/units/{borr.id}/fiscal/work-orders/{wo_no_tax}/emit",
        headers=owner_headers,
        json={"doc_type": "NFCE"},
    )
    assert missing_tax_resp.status_code == 422
    assert missing_tax_resp.json()["code"] == "FISCAL_ITEM_MISSING_TAX_DATA"

    # 2. OS cancelada -> 409 FISCAL_WORK_ORDER_NOT_ELIGIBLE
    cancel_wo = client.patch(
        f"/api/v1/units/{borr.id}/work-orders/{wo_no_tax}/status",
        headers=owner_headers,
        json={"status": "CANCELED"},
    )
    assert cancel_wo.status_code == 200
    canceled_wo_emit = client.post(
        f"/api/v1/units/{borr.id}/fiscal/work-orders/{wo_no_tax}/emit",
        headers=owner_headers,
        json={"doc_type": "NFSE"},
    )
    assert canceled_wo_emit.status_code == 409
    assert canceled_wo_emit.json()["code"] == "FISCAL_WORK_ORDER_NOT_ELIGIBLE"

    # 3. OS apenas com serviço tentando NFC-e -> 422 FISCAL_NO_ELIGIBLE_ITEMS
    seeded_ok = _create_work_order_with_mixed_items(client, borr.id, owner_headers)
    wo_ok_id = seeded_ok["work_order"]["id"]
    prod_item = next(
        it for it in seeded_ok["work_order"]["items"] if it["item_type"] == "PRODUCT"
    )
    del_item = client.delete(
        f"/api/v1/units/{borr.id}/work-orders/{wo_ok_id}/items/{prod_item['id']}",
        headers=owner_headers,
    )
    assert del_item.status_code == 200
    no_prod_resp = client.post(
        f"/api/v1/units/{borr.id}/fiscal/work-orders/{wo_ok_id}/emit",
        headers=owner_headers,
        json={"doc_type": "NFCE"},
    )
    assert no_prod_resp.status_code == 422
    assert no_prod_resp.json()["code"] == "FISCAL_NO_ELIGIBLE_ITEMS"

    # 4. Adaptador real não configurado retorna 501 FISCAL_REAL_PROVIDER_NOT_CONFIGURED
    monkeypatch.setenv("FISCAL_PROVIDER", "real_gateway")
    get_settings.cache_clear()
    try:
        real_resp = client.post(
            f"/api/v1/units/{borr.id}/fiscal/work-orders/{wo_ok_id}/emit",
            headers=owner_headers,
            json={"doc_type": "NFSE"},
        )
        assert real_resp.status_code == 501
        assert real_resp.json()["code"] == "FISCAL_REAL_PROVIDER_NOT_CONFIGURED"
    finally:
        monkeypatch.delenv("FISCAL_PROVIDER", raising=False)
        get_settings.cache_clear()
