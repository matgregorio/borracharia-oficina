import re
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Request, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.audit.service import log_audit
from app.core.auth.dependencies import require_owner
from app.core.auth.models import RefreshToken
from app.core.auth.security import hash_password
from app.core.exceptions import AppException
from app.core.units.models import Unit
from app.core.users.models import User, UserRole
from app.core.users.schemas import (
    UserCreateRequest,
    UserResponse,
    UserUpdateRequest,
)
from app.database import get_db

router = APIRouter(prefix="/api/v1/users", tags=["Users"])


def _generate_unique_username_from_email(db: Session, email: str) -> str:
    local_part = email.split("@", 1)[0].lower()
    cleaned = re.sub(r"[^a-z0-9_.-]+", "", local_part).strip(".-")
    if len(cleaned) < 3:
        cleaned = f"user_{cleaned}" if cleaned else "usuario"
    base = cleaned[:50]
    candidate = base
    suffix = 1
    while db.query(User).filter(User.username == candidate).first() is not None:
        suffix += 1
        candidate = f"{base[:45]}{suffix}"
    return candidate


def _validate_role_unit(db: Session, role: UserRole, unit_id: uuid.UUID | None) -> None:
    if role == UserRole.EMPLOYEE and unit_id is None:
        raise AppException(
            status_code=status.HTTP_400_BAD_REQUEST,
            code="UNIT_REQUIRED_FOR_EMPLOYEE",
            message="Funcionário deve estar vinculado a uma unidade.",
            field_errors=[
                {
                    "field": "unit_id",
                    "message": "Unidade obrigatória para perfil EMPLOYEE.",
                }
            ],
        )
    if unit_id is not None:
        unit = db.get(Unit, unit_id)
        if unit is None or not unit.is_active:
            raise AppException(
                status_code=status.HTTP_400_BAD_REQUEST,
                code="INVALID_UNIT",
                message="Unidade informada é inválida.",
                field_errors=[
                    {"field": "unit_id", "message": "Unidade não encontrada."}
                ],
            )


@router.get("", response_model=list[UserResponse])
def list_users(
    actor: User = Depends(require_owner),
    db: Session = Depends(get_db),
) -> list[UserResponse]:
    query = db.query(User)
    if actor.role != UserRole.SUPER_ADMIN.value:
        query = query.filter(User.role != UserRole.SUPER_ADMIN.value)
    users = query.order_by(User.created_at.asc()).all()
    return [UserResponse.model_validate(user) for user in users]


