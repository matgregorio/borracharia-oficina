import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.config import Settings, get_settings
from app.core.auth.models import RefreshToken
from app.core.users.models import User
from tests.conftest import login_and_get_tokens


def test_login_and_me_success(client: TestClient, seed_core_data: dict) -> None:
    tokens = login_and_get_tokens(client, "dono")
    assert tokens["token_type"] == "bearer"
    assert tokens["user"]["username"] == "dono"
    assert tokens["user"]["role"] == "OWNER"

    me_resp = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {tokens['access_token']}"},
    )
    assert me_resp.status_code == 200
    assert me_resp.json()["username"] == "dono"


def test_login_lockout_after_max_attempts(
    client: TestClient, seed_core_data: dict
) -> None:
    max_attempts = get_settings().login_max_attempts
    for i in range(max_attempts - 1):
        resp = client.post(
            "/api/v1/auth/login",
            json={"username": "dono", "password": "wrong-password"},
        )
        assert resp.status_code == 401, f"Tentativa {i + 1} deveria retornar 401"

    locked_resp = client.post(
        "/api/v1/auth/login",
        json={"username": "dono", "password": "wrong-password"},
    )
    assert locked_resp.status_code == 429
    assert locked_resp.json()["code"] == "ACCOUNT_LOCKED"

    # Mesmo com a senha correta, continua bloqueado até expirar locked_until
    retry_resp = client.post(
        "/api/v1/auth/login",
        json={"username": "dono", "password": "SenhaForte123!"},
    )
    assert retry_resp.status_code == 429


def test_refresh_rotation_and_reuse_detection(
    client: TestClient, db_session: Session, seed_core_data: dict
) -> None:
    tokens = login_and_get_tokens(client, "func_borracharia")
    old_refresh = tokens["refresh_token"]

    rotated_resp = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": old_refresh},
    )
    assert rotated_resp.status_code == 200
    new_refresh = rotated_resp.json()["refresh_token"]
    assert new_refresh != old_refresh

    # Reuso do token antigo revogado deve falhar e revogar todas as sessões do usuário
    reuse_resp = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": old_refresh},
    )
    assert reuse_resp.status_code == 401
    assert reuse_resp.json()["code"] == "REFRESH_TOKEN_REVOKED"

    # Novo token também deve ter sido revogado pela detecção de reuso
    after_reuse_resp = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": new_refresh},
    )
    assert after_reuse_resp.status_code == 401

    user: User = seed_core_data["emp_borracharia"]
    active_tokens = (
        db_session.query(RefreshToken)
        .filter(RefreshToken.user_id == user.id, RefreshToken.revoked_at.is_(None))
        .count()
    )
    assert active_tokens == 0


def test_logout_revokes_refresh_token(
    client: TestClient, seed_core_data: dict
) -> None:
    tokens = login_and_get_tokens(client, "dono")
    logout_resp = client.post(
        "/api/v1/auth/logout",
        headers={"Authorization": f"Bearer {tokens['access_token']}"},
        json={"refresh_token": tokens["refresh_token"]},
    )
    assert logout_resp.status_code == 204

    refresh_resp = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": tokens["refresh_token"]},
    )
    assert refresh_resp.status_code == 401


def test_inactive_user_verifies_password_before_inactive_error(
    client: TestClient, db_session: Session, seed_core_data: dict
) -> None:
    user: User = seed_core_data["emp_borracharia"]
    user.is_active = False
    db_session.commit()

    wrong_pw = client.post(
        "/api/v1/auth/login",
        json={"username": "func_borracharia", "password": "wrong-password"},
    )
    assert wrong_pw.status_code == 401
    assert wrong_pw.json()["code"] == "INVALID_CREDENTIALS"

    right_pw = client.post(
        "/api/v1/auth/login",
        json={"username": "func_borracharia", "password": "SenhaForte123!"},
    )
    assert right_pw.status_code == 401
    assert right_pw.json()["code"] == "INACTIVE_USER"


def test_production_settings_requires_strong_jwt_secret(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("JWT_SECRET_KEY", raising=False)
    monkeypatch.delenv("FISCAL_ENCRYPTION_KEY", raising=False)
    with pytest.raises(ValidationError):
        Settings(app_env="production")

    with pytest.raises(ValidationError):
        Settings(
            app_env="production",
            jwt_secret_key="curta-demais",
            fiscal_encryption_key="chave-fiscal-producao-super-segura-com-32-chars",
        )

    with pytest.raises(ValidationError):
        Settings(
            app_env="production",
            jwt_secret_key="chave-producao-super-segura-com-mais-de-32-chars",
            fiscal_encryption_key="",
        )

    with pytest.raises(ValidationError):
        Settings(
            app_env="staging",
            jwt_secret_key="chave-producao-super-segura-com-mais-de-32-chars",
            fiscal_encryption_key="<PREENCHER_COM_OPENSSL_RAND_BASE64_32>",
        )

    with pytest.raises(ValidationError):
        Settings(
            app_env="production",
            jwt_secret_key="chave-producao-super-segura-com-mais-de-32-chars",
            fiscal_encryption_key="a" * 44,
        )

    valid = Settings(
        app_env="production",
        jwt_secret_key="chave-producao-super-segura-com-mais-de-32-chars",
        fiscal_encryption_key="chave-fiscal-producao-super-segura-com-32-chars",
    )
    assert valid.app_env == "production"
    assert valid.fiscal_provider == "fake"
    assert valid.storage_dir == "/app/storage"
