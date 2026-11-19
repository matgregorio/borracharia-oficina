from datetime import date, timedelta
from decimal import Decimal
import urllib.parse
import uuid
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.auth.security import create_access_token
from app.core.clients.models import Client
from app.core.events.bus import event_bus
from app.core.modules.models import UnitModule
from app.core.units.models import Unit
from app.core.users.models import User, UserRole
from app.core.vehicles.models import Vehicle, VehicleType
from app.modules.scheduling.models import Schedule, ScheduleStatus
from app.modules.work_orders.models import WorkOrder, WorkOrderStatus


@pytest.fixture()
def setup_scheduling_env(db_session: Session):
    borracharia = Unit(slug="borracharia", name="Borracharia Central", phone="11999990001", address="Rua dos Pneus, 100")
    mecanica = Unit(slug="mecanica_motos", name="Mecânica Central", phone="11999990002", address="Av das Motos, 200")
    db_session.add_all([borracharia, mecanica])
    db_session.flush()

    # Módulos habilitados
    for unit in (borracharia, mecanica):
        db_session.add_all([
            UnitModule(unit_id=unit.id, module_code="scheduling", is_enabled=True, config_json={}),
            UnitModule(unit_id=unit.id, module_code="work_orders", is_enabled=True, config_json={}),
            UnitModule(unit_id=unit.id, module_code="inventory", is_enabled=True, config_json={}),
        ])

    owner = User(
        username="dono_sched",
        full_name="Dono Borracharia",
        password_hash="fake",
        role=UserRole.OWNER.value,
        unit_id=None,
        is_active=True,
    )
    employee = User(
        username="func_sched",
        full_name="Func Borracharia",
        password_hash="fake",
        role=UserRole.EMPLOYEE.value,
        unit_id=borracharia.id,
        is_active=True,
    )
    db_session.add_all([owner, employee])
    db_session.flush()

    # Clientes
    c1 = Client(
        unit_id=borracharia.id,
        full_name="Carlos Cliente",
        phone="11987654321",
        credit_limit=Decimal("1000.00"),
    )
    c2 = Client(
        unit_id=borracharia.id,
        full_name="Marcos Silva",
        phone="11911112222",
        credit_limit=Decimal("500.00"),
    )
    c_sem_tel = Client(
        unit_id=borracharia.id,
        full_name="Cliente Sem Telefone",
        phone=None,
    )
    db_session.add_all([c1, c2, c_sem_tel])
    db_session.flush()

    # Veículos
    v1 = Vehicle(
        unit_id=borracharia.id,
        client_id=c1.id,
        license_plate="ABC1D23",
        brand="Fiat",
        model="Uno 1.0",
        vehicle_type=VehicleType.CAR.value,
    )
    v2 = Vehicle(
        unit_id=borracharia.id,
        client_id=c2.id,
        license_plate="XYZ9K88",
        brand="VW",
        model="Gol 1.6",
        vehicle_type=VehicleType.CAR.value,
    )
    db_session.add_all([v1, v2])
    db_session.flush()
    db_session.commit()

    owner_token = create_access_token({"sub": str(owner.id), "role": owner.role})
    emp_token = create_access_token({"sub": str(employee.id), "role": employee.role})

    return {
        "borracharia": borracharia,
        "mecanica": mecanica,
        "owner": owner,
        "employee": employee,
        "owner_headers": {"Authorization": f"Bearer {owner_token}"},
        "emp_headers": {"Authorization": f"Bearer {emp_token}"},
        "client1": c1,
        "client2": c2,
        "client_sem_tel": c_sem_tel,
        "vehicle1": v1,
        "vehicle2": v2,
    }


