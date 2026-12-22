from contextlib import asynccontextmanager
import logging
import os
from pathlib import Path

from fastapi import Depends, FastAPI, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.config import get_settings
from app.core.auth.routes import router as auth_router
from app.core.clients.routes import router as clients_router
from app.core.exceptions import AppException, register_exception_handlers
from app.core.modules.routes import router as modules_router
from app.core.payment_methods.routes import router as payment_methods_router
from app.core.units.routes import router as units_router
from app.core.users.routes import router as users_router
from app.core.vehicles.routes import router as vehicles_router
from app.modules.inventory.manifest import register_module as register_inventory_module
from app.modules.inventory.routes import router as inventory_router
from app.modules.work_orders.manifest import register_module as register_work_orders_module
from app.modules.work_orders.routes import router as work_orders_router
from app.modules.quotes.manifest import register_module as register_quotes_module
from app.modules.quotes.routes import router as quotes_router
from app.modules.whatsapp.manifest import register_module as register_whatsapp_module
from app.modules.whatsapp.routes import router as whatsapp_router
from app.modules.cash_register.manifest import register_module as register_cash_register_module
from app.modules.cash_register.routes import router as cash_register_router
from app.modules.receivables.manifest import register_module as register_receivables_module
from app.modules.receivables.routes import router as receivables_router
from app.modules.receipts.manifest import register_module as register_receipts_module
from app.modules.receipts.routes import router as receipts_router
from app.modules.reports.manifest import register_module as register_reports_module
from app.modules.reports.routes import router as reports_router
from app.modules.scheduling.manifest import register_module as register_scheduling_module
from app.modules.scheduling.routes import router as scheduling_router
from app.modules.fiscal.manifest import register_module as register_fiscal_module
from app.modules.fiscal.routes import router as fiscal_router
from app.modules.ai_assistant.routes import router as ai_assistant_router
from app.database import SessionLocal, engine, get_db

logger = logging.getLogger(__name__)
_BOOTSTRAPPED = False
_BOOTSTRAP_LOCK_KEY = 7249103


def _run_startup_bootstrap() -> None:
    """Executa migrações Alembic e seed inicial de forma idempotente (com advisory lock)."""
    global _BOOTSTRAPPED
    if _BOOTSTRAPPED:
        return

    run_migrations = os.getenv("RUN_MIGRATIONS", "").strip().lower() in {"1", "true", "yes"}
    run_seed = os.getenv("RUN_SEED", "").strip().lower() in {"1", "true", "yes"}
    if not run_migrations and not run_seed:
        _BOOTSTRAPPED = True
        return

    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT pg_advisory_lock(:k)"), {"k": _BOOTSTRAP_LOCK_KEY})
            try:
                if run_migrations:
                    from alembic import command
                    from alembic.config import Config

                    backend_root = Path(__file__).resolve().parent.parent
                    alembic_cfg = Config(str(backend_root / "alembic.ini"))
                    alembic_cfg.set_main_option(
                        "script_location", str(backend_root / "alembic")
                    )
                    command.upgrade(alembic_cfg, "head")

                if run_seed:
                    from app.seed import seed_data

                    db = SessionLocal()
                    try:
                        seed_data(db)
                    finally:
                        db.close()
                _BOOTSTRAPPED = True
            finally:
                conn.execute(
                    text("SELECT pg_advisory_unlock(:k)"), {"k": _BOOTSTRAP_LOCK_KEY}
                )
    except Exception:
        logger.exception("Erro ao executar bootstrap de banco no startup.")


@asynccontextmanager
async def _lifespan(_application: FastAPI):
    _run_startup_bootstrap()
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    application = FastAPI(
        title="Sistema de Gestão — Borracharia e Mecânica de Motos",
        version="1.0.0-phase6",
        lifespan=_lifespan,
        docs_url="/api/docs" if settings.app_env != "production" else None,
        redoc_url=None,
        openapi_url="/api/openapi.json"
        if settings.app_env != "production"
        else None,
    )

    if settings.cors_origins_list or settings.allow_lan_cors:
        application.add_middleware(
            CORSMiddleware,
            allow_origins=settings.cors_origins_list,
            allow_origin_regex=(
                settings.lan_cors_origin_regex if settings.allow_lan_cors else None
            ),
            allow_credentials=True,
            allow_methods=["*"],
            allow_headers=["*"],
        )

    register_exception_handlers(application)

    @application.get("/api/v1/health", tags=["Health"])
    def health_check(db: Session = Depends(get_db)) -> dict[str, str]:
        try:
            db.execute(text("SELECT 1"))
        except SQLAlchemyError:
            raise AppException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                code="DATABASE_UNAVAILABLE",
                message="Banco de dados indisponível.",
            )
        return {"status": "ok", "database": "connected"}

    application.include_router(auth_router)
    application.include_router(units_router)
    application.include_router(modules_router)
    application.include_router(users_router)
    application.include_router(payment_methods_router)
    application.include_router(clients_router)
    application.include_router(vehicles_router)
    application.include_router(inventory_router)
    application.include_router(work_orders_router)
    application.include_router(quotes_router)
    application.include_router(whatsapp_router)
    application.include_router(cash_register_router)
    application.include_router(receivables_router)
    application.include_router(receipts_router)
    application.include_router(reports_router)
    application.include_router(scheduling_router)
    application.include_router(fiscal_router)
    application.include_router(ai_assistant_router)

    register_inventory_module(application)
    register_work_orders_module(application)
    register_quotes_module(application)
    register_whatsapp_module(application)
    register_cash_register_module(application)
    register_receivables_module(application)
    register_receipts_module(application)
    register_reports_module(application)
    register_scheduling_module(application)
    register_fiscal_module(application)

    return application


app = create_app()
