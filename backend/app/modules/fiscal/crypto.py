import base64
from dataclasses import dataclass
from datetime import datetime, timezone
import hashlib
import json
import os
import re
from typing import Any

from cryptography.fernet import Fernet, InvalidToken
from cryptography.hazmat.primitives.serialization import pkcs12
from fastapi import status

from app.config import get_settings
from app.core.exceptions import AppException

MAX_CERTIFICATE_SIZE_BYTES = 5 * 1024 * 1024  # 5 MB
MIN_CERTIFICATE_SIZE_BYTES = 16
ALLOWED_CERTIFICATE_EXTENSIONS = (".pfx", ".p12")

_EPHEMERAL_DEV_TEST_KEY: bytes | None = None
_SAFE_FILENAME_RE = re.compile(r"[^A-Za-z0-9._-]+")


@dataclass(frozen=True)
class CertificateMetadata:
    """Metadados públicos extraídos diretamente do certificado X.509 dentro do PKCS#12."""

    filename: str
    subject: str
    expires_at: datetime


def _is_non_prod_env(app_env: str) -> bool:
    return app_env.strip().lower() in {"development", "test"}


def _get_or_create_ephemeral_key() -> bytes:
    global _EPHEMERAL_DEV_TEST_KEY
    if _EPHEMERAL_DEV_TEST_KEY is None:
        _EPHEMERAL_DEV_TEST_KEY = Fernet.generate_key()
    return _EPHEMERAL_DEV_TEST_KEY


def _derive_fernet_key(raw_key: str, app_env: str) -> bytes:
    cleaned = raw_key.strip()
    if not cleaned:
        if _is_non_prod_env(app_env):
            return _get_or_create_ephemeral_key()
        raise RuntimeError(
            "FISCAL_ENCRYPTION_KEY é obrigatória fora de desenvolvimento e teste."
        )

    upper = cleaned.upper()
    if not _is_non_prod_env(app_env) and (
        upper.startswith("<PREENCHER")
        or "CHANGE-IN-PRODUCTION" in upper
        or "DEV-ONLY" in upper
        or "TEST-ONLY" in upper
    ):
        raise ValueError(
            "FISCAL_ENCRYPTION_KEY contém placeholder inseguro fora de desenvolvimento/teste."
        )

    # 1. Chave Fernet urlsafe base64 pronta (44 chars -> 32 bytes)
    if len(cleaned) == 44:
        try:
            raw_key_bytes = cleaned.encode("utf-8")
            Fernet(raw_key_bytes)
            return raw_key_bytes
        except Exception:
            pass

    # 2. Chave base64 padrão (32 bytes decodificados, ex.: openssl rand -base64 32)
    try:
        decoded_std = base64.b64decode(cleaned.encode("utf-8"), validate=True)
        if len(decoded_std) == 32:
            return base64.urlsafe_b64encode(decoded_std)
    except Exception:
        pass

    # 3. Chave hexadecimal de 64 chars (32 bytes, ex.: openssl rand -hex 32)
    if len(cleaned) == 64:
        try:
            raw_hex = bytes.fromhex(cleaned)
            if len(raw_hex) == 32:
                return base64.urlsafe_b64encode(raw_hex)
        except ValueError:
            pass

    # 4. Passphrase com ao menos 32 caracteres de entropia -> derivação SHA-256 -> Fernet
    if len(cleaned) >= 32 and len(set(cleaned)) >= 8:
        digest = hashlib.sha256(cleaned.encode("utf-8")).digest()
        return base64.urlsafe_b64encode(digest)

    raise ValueError(
        "FISCAL_ENCRYPTION_KEY inválida: forneça uma chave Fernet/base64 de 32 bytes, hex de 64 chars ou segredo com >= 32 caracteres."
    )


def _get_fernet() -> Fernet:
    settings = get_settings()
    key = _derive_fernet_key(settings.fiscal_encryption_key, settings.app_env)
    return Fernet(key)


def encrypt_bytes(raw_data: bytes) -> bytes:
    """Criptografa bytes em repouso utilizando Fernet (AES-CBC + HMAC-SHA256)."""
    if not raw_data:
        raise ValueError("Conteúdo binário vazio não pode ser criptografado.")
    return _get_fernet().encrypt(raw_data)


def decrypt_bytes(token: bytes) -> bytes:
    """Descriptografa bytes armazenados em repouso."""
    try:
        return _get_fernet().decrypt(token)
    except InvalidToken as exc:
        raise AppException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            code="FISCAL_CRYPTO_ERROR",
            message="Não foi possível descriptografar os dados fiscais configurados. Verifique a chave de criptografia do servidor.",
        ) from exc