def test_create_schedule_success(client: TestClient, setup_scheduling_env):
    env = setup_scheduling_env
    u_id = env["borracharia"].id

    payload = {
        "client_id": str(env["client1"].id),
        "vehicle_id": str(env["vehicle1"].id),
        "scheduled_date": str(date.today()),
        "scheduled_time": "09:00",
        "estimated_duration_minutes": 45,
        "service_description": "Troca de 2 pneus e alinhamento",
        "notes": "Cliente aguardará na sala de espera",
    }

    res = client.post(
        f"/api/v1/units/{u_id}/schedules",
        json=payload,
        headers=env["emp_headers"],
    )
    assert res.status_code == 201, res.text
    data = res.json()
    assert data["client_name"] == "Carlos Cliente"
    assert data["vehicle_plate"] == "ABC1D23"
    assert data["vehicle_model"] == "Uno 1.0"
    assert data["status"] == "SCHEDULED"
    assert data["scheduled_time"] == "09:00"
    assert data["estimated_duration_minutes"] == 45


def test_create_schedule_without_vehicle(client: TestClient, setup_scheduling_env):
    env = setup_scheduling_env
    u_id = env["borracharia"].id

    payload = {
        "client_id": str(env["client1"].id),
        "vehicle_id": None,
        "scheduled_date": str(date.today() + timedelta(days=2)),
        "scheduled_time": "14:30",
        "service_description": "Conserto de pneu avulso",
    }

    res = client.post(
        f"/api/v1/units/{u_id}/schedules",
        json=payload,
        headers=env["emp_headers"],
    )
    assert res.status_code == 201
    data = res.json()
    assert data["vehicle_id"] is None
    assert data["vehicle_plate"] is None
    assert data["status"] == "SCHEDULED"


def test_create_schedule_vehicle_client_mismatch(client: TestClient, setup_scheduling_env):
    env = setup_scheduling_env
    u_id = env["borracharia"].id

    # client1 tentando agendar com vehicle2 (pertence ao client2)
    payload = {
        "client_id": str(env["client1"].id),
        "vehicle_id": str(env["vehicle2"].id),
        "scheduled_date": str(date.today()),
        "scheduled_time": "11:00",
        "service_description": "Revisão geral",
    }

    res = client.post(
        f"/api/v1/units/{u_id}/schedules",
        json=payload,
        headers=env["emp_headers"],
    )
    assert res.status_code == 400
    err = res.json()
    assert err["code"] == "VEHICLE_CLIENT_MISMATCH"
    assert "não pertence ao cliente" in err["message"]


def test_create_schedule_time_conflict(client: TestClient, setup_scheduling_env):
    env = setup_scheduling_env
    u_id = env["borracharia"].id

    target_date = str(date.today() + timedelta(days=3))
    payload1 = {
        "client_id": str(env["client1"].id),
        "vehicle_id": str(env["vehicle1"].id),
        "scheduled_date": target_date,
        "scheduled_time": "10:00",
        "service_description": "Balanceamento e rodízio",
    }
    res1 = client.post(f"/api/v1/units/{u_id}/schedules", json=payload1, headers=env["emp_headers"])
    assert res1.status_code == 201

    # Mesmo dia e horário na mesma unidade
    payload2 = {
        "client_id": str(env["client2"].id),
        "vehicle_id": str(env["vehicle2"].id),
        "scheduled_date": target_date,
        "scheduled_time": "10:00",
        "service_description": "Calibragem e remendo",
    }
    res2 = client.post(f"/api/v1/units/{u_id}/schedules", json=payload2, headers=env["emp_headers"])
    assert res2.status_code == 409
    err = res2.json()
    assert err["code"] == "SCHEDULE_CONFLICT"


