from logging.config import fileConfig

from alembic import context
from sqlalchemy import engine_from_config, pool

from app.config import get_settings
from app.core.audit.models import AuditLog  # noqa: F401
from app.core.auth.models import RefreshToken  # noqa: F401
from app.core.clients.models import Client  # noqa: F401
from app.core.modules.models import UnitModule  # noqa: F401
from app.core.payment_methods.models import PaymentMethod  # noqa: F401
from app.core.units.models import Unit  # noqa: F401
from app.core.users.models import User  # noqa: F401
from app.core.vehicles.models import Vehicle  # noqa: F401
from app.modules.inventory.models import (  # noqa: F401
    Product,
    StockMovement,
    Supplier,
)
from app.modules.work_orders.models import (  # noqa: F401
    WorkOrder,
    WorkOrderItem,
    WorkOrderChecklist,
)
from app.modules.quotes.models import (  # noqa: F401
    Quote,
    QuoteItem,
)
from app.modules.whatsapp.models import (  # noqa: F401
    WhatsAppMessage,
)
from app.modules.cash_register.models import (  # noqa: F401
    CashRegister,
    CashMovement,
)
from app.modules.receivables.models import (  # noqa: F401
    Receivable,
    ReceivablePayment,
)
from app.modules.scheduling.models import (  # noqa: F401
    Schedule,
)
from app.modules.fiscal.models import (  # noqa: F401
    FiscalAttempt,
    FiscalDocument,
    FiscalUnitConfig,
)
from app.database import Base, _normalize_database_url

config = context.config

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

settings = get_settings()
normalized_url = _normalize_database_url(settings.database_url)
if not config.get_main_option("sqlalchemy.url"):
    config.set_main_option("sqlalchemy.url", normalized_url)

target_metadata = Base.metadata


def run_migrations_offline() -> None:
    url = config.get_main_option("sqlalchemy.url") or settings.database_url
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    section = config.get_section(config.config_ini_section, {})
    url = _normalize_database_url(section.get("sqlalchemy.url") or normalized_url)
    section["sqlalchemy.url"] = url

    connect_args = (
        {"prepare_threshold": None}
        if ("pooler.supabase.com" in url and ":6543" in url)
        else {}
    )

    connectable = engine_from_config(
        section,
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
        connect_args=connect_args,
    )

    with connectable.connect() as connection:
        context.configure(connection=connection, target_metadata=target_metadata)

        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
