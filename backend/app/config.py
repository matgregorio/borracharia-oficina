from functools import lru_cache
from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_DEV_JWT_SECRET = "dev-only-change-in-production-32chars-min"


class Settings(BaseSettings):
    """Configurações da aplicação carregadas via variáveis de ambiente."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: str = Field(default="development")
    tz: str = Field(default="America/Sao_Paulo")

    database_url: str = Field(
        default="postgresql+psycopg://postgres:postgres@localhost:5432/borracharia"
    )
    test_database_url: str | None = Field(default=None)

    jwt_secret_key: str = Field(default=_DEV_JWT_SECRET)
    jwt_algorithm: str = Field(default="HS256")
    access_token_expire_minutes: int = Field(default=30, ge=1)
    refresh_token_expire_days: int = Field(default=30, ge=1)

    login_max_attempts: int = Field(default=5, ge=1)
    login_lockout_minutes: int = Field(default=15, ge=1)

    cors_origins: str = Field(default="http://localhost:5173,http://localhost:3000")
    allow_lan_cors: bool = Field(default=True)
    lan_cors_origin_regex: str = Field(
        default=r"^https?://(localhost|127\.0\.0\.1|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}|[a-zA-Z0-9_-]+\.local)(:\d+)?$"
    )
    seed_default_password: str = Field(default="Borracharia@2026")

    fiscal_encryption_key: str = Field(default="")
    fiscal_provider: str = Field(default="fake")
    storage_dir: str = Field(default="/app/storage")

    google_client_id: str = Field(default="")
    auth_google_only: bool = Field(default=False)
    initial_super_admin_emails: str = Field(default="mateusgregorio178@gmail.com")
    initial_owner_emails: str = Field(default="mateusgregorio178@gmail.com")

    gemini_api_key: str = Field(default="")
    gemini_model: str = Field(default="gemini-3.5-flash-lite")

    @model_validator(mode="after")
    def validate_production_secrets(self) -> "Settings":
        if self.app_env.strip().lower() not in {"development", "test"}:
            if (
                self.jwt_secret_key == _DEV_JWT_SECRET
                or len(self.jwt_secret_key.strip()) < 32
            ):
                raise ValueError(
                    "JWT_SECRET_KEY deve ter ao menos 32 caracteres e ser diferente do padrão de desenvolvimento em produção."
                )
            fiscal_key = self.fiscal_encryption_key.strip()
            upper_key = fiscal_key.upper()
            if (
                not fiscal_key
                or len(fiscal_key) < 32
                or len(set(fiscal_key)) < 8
                or upper_key.startswith("<PREENCHER")
                or "CHANGE-IN-PRODUCTION" in upper_key
                or "DEV-ONLY" in upper_key
                or "TEST-ONLY" in upper_key
            ):
                raise ValueError(
                    "FISCAL_ENCRYPTION_KEY é obrigatória fora de desenvolvimento/teste, deve ter ao menos 32 caracteres de entropia e não usar placeholders."
                )
        return self

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def initial_super_admin_emails_list(self) -> list[str]:
        return [
            email.strip().lower()
            for email in self.initial_super_admin_emails.split(",")
            if email.strip()
        ]

    @property
    def initial_owner_emails_list(self) -> list[str]:
        return [
            email.strip().lower()
            for email in self.initial_owner_emails.split(",")
            if email.strip()
        ]


@lru_cache
def get_settings() -> Settings:
    return Settings()
