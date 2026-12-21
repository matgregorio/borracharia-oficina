import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.core.users.models import UserRole


def _normalize_optional_email(value: str | None) -> str | None:
    if value is None:
        return None
    normalized = str(value).strip().lower()
    if not normalized:
        return None
    if " " in normalized or "@" not in normalized:
        raise ValueError("Informe um e-mail Google válido.")
    local_part, _, domain = normalized.partition("@")
    if not local_part or not domain or "." not in domain:
        raise ValueError("Informe um e-mail Google válido.")
    return normalized


class UserProfile(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    username: str
    email: str | None = None
    avatar_url: str | None = None
    full_name: str
    role: UserRole
    unit_id: uuid.UUID | None = None
    is_active: bool


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    username: str
    email: str | None = None
    avatar_url: str | None = None
    full_name: str
    role: UserRole
    unit_id: uuid.UUID | None = None
    is_active: bool
    created_at: datetime


class UserCreateRequest(BaseModel):
    username: str | None = Field(default=None, min_length=3, max_length=60)
    email: str | None = Field(default=None, max_length=255)
    full_name: str = Field(..., min_length=2, max_length=150)
    password: str | None = Field(default=None, min_length=6, max_length=128)
    role: UserRole
    unit_id: uuid.UUID | None = None
    is_active: bool = True

    @field_validator("username", mode="before")
    @classmethod
    def normalize_username(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = str(value).strip().lower()
        if not normalized:
            return None
        if " " in normalized:
            raise ValueError("Nome de usuário não pode conter espaços.")
        return normalized

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value: str | None) -> str | None:
        return _normalize_optional_email(value)

    @field_validator("password", mode="before")
    @classmethod
    def normalize_password(cls, value: str | None) -> str | None:
        if value is None or str(value) == "":
            return None
        return str(value)

    @field_validator("full_name")
    @classmethod
    def strip_full_name(cls, value: str) -> str:
        stripped = value.strip()
        if len(stripped) < 2:
            raise ValueError("Nome completo deve ter ao menos 2 caracteres.")
        return stripped

    @model_validator(mode="after")
    def validate_auth_identity(self) -> "UserCreateRequest":
        if not self.email and not self.username:
            raise ValueError("Informe o e-mail Google autorizado ou um nome de usuário.")
        if not self.email and not self.password:
            raise ValueError(
                "Informe o e-mail da conta Google ou uma senha com ao menos 6 caracteres."
            )
        return self


class UserUpdateRequest(BaseModel):
    email: str | None = Field(default=None, max_length=255)
    full_name: str | None = Field(default=None, min_length=2, max_length=150)
    password: str | None = Field(default=None, min_length=6, max_length=128)
    role: UserRole | None = None
    unit_id: uuid.UUID | None = None
    is_active: bool | None = None

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value: str | None) -> str | None:
        return _normalize_optional_email(value)

    @field_validator("password", mode="before")
    @classmethod
    def normalize_password(cls, value: str | None) -> str | None:
        if value is None or str(value) == "":
            return None
        return str(value)

    @field_validator("full_name")
    @classmethod
    def strip_full_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        if len(stripped) < 2:
            raise ValueError("Nome completo deve ter ao menos 2 caracteres.")
        return stripped
