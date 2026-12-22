import uuid
from collections.abc import Callable

import jwt
from fastapi import Depends, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.auth.security import decode_access_token
from app.core.exceptions import AppException
from app.core.modules.catalog import MODULES_BY_CODE
from app.core.modules.models import UnitModule
from app.core.units.models import Unit
from app.core.users.models import User, UserRole
from app.database import get_db

_bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    """Valida o access token JWT e retorna o usuário ativo."""
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise AppException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="UNAUTHORIZED",
            message="Autenticação necessária.",
        )

    try:
        payload = decode_access_token(credentials.credentials)
    except jwt.PyJWTError:
        raise AppException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="INVALID_TOKEN",
            message="Token inválido ou expirado.",
        )

    if payload.get("type") != "access" or not payload.get("sub"):
        raise AppException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="INVALID_TOKEN",
            message="Token inválido.",
        )

    try:
        user_id = uuid.UUID(str(payload["sub"]))
    except ValueError:
        raise AppException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="INVALID_TOKEN",
            message="Token inválido.",
        )

    user = db.get(User, user_id)
    if user is None or not user.is_active:
        raise AppException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="UNAUTHORIZED",
            message="Usuário não encontrado ou inativo.",
        )
    return user


def require_super_admin(current_user: User = Depends(get_current_user)) -> User:
    """Restringe o acesso exclusivamente a usuários com perfil SUPER_ADMIN."""
    if current_user.role != UserRole.SUPER_ADMIN.value:
        raise AppException(
            status_code=status.HTTP_403_FORBIDDEN,
            code="SUPER_ADMIN_REQUIRED",
            message="Apenas SuperAdmin pode executar esta ação.",
        )
    return current_user


def require_owner(current_user: User = Depends(get_current_user)) -> User:
    """Restringe o acesso a usuários com perfil OWNER ou SUPER_ADMIN."""
    if not UserRole.is_owner_or_above(current_user.role):
        raise AppException(
            status_code=status.HTTP_403_FORBIDDEN,
            code="FORBIDDEN",
            message="Acesso restrito aos donos.",
        )
    return current_user


def require_unit_access(
    unit_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Unit:
    """Valida existência da unidade e permissão de acesso do usuário a ela."""
    unit = db.get(Unit, unit_id)
    if unit is None or not unit.is_active:
        raise AppException(
            status_code=status.HTTP_404_NOT_FOUND,
            code="UNIT_NOT_FOUND",
            message="Unidade não encontrada.",
        )

    if (
        not UserRole.is_owner_or_above(current_user.role)
        and current_user.unit_id != unit.id
    ):
        raise AppException(
            status_code=status.HTTP_403_FORBIDDEN,
            code="UNIT_ACCESS_DENIED",
            message="Você não tem permissão para acessar esta unidade.",
        )

    return unit


def require_module_enabled(module_code: str) -> Callable[..., Unit]:
    """Dependência FastAPI que exige módulo habilitado na unidade."""

    def _dependency(
        unit: Unit = Depends(require_unit_access),
        db: Session = Depends(get_db),
    ) -> Unit:
        definition = MODULES_BY_CODE.get(module_code)
        if definition is None:
            raise AppException(
                status_code=status.HTTP_404_NOT_FOUND,
                code="MODULE_NOT_FOUND",
                message="Módulo não encontrado.",
            )

        unit_module = (
            db.query(UnitModule)
            .filter(
                UnitModule.unit_id == unit.id,
                UnitModule.module_code == module_code,
            )
            .first()
        )
        is_enabled = (
            unit_module.is_enabled
            if unit_module is not None
            else definition.default_enabled
        )
        if not is_enabled:
            raise AppException(
                status_code=status.HTTP_403_FORBIDDEN,
                code="MODULE_DISABLED",
                message="Módulo desabilitado para esta unidade.",
            )
        return unit

    return _dependency
