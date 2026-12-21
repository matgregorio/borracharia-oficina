from datetime import datetime, timedelta, timezone

from fastapi import status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.config import get_settings
from app.core.audit.service import log_audit
from app.core.auth.models import RefreshToken
from app.core.auth.schemas import TokenResponse
from app.core.auth.security import (
    create_access_token,
    generate_refresh_token,
    hash_refresh_token,
    verify_dummy_password,
    verify_password,
)
from app.core.exceptions import AppException
from app.core.users.models import User
from app.core.users.schemas import UserProfile


def _issue_tokens(
    db: Session,
    *,
    user: User,
    user_agent: str | None,
    ip_address: str | None,
) -> TokenResponse:
    settings = get_settings()
    now = datetime.now(timezone.utc)
    access_token, expires_in = create_access_token(
        user_id=user.id,
        role=user.role,
        unit_id=user.unit_id,
    )
    raw_refresh = generate_refresh_token()
    refresh_row = RefreshToken(
        user_id=user.id,
        token_hash=hash_refresh_token(raw_refresh),
        expires_at=now + timedelta(days=settings.refresh_token_expire_days),
        user_agent=user_agent[:255] if user_agent else None,
        ip_address=ip_address[:64] if ip_address else None,
    )
    db.add(refresh_row)
    return TokenResponse(
        access_token=access_token,
        refresh_token=raw_refresh,
        token_type="bearer",
        expires_in=expires_in,
        user=UserProfile.model_validate(user),
    )


def authenticate_user(
    db: Session,
    *,
    username: str,
    password: str,
    user_agent: str | None,
    ip_address: str | None,
) -> TokenResponse:
    settings = get_settings()
    if settings.auth_google_only:
        raise AppException(
            status_code=status.HTTP_403_FORBIDDEN,
            code="GOOGLE_AUTH_REQUIRED",
            message="O login com usuário e senha está desativado. Entre com sua conta Google pré-cadastrada.",
        )

    normalized_username = username.strip().lower()
    user = db.query(User).filter(User.username == normalized_username).first()

    if user is None:
        verify_dummy_password(password)
        raise AppException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="INVALID_CREDENTIALS",
            message="Usuário ou senha inválidos.",
        )

    now = datetime.now(timezone.utc)
    if user.locked_until is not None and user.locked_until > now:
        raise AppException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            code="ACCOUNT_LOCKED",
            message="Conta temporariamente bloqueada por excesso de tentativas. Tente novamente mais tarde.",
        )

    if user.password_hash is None:
        verify_dummy_password(password)
        raise AppException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="GOOGLE_AUTH_REQUIRED",
            message="Esta conta utiliza acesso exclusivo via Google. Clique em Entrar com Google.",
        )

    if not verify_password(password, user.password_hash):
        user.failed_login_attempts += 1
        if user.failed_login_attempts >= settings.login_max_attempts:
            user.locked_until = now + timedelta(
                minutes=settings.login_lockout_minutes
            )
            log_audit(
                db,
                user_id=user.id,
                unit_id=user.unit_id,
                action="LOGIN_LOCKED",
                entity_type="user",
                entity_id=user.id,
                ip_address=ip_address,
                details={"attempts": user.failed_login_attempts},
            )
            db.commit()
            raise AppException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                code="ACCOUNT_LOCKED",
                message="Conta temporariamente bloqueada por excesso de tentativas. Tente novamente mais tarde.",
            )
        db.commit()
        raise AppException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="INVALID_CREDENTIALS",
            message="Usuário ou senha inválidos.",
        )

    if not user.is_active:
        raise AppException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="INACTIVE_USER",
            message="Usuário inativo. Procure um administrador.",
        )

    user.failed_login_attempts = 0
    user.locked_until = None
    token_response = _issue_tokens(
        db,
        user=user,
        user_agent=user_agent,
        ip_address=ip_address,
    )
    log_audit(
        db,
        user_id=user.id,
        unit_id=user.unit_id,
        action="LOGIN_SUCCESS",
        entity_type="user",
        entity_id=user.id,
        ip_address=ip_address,
    )
    db.commit()
    return token_response


