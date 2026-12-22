from collections.abc import Generator
import os

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker
from sqlalchemy.pool import NullPool

from app.config import get_settings


class Base(DeclarativeBase):
    """Base declarativa compartilhada pelos modelos do núcleo e dos módulos."""


def _normalize_database_url(raw_url: str) -> str:
    url = raw_url.strip()
    if url.startswith("postgres://"):
        return "postgresql+psycopg://" + url[len("postgres://") :]
    if url.startswith("postgresql://") and "+psycopg" not in url:
        return "postgresql+psycopg://" + url[len("postgresql://") :]
    return url


settings = get_settings()
database_url = _normalize_database_url(settings.database_url)

is_serverless = bool(os.getenv("VERCEL"))
is_supavisor_tx_pooler = "pooler.supabase.com" in database_url and ":6543" in database_url

engine_kwargs: dict = {
    "pool_pre_ping": True,
    "future": True,
}

if is_serverless or is_supavisor_tx_pooler:
    engine_kwargs["poolclass"] = NullPool

if is_supavisor_tx_pooler:
    engine_kwargs["connect_args"] = {"prepare_threshold": None}

engine = create_engine(database_url, **engine_kwargs)

SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine,
    class_=Session,
)


def get_db() -> Generator[Session, None, None]:
    """Fornece uma sessão SQLAlchemy por requisição."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