@router.post("", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def create_user(
    payload: UserCreateRequest,
    request: Request,
    actor: User = Depends(require_owner),
    db: Session = Depends(get_db),
) -> UserResponse:
    if (
        payload.role == UserRole.SUPER_ADMIN
        and actor.role != UserRole.SUPER_ADMIN.value
    ):
        raise AppException(
            status_code=status.HTTP_403_FORBIDDEN,
            code="FORBIDDEN",
            message="Apenas SuperAdmin pode criar usuários com perfil SuperAdmin.",
        )

    if payload.email is not None:
        existing_email = (
            db.query(User)
            .filter(func.lower(User.email) == payload.email.lower())
            .first()
        )
        if existing_email is not None:
            raise AppException(
                status_code=status.HTTP_409_CONFLICT,
                code="EMAIL_ALREADY_EXISTS",
                message="Este e-mail Google já está cadastrado para outro usuário.",
            )

    target_username = (
        payload.username
        if payload.username
        else _generate_unique_username_from_email(db, payload.email or "usuario@local")
    )

    existing = db.query(User).filter(User.username == target_username).first()
    if existing is not None:
        raise AppException(
            status_code=status.HTTP_409_CONFLICT,
            code="USERNAME_ALREADY_EXISTS",
            message="Nome de usuário já cadastrado.",
        )

    _validate_role_unit(db, payload.role, payload.unit_id)

    user = User(
        username=target_username,
        email=payload.email,
        full_name=payload.full_name,
        password_hash=hash_password(payload.password) if payload.password else None,
        role=payload.role.value,
        unit_id=payload.unit_id,
        is_active=payload.is_active,
    )
    db.add(user)
    db.flush()

    log_audit(
        db,
        user_id=actor.id,
        unit_id=user.unit_id,
        action="USER_CREATED",
        entity_type="user",
        entity_id=user.id,
        ip_address=request.client.host if request.client else None,
        details={"username": user.username, "email": user.email, "role": user.role},
    )
    db.commit()
    db.refresh(user)
    return UserResponse.model_validate(user)


@router.get("/{user_id}", response_model=UserResponse)
def get_user(
    user_id: uuid.UUID,
    actor: User = Depends(require_owner),
    db: Session = Depends(get_db),
) -> UserResponse:
    user = db.get(User, user_id)
    if user is None or (
        user.role == UserRole.SUPER_ADMIN.value
        and actor.role != UserRole.SUPER_ADMIN.value
    ):
        raise AppException(
            status_code=status.HTTP_404_NOT_FOUND,
            code="USER_NOT_FOUND",
            message="Usuário não encontrado.",
        )
    return UserResponse.model_validate(user)


@router.patch("/{user_id}", response_model=UserResponse)
def update_user(
    user_id: uuid.UUID,
    payload: UserUpdateRequest,
    request: Request,
    actor: User = Depends(require_owner),
    db: Session = Depends(get_db),
) -> UserResponse:
    user = db.get(User, user_id)
    if user is None or (
        user.role == UserRole.SUPER_ADMIN.value
        and actor.role != UserRole.SUPER_ADMIN.value
    ):
        raise AppException(
            status_code=status.HTTP_404_NOT_FOUND,
            code="USER_NOT_FOUND",
            message="Usuário não encontrado.",
        )

    data = payload.model_dump(exclude_unset=True)
    target_role = UserRole(data.get("role", user.role))
    if (
        target_role == UserRole.SUPER_ADMIN
        and actor.role != UserRole.SUPER_ADMIN.value
    ):
        raise AppException(
            status_code=status.HTTP_403_FORBIDDEN,
            code="FORBIDDEN",
            message="Apenas SuperAdmin pode atribuir o perfil SuperAdmin.",
        )

    target_is_active = (
        data["is_active"]
        if "is_active" in data and data["is_active"] is not None
        else user.is_active
    )
    if (
        user.role == UserRole.SUPER_ADMIN.value
        and user.is_active
        and (target_role != UserRole.SUPER_ADMIN or not target_is_active)
    ):
        other_active_super_admins = (
            db.query(User)
            .filter(
                User.role == UserRole.SUPER_ADMIN.value,
                User.is_active.is_(True),
                User.id != user.id,
            )
            .count()
        )
        if other_active_super_admins == 0:
            raise AppException(
                status_code=status.HTTP_400_BAD_REQUEST,
                code="LAST_SUPER_ADMIN",
                message="Não é possível desativar ou rebaixar o último SuperAdmin ativo do sistema.",
            )

    target_unit_id = data["unit_id"] if "unit_id" in data else user.unit_id
    _validate_role_unit(db, target_role, target_unit_id)

    if "email" in data:
        new_email = data["email"]
        if new_email is not None:
            existing_email = (
                db.query(User)
                .filter(
                    func.lower(User.email) == new_email.lower(),
                    User.id != user.id,
                )
                .first()
            )
            if existing_email is not None:
                raise AppException(
                    status_code=status.HTTP_409_CONFLICT,
                    code="EMAIL_ALREADY_EXISTS",
                    message="Este e-mail Google já está cadastrado para outro usuário.",
                )
        if user.email != new_email:
            user.email = new_email
            user.google_sub = None

    if "full_name" in data:
        user.full_name = data["full_name"]
    if "password" in data and data["password"] is not None:
        user.password_hash = hash_password(data["password"])
    if "role" in data and data["role"] is not None:
        user.role = data["role"].value
    if "unit_id" in data:
        user.unit_id = data["unit_id"]
    if "is_active" in data and data["is_active"] is not None:
        user.is_active = data["is_active"]
        if not user.is_active:
            now = datetime.now(timezone.utc)
            (
                db.query(RefreshToken)
                .filter(
                    RefreshToken.user_id == user.id,
                    RefreshToken.revoked_at.is_(None),
                )
                .update({RefreshToken.revoked_at: now}, synchronize_session=False)
            )

    log_audit(
        db,
        user_id=actor.id,
        unit_id=user.unit_id,
        action="USER_UPDATED",
        entity_type="user",
        entity_id=user.id,
        ip_address=request.client.host if request.client else None,
        details={"updated_fields": sorted(k for k in data.keys() if k != "password")},
    )
    db.commit()
    db.refresh(user)
    return UserResponse.model_validate(user)