def test_list_schedules_with_filters(client: TestClient, setup_scheduling_env):
    env = setup_scheduling_env
    u_id = env["borracharia"].id

    d1 = date.today()
    d2 = date.today() + timedelta(days=1)

    # Cria 2 agendamentos em dias diferentes
    client.post(
        f"/api/v1/units/{u_id}/schedules",
        json={
            "client_id": str(env["client1"].id),
            "scheduled_date": str(d1),
            "scheduled_time": "08:00",
            "service_description": "Serviço Dia 1",
        },
        headers=env["emp_headers"],
    )
    client.post(
        f"/api/v1/units/{u_id}/schedules",
        json={
            "client_id": str(env["client2"].id),
            "scheduled_date": str(d2),
            "scheduled_time": "15:00",
            "service_description": "Serviço Dia 2",
        },
        headers=env["emp_headers"],
    )

    # Filtro por data exata d1
    r_d1 = client.get(f"/api/v1/units/{u_id}/schedules?date={d1}", headers=env["emp_headers"])
    assert r_d1.status_code == 200
    assert r_d1.json()["total"] == 1
    assert r_d1.json()["items"][0]["service_description"] == "Serviço Dia 1"

    # Filtro por client_id
    r_c2 = client.get(f"/api/v1/units/{u_id}/schedules?client_id={env['client2'].id}", headers=env["emp_headers"])
    assert r_c2.status_code == 200
    assert r_c2.json()["total"] == 1
    assert r_c2.json()["items"][0]["client_name"] == "Marcos Silva"


def test_get_and_update_schedule(client: TestClient, setup_scheduling_env):
    env = setup_scheduling_env
    u_id = env["borracharia"].id

    create_res = client.post(
        f"/api/v1/units/{u_id}/schedules",
        json={
            "client_id": str(env["client1"].id),
            "scheduled_date": str(date.today()),
            "scheduled_time": "16:00",
            "service_description": "Pneu murcho",
        },
        headers=env["emp_headers"],
    )
    assert create_res.status_code == 201
    s_id = create_res.json()["id"]

    # Consulta detalhes
    get_res = client.get(f"/api/v1/units/{u_id}/schedules/{s_id}", headers=env["emp_headers"])
    assert get_res.status_code == 200
    assert get_res.json()["id"] == s_id

    # Atualiza status e horário
    patch_res = client.patch(
        f"/api/v1/units/{u_id}/schedules/{s_id}",
        json={
            "status": "CONFIRMED",
            "scheduled_time": "16:30",
            "notes": "Confirmado por ligação",
        },
        headers=env["emp_headers"],
    )
    assert patch_res.status_code == 200
    pdata = patch_res.json()
    assert pdata["status"] == "CONFIRMED"
    assert pdata["scheduled_time"] == "16:30"
    assert pdata["notes"] == "Confirmado por ligação"


def test_convert_to_work_order_success(client: TestClient, setup_scheduling_env, db_session: Session):
    env = setup_scheduling_env
    u_id = env["borracharia"].id

    create_res = client.post(
        f"/api/v1/units/{u_id}/schedules",
        json={
            "client_id": str(env["client1"].id),
            "vehicle_id": str(env["vehicle1"].id),
            "scheduled_date": str(date.today()),
            "scheduled_time": "09:30",
            "service_description": "Troca de 2 pneus e balanceamento",
        },
        headers=env["emp_headers"],
    )
    s_id = create_res.json()["id"]

    # Converte em OS em 1 toque
    conv_res = client.post(
        f"/api/v1/units/{u_id}/schedules/{s_id}/convert-to-work-order",
        headers=env["emp_headers"],
    )
    assert conv_res.status_code == 200, conv_res.text
    cdata = conv_res.json()
    assert cdata["schedule_id"] == s_id
    assert cdata["work_order_id"] is not None
    assert cdata["work_order_number"] >= 1
    assert "sucesso" in cdata["message"]

    # Verifica status do agendamento atualizado para IN_ATTENDANCE
    get_res = client.get(f"/api/v1/units/{u_id}/schedules/{s_id}", headers=env["emp_headers"])
    assert get_res.status_code == 200
    assert get_res.json()["status"] == "IN_ATTENDANCE"
    assert get_res.json()["work_order_id"] == cdata["work_order_id"]

    # Tentativa de converter novamente -> 400 SCHEDULE_ALREADY_CONVERTED
    conv_again = client.post(
        f"/api/v1/units/{u_id}/schedules/{s_id}/convert-to-work-order",
        headers=env["emp_headers"],
    )
    assert conv_again.status_code == 400
    assert conv_again.json()["code"] == "SCHEDULE_ALREADY_CONVERTED"

    # Simula conclusão da OS disparando evento work_order.completed
    wo_id = uuid.UUID(cdata["work_order_id"])
    event_bus.publish(
        db_session,
        "work_order.completed",
        {"unit_id": str(u_id), "work_order_id": str(wo_id)},
    )
    # Verifica se agendamento passou para COMPLETED
    sched_db = db_session.execute(
        Schedule.__table__.select().where(Schedule.id == uuid.UUID(s_id))
    ).first()
    assert sched_db.status == "COMPLETED"