def encrypt_text(plain_text: str) -> str:
    """Criptografa texto sensível em repouso retornando token UTF-8."""
    return encrypt_bytes(plain_text.encode("utf-8")).decode("utf-8")


def decrypt_text(token_text: str) -> str:
    """Descriptografa texto sensível armazenado em repouso."""
    return decrypt_bytes(token_text.encode("utf-8")).decode("utf-8")


def encrypt_json(payload: dict[str, Any]) -> str:
    """Serializa e criptografa dicionário de segredos em repouso."""
    raw = json.dumps(payload, separators=(",", ":"), ensure_ascii=False)
    return encrypt_text(raw)


def decrypt_json(token_text: str) -> dict[str, Any]:
    """Descriptografa dicionário JSON de segredos."""
    raw = decrypt_text(token_text)
    loaded = json.loads(raw)
    if not isinstance(loaded, dict):
        return {}
    return loaded


def sanitize_certificate_filename(raw_filename: str | None) -> str:
    """Valida extensão .pfx/.p12 e normaliza nome para exibição segura sem path."""
    base = os.path.basename((raw_filename or "").replace("\\", "/").strip())
    if not base:
        raise AppException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            code="FISCAL_INVALID_CERTIFICATE",
            message="Envie um arquivo de certificado digital no formato .pfx ou .p12.",
        )
    lower = base.lower()
    if not lower.endswith(ALLOWED_CERTIFICATE_EXTENSIONS):
        raise AppException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            code="FISCAL_INVALID_CERTIFICATE",
            message="Formato inválido: envie um arquivo de certificado digital .pfx ou .p12.",
        )
    sanitized = _SAFE_FILENAME_RE.sub("_", base).strip("._")
    if not sanitized or not sanitized.lower().endswith(ALLOWED_CERTIFICATE_EXTENSIONS):
        sanitized = "certificado_a1.pfx"
    return sanitized[:200]


def validate_and_parse_pkcs12(
    pfx_bytes: bytes,
    password: str,
    filename: str | None = None,
) -> CertificateMetadata:
    """Valida tamanho, extensão, estrutura PKCS#12 real e validade temporal do certificado A1."""
    safe_name = sanitize_certificate_filename(filename)

    if len(pfx_bytes) < MIN_CERTIFICATE_SIZE_BYTES:
        raise AppException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            code="FISCAL_INVALID_CERTIFICATE",
            message="O arquivo do certificado A1 está vazio ou corrompido.",
        )
    if len(pfx_bytes) > MAX_CERTIFICATE_SIZE_BYTES:
        raise AppException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            code="FISCAL_INVALID_CERTIFICATE",
            message="O arquivo do certificado é muito grande. Escolha um arquivo de até 5 MB.",
        )
    if not password or not password.strip():
        raise AppException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            code="FISCAL_INVALID_CERTIFICATE",
            message="Informe a senha do certificado digital A1.",
        )

    try:
        private_key, cert, _additional = pkcs12.load_key_and_certificates(
            pfx_bytes,
            password.encode("utf-8"),
        )
    except (ValueError, TypeError) as exc:
        raise AppException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            code="FISCAL_INVALID_CERTIFICATE",
            message="Certificado digital A1 inválido, corrompido ou senha incorreta.",
        ) from exc

    if private_key is None or cert is None:
        raise AppException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            code="FISCAL_INVALID_CERTIFICATE",
            message="O arquivo enviado não contém chave privada e certificado X.509 válidos.",
        )

    expires_at = getattr(cert, "not_valid_after_utc", None)
    if expires_at is None:
        expires_at = cert.not_valid_after.replace(tzinfo=timezone.utc)
    starts_at = getattr(cert, "not_valid_before_utc", None)
    if starts_at is None:
        starts_at = cert.not_valid_before.replace(tzinfo=timezone.utc)

    now = datetime.now(timezone.utc)
    if expires_at <= now:
        raise AppException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            code="FISCAL_INVALID_CERTIFICATE",
            message=(
                f"Certificado digital A1 vencido em {expires_at.strftime('%d/%m/%Y')}. "
                "Envie um certificado válido."
            ),
        )
    if starts_at > now:
        raise AppException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            code="FISCAL_INVALID_CERTIFICATE",
            message=(
                f"Certificado digital A1 ainda não é válido (início em {starts_at.strftime('%d/%m/%Y')})."
            ),
        )

    subject = cert.subject.rfc4514_string()[:255] or "Certificado A1"
    return CertificateMetadata(
        filename=safe_name,
        subject=subject,
        expires_at=expires_at,
    )