def authenticate_google_user(
    db: Session,
    *,
    credential: str,
    user_agent: str | None,
    ip_address: str | None,
) -> TokenResponse:
    settings = get_settings()
    google_client_id = settings.google_client_id.strip()
    if not google_client_id:
        raise AppException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            code="GOOGLE_AUTH_NOT_CONFIGURED",
            message="Autenticação Google não configurada no servidor.",
        )

    try:
        from google.auth.transport import requests as google_requests
        from google.oauth2 import id_token
    except ImportError as exc:
        raise AppException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            code="GOOGLE_AUTH_NOT_CONFIGURED",
            message="Biblioteca google-auth não instalada no servidor.",
        ) from exc

    try:
        idinfo = id_token.verify_oauth2_token(
            credential,
            google_requests.Request(),
            google_client_id,
        )
    except Exception as exc:
        raise AppException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="INVALID_GOOGLE_TOKEN",
            message="Token do Google inválido ou expirado. Tente entrar novamente.",
        ) from exc

    email = idinfo.get("email")
    email_verified = idinfo.get("email_verified")
    google_sub = idinfo.get("sub")
    avatar_url = idinfo.get("picture")

    if (
        email_verified is not True
        or not isinstance(email, str)
        or not email.strip()
        or not isinstance(google_sub, str)
        or not google_sub.strip()
    ):
        raise AppException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="GOOGLE_EMAIL_NOT_VERIFIED",
            message="A conta Google precisa ter um e-mail verificado.",
        )

    normalized_email = email.strip().lower()
    user = (
        db.query(User)
        .filter(func.lower(User.email) == normalized_email)
        .first()
    )

    if user is None:
        raise AppException(
            status_code=status.HTTP_403_FORBIDDEN,
            code="EMAIL_NOT_AUTHORIZED",
            message="Esta conta Google não está pré-cadastrada. Peça ao dono para autorizar seu e-mail em Ajustes > Equipe e Acessos.",
        )

    if not user.is_active:
        raise AppException(
            status_code=status.HTTP_403_FORBIDDEN,
            code="INACTIVE_USER",
            message="Usuário inativo. Procure um administrador.",
        )

    if user.google_sub is not None and user.google_sub != google_sub:
        raise AppException(
            status_code=status.HTTP_403_FORBIDDEN,
            code="GOOGLE_ACCOUNT_MISMATCH",
            message="Esta conta Google não corresponde à conta vinculada a este cadastro.",
        )

    if user.google_sub is None:
        user.google_sub = google_sub

    if isinstance(avatar_url, str) and avatar_url.strip():
        user.avatar_url = avatar_url.strip()[:500]

    user.failed_login_attempts = 0
    user.locked_until = None

    token_response = _issue_tokens(
        db,
        user=user,
        user_agent=user_agent,
        ip_address=ip_address,
    )
    log_audit(
        db,
        user_id=user.id,
        unit_id=user.unit_id,
        action="GOOGLE_LOGIN_SUCCESS",
        entity_type="user",
        entity_id=user.id,
        ip_address=ip_address,
        details={"email": normalized_email},
    )
    db.commit()
    return token_response


def rotate_refresh_token(
    db: Session,
    *,
    raw_refresh_token: str,
    user_agent: str | None,
    ip_address: str | None,
) -> TokenResponse:
    now = datetime.now(timezone.utc)
    token_hash = hash_refresh_token(raw_refresh_token)
    token_row = (
        db.query(RefreshToken).filter(RefreshToken.token_hash == token_hash).first()
    )

    if token_row is None:
        raise AppException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="INVALID_REFRESH_TOKEN",
            message="Sessão inválida ou expirada. Faça login novamente.",
        )

    if token_row.revoked_at is not None:
        # Detecção de reuso: revoga todas as sessões ativas do usuário.
        (
            db.query(RefreshToken)
            .filter(
                RefreshToken.user_id == token_row.user_id,
                RefreshToken.revoked_at.is_(None),
            )
            .update({RefreshToken.revoked_at: now}, synchronize_session=False)
        )
        log_audit(
            db,
            user_id=token_row.user_id,
            action="REFRESH_TOKEN_REUSE_DETECTED",
            entity_type="refresh_token",
            entity_id=token_row.id,
            ip_address=ip_address,
        )
        db.commit()
        raise AppException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="REFRESH_TOKEN_REVOKED",
            message="Sessão revogada por segurança. Faça login novamente.",
        )

    if token_row.expires_at <= now:
        raise AppException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="REFRESH_TOKEN_EXPIRED",
            message="Sessão expirada. Faça login novamente.",
        )

    user = db.get(User, token_row.user_id)
    if user is None or not user.is_active:
        raise AppException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="INACTIVE_USER",
            message="Usuário inativo.",
        )

    token_row.revoked_at = now
    token_response = _issue_tokens(
        db,
        user=user,
        user_agent=user_agent,
        ip_address=ip_address,
    )
    db.commit()
    return token_response


def revoke_refresh_token(
    db: Session,
    *,
    user: User,
    raw_refresh_token: str,
    ip_address: str | None,
) -> None:
    now = datetime.now(timezone.utc)
    token_hash = hash_refresh_token(raw_refresh_token)
    token_row = (
        db.query(RefreshToken)
        .filter(
            RefreshToken.token_hash == token_hash,
            RefreshToken.user_id == user.id,
        )
        .first()
    )
    if token_row is not None and token_row.revoked_at is None:
        token_row.revoked_at = now
        log_audit(
            db,
            user_id=user.id,
            unit_id=user.unit_id,
            action="LOGOUT",
            entity_type="refresh_token",
            entity_id=token_row.id,
            ip_address=ip_address,
        )
        db.commit()