def test_whatsapp_message_confirmation_and_reminder(client: TestClient, setup_scheduling_env):
    env = setup_scheduling_env
    u_id = env["borracharia"].id

    create_res = client.post(
        f"/api/v1/units/{u_id}/schedules",
        json={
            "client_id": str(env["client1"].id),
            "vehicle_id": str(env["vehicle1"].id),
            "scheduled_date": str(date.today()),
            "scheduled_time": "14:00",
            "service_description": "Conserto e alinhamento",
        },
        headers=env["emp_headers"],
    )
    s_id = create_res.json()["id"]

    # Modelo 5.1 - CONFIRMATION
    r_conf = client.get(
        f"/api/v1/units/{u_id}/schedules/{s_id}/whatsapp-message?message_type=CONFIRMATION",
        headers=env["emp_headers"],
    )
    assert r_conf.status_code == 200
    data_conf = r_conf.json()
    assert data_conf["phone"] == "5511987654321"
    assert "Seu horário foi agendado com sucesso" in data_conf["content"]
    assert "wa.me/5511987654321" in data_conf["whatsapp_url"]

    # Modelo 5.2 - REMINDER
    r_rem = client.get(
        f"/api/v1/units/{u_id}/schedules/{s_id}/whatsapp-message?message_type=REMINDER",
        headers=env["emp_headers"],
    )
    assert r_rem.status_code == 200
    data_rem = r_rem.json()
    assert "Lembrando do seu agendamento hoje" in data_rem["content"]
    assert "wa.me/5511987654321" in data_rem["whatsapp_url"]


def test_whatsapp_message_missing_phone(client: TestClient, setup_scheduling_env):
    env = setup_scheduling_env
    u_id = env["borracharia"].id

    create_res = client.post(
        f"/api/v1/units/{u_id}/schedules",
        json={
            "client_id": str(env["client_sem_tel"].id),
            "scheduled_date": str(date.today()),
            "scheduled_time": "15:00",
            "service_description": "Serviço sem telefone",
        },
        headers=env["emp_headers"],
    )
    s_id = create_res.json()["id"]

    res = client.get(
        f"/api/v1/units/{u_id}/schedules/{s_id}/whatsapp-message",
        headers=env["emp_headers"],
    )
    assert res.status_code == 400
    assert res.json()["code"] == "INVALID_PHONE"


def test_scheduling_module_disabled_guard(client: TestClient, setup_scheduling_env, db_session: Session):
    env = setup_scheduling_env
    u_id = env["borracharia"].id

    # Desabilita módulo scheduling
    mod = db_session.query(UnitModule).filter(
        UnitModule.unit_id == u_id, UnitModule.module_code == "scheduling"
    ).first()
    mod.is_enabled = False
    db_session.commit()

    res = client.get(f"/api/v1/units/{u_id}/schedules", headers=env["owner_headers"])
    assert res.status_code == 403
    assert res.json()["code"] == "MODULE_DISABLED"
