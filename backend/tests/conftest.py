import os
from collections.abc import Generator

import pytest
from fastapi import Depends
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session, sessionmaker

from app.core.auth.dependencies import require_module_enabled
from app.core.auth.security import hash_password
from app.core.modules.catalog import MODULE_CATALOG
from app.core.modules.models import UnitModule
from app.core.payment_methods.models import PaymentMethod
from app.core.units.models import Unit
from app.core.users.models import User, UserRole
from app.database import Base, get_db
from app.main import create_app


def _get_test_database_url() -> str:
    return (
        os.getenv("TEST_DATABASE_URL")
        or os.getenv("DATABASE_URL")
        or "postgresql+psycopg://postgres:postgres@localhost:5432/borracharia_test"
    )


@pytest.fixture(scope="session")
def test_engine():
    engine = create_engine(_get_test_database_url(), pool_pre_ping=True, future=True)
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    yield engine
    Base.metadata.drop_all(bind=engine)
    engine.dispose()


@pytest.fixture()
def db_session(test_engine) -> Generator[Session, None, None]:
    TestingSessionLocal = sessionmaker(
        autocommit=False, autoflush=False, bind=test_engine, class_=Session
    )
    with test_engine.begin() as conn:
        conn.execute(
            text(
                "TRUNCATE TABLE fiscal_attempts, fiscal_documents, fiscal_unit_configs, "
                "schedules, "
                "receivable_payments, receivables, cash_movements, cash_registers, "
                "whatsapp_messages, quote_items, quotes, "
                "work_order_checklists, work_order_items, work_orders, "
                "audit_logs, stock_movements, products, suppliers, "
                "refresh_tokens, unit_modules, vehicles, clients, payment_methods, "
                "users, units RESTART IDENTITY CASCADE"
            )
        )
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture()
def app(db_session: Session):
    application = create_app()

    # Rota de teste para validar require_module_enabled em PostgreSQL real
    @application.get("/api/v1/units/{unit_id}/_test-module/inventory")
    def _test_inventory_guard(
        unit: Unit = Depends(require_module_enabled("inventory")),
    ) -> dict[str, str]:
        return {"unit_slug": unit.slug}

    def override_get_db() -> Generator[Session, None, None]:
        yield db_session

    application.dependency_overrides[get_db] = override_get_db
    return application


@pytest.fixture()
def client(app) -> Generator[TestClient, None, None]:
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture()
def seed_core_data(db_session: Session) -> dict[str, object]:
    borracharia = Unit(slug="borracharia", name="Borracharia")
    mecanica = Unit(slug="mecanica_motos", name="Mecânica de Motos")
    db_session.add_all([borracharia, mecanica])
    db_session.flush()

    owner = User(
        username="dono",
        full_name="Carlos Dono",
        password_hash=hash_password("SenhaForte123!"),
        role=UserRole.OWNER.value,
        unit_id=None,
        is_active=True,
    )
    emp_borracharia = User(
        username="func_borracharia",
        full_name="João Borracheiro",
        password_hash=hash_password("SenhaForte123!"),
        role=UserRole.EMPLOYEE.value,
        unit_id=borracharia.id,
        is_active=True,
    )
    emp_motos = User(
        username="func_motos",
        full_name="Pedro Mecânico",
        password_hash=hash_password("SenhaForte123!"),
        role=UserRole.EMPLOYEE.value,
        unit_id=mecanica.id,
        is_active=True,
    )
    db_session.add_all([owner, emp_borracharia, emp_motos])

    for unit in (borracharia, mecanica):
        for mod in MODULE_CATALOG:
            db_session.add(
                UnitModule(
                    unit_id=unit.id,
                    module_code=mod.module_code,
                    is_enabled=mod.default_enabled,
                    config_json={},
                )
            )

    db_session.add_all(
        [
            PaymentMethod(code="pix", name="Pix", is_active=True),
            PaymentMethod(code="fiado", name="Fiado", is_active=True),
        ]
    )
    db_session.commit()

    return {
        "borracharia": borracharia,
        "mecanica": mecanica,
        "owner": owner,
        "emp_borracharia": emp_borracharia,
        "emp_motos": emp_motos,
    }


def login_and_get_tokens(
    client: TestClient, username: str, password: str = "SenhaForte123!"
) -> dict:
    resp = client.post(
        "/api/v1/auth/login",
        json={"username": username, "password": password},
    )
    assert resp.status_code == 200, resp.text
    return resp.json()
