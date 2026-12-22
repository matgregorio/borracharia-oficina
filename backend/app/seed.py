from datetime import date, time, timedelta
from decimal import Decimal
import os
import re
import uuid

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.config import get_settings
from app.core.auth.security import hash_password
from app.core.clients.models import Client
from app.core.modules.catalog import MODULE_CATALOG
from app.core.modules.models import UnitModule
from app.core.payment_methods.models import PaymentMethod
from app.core.units.models import Unit
from app.core.users.models import User, UserRole
from app.core.vehicles.models import Vehicle, VehicleType
from app.database import SessionLocal
from app.modules.inventory.models import (
    Product,
    ProductCategory,
    StockMovement,
    StockMovementType,
    Supplier,
    TireCondition,
)
from app.modules.work_orders.models import (
    FuelLevel,
    WorkOrder,
    WorkOrderChecklist,
    WorkOrderItem,
    WorkOrderItemType,
    WorkOrderStatus,
)
from app.modules.quotes.models import (
    Quote,
    QuoteItem,
    QuoteStatus,
)
from app.modules.whatsapp.models import (
    WhatsAppMessage,
    WhatsAppMessageType,
)
from app.modules.cash_register.models import (
    CashMovement,
    CashMovementType,
    CashRegister,
    CashRegisterStatus,
)
from app.modules.receivables.models import (
    Receivable,
    ReceivablePayment,
    ReceivableStatus,
)
from app.modules.scheduling.models import (
    Schedule,
    ScheduleStatus,
)


def _ensure_unit(
    db: Session, *, slug: str, name: str, phone: str | None, address: str | None
) -> Unit:
    unit = db.query(Unit).filter(Unit.slug == slug).first()
    if unit is None:
        unit = Unit(slug=slug, name=name, phone=phone, address=address, is_active=True)
        db.add(unit)
        db.flush()
    return unit


def _ensure_payment_method(db: Session, *, code: str, name: str) -> None:
    existing = db.query(PaymentMethod).filter(PaymentMethod.code == code).first()
    if existing is None:
        db.add(PaymentMethod(code=code, name=name, is_active=True))


def _ensure_unit_modules(db: Session, unit: Unit) -> None:
    existing_codes = {
        row.module_code
        for row in db.query(UnitModule).filter(UnitModule.unit_id == unit.id).all()
    }
    for module_def in MODULE_CATALOG:
        if module_def.module_code not in existing_codes:
            db.add(
                UnitModule(
                    unit_id=unit.id,
                    module_code=module_def.module_code,
                    is_enabled=module_def.default_enabled,
                    config_json={},
                )
            )


def _ensure_user(
    db: Session,
    *,
    username: str,
    full_name: str,
    password: str | None = None,
    email: str | None = None,
    role: UserRole,
    unit_id=None,
    promote_super_admin: bool = False,
) -> User:
    normalized_email = email.strip().lower() if email else None
    user = None
    if normalized_email:
        user = (
            db.query(User)
            .filter(func.lower(User.email) == normalized_email)
            .first()
        )
    if user is None:
        user = db.query(User).filter(User.username == username).first()

    if user is None:
        user = User(
            username=username,
            email=normalized_email,
            full_name=full_name,
            password_hash=hash_password(password) if password else None,
            role=role.value,
            unit_id=unit_id,
            is_active=True,
        )
        db.add(user)
        db.flush()
    else:
        changed = False
        if normalized_email and not user.email:
            user.email = normalized_email
            changed = True
        if promote_super_admin and user.role != UserRole.SUPER_ADMIN.value:
            user.role = UserRole.SUPER_ADMIN.value
            user.unit_id = None
            user.is_active = True
            changed = True
        if changed:
            db.flush()
    return user


def _ensure_client(
    db: Session,
    *,
    full_name: str,
    nickname: str | None,
    phone: str,
    cpf_cnpj: str | None,
    notes: str | None,
    credit_limit: Decimal,
    created_by,
) -> Client:
    client = None
    if cpf_cnpj:
        client = db.query(Client).filter(Client.cpf_cnpj == cpf_cnpj).first()
    if client is None:
        client = (
            db.query(Client)
            .filter(Client.full_name == full_name, Client.phone == phone)
            .first()
        )
    if client is None:
        client = Client(
            full_name=full_name,
            nickname=nickname,
            phone=phone,
            cpf_cnpj=cpf_cnpj,
            notes=notes,
            credit_limit=credit_limit,
            created_by=created_by,
            is_active=True,
        )
        db.add(client)
        db.flush()
    return client


def _ensure_vehicle(
    db: Session,
    *,
    client_id,
    license_plate: str,
    vehicle_type: VehicleType,
    brand: str,
    model: str,
    year: int | None,
    color: str | None,
    notes: str | None,
) -> Vehicle:
    existing = (
        db.query(Vehicle).filter(Vehicle.license_plate == license_plate).first()
    )
    if existing is None:
        existing = Vehicle(
            client_id=client_id,
            license_plate=license_plate,
            vehicle_type=vehicle_type.value,
            brand=brand,
            model=model,
            year=year,
            color=color,
            notes=notes,
            is_active=True,
        )
        db.add(existing)
        db.flush()
    return existing


def _ensure_supplier(
    db: Session,
    *,
    unit_id: uuid.UUID,
    name: str,
    phone: str | None,
    cpf_cnpj: str | None,
    notes: str | None,
) -> Supplier:
    supplier = (
        db.query(Supplier)
        .filter(Supplier.unit_id == unit_id, Supplier.name == name)
        .first()
    )
    if supplier is None:
        supplier = Supplier(
            unit_id=unit_id,
            name=name,
            phone=phone,
            cpf_cnpj=cpf_cnpj,
            notes=notes,
            is_active=True,
        )
        db.add(supplier)
        db.flush()
    return supplier


def _ensure_product(
    db: Session,
    *,
    unit_id: uuid.UUID,
    sku: str | None,
    name: str,
    category: ProductCategory,
    is_tire: bool,
    tire_measure: str | None,
    tire_brand: str | None,
    tire_model: str | None,
    tire_condition: TireCondition | None,
    cost_price: Decimal,
    sale_price: Decimal,
    stock_quantity: int,
    min_stock_quantity: int,
    supplier_id: uuid.UUID | None,
    location: str | None,
    unit_measure: str,
    created_by: uuid.UUID,
) -> Product:
    product = (
        db.query(Product)
        .filter(Product.unit_id == unit_id, Product.name == name)
        .first()
    )
    if product is None:
        product = Product(
            unit_id=unit_id,
            sku=sku,
            name=name,
            category=category.value,
            is_tire=is_tire,
            tire_measure=tire_measure,
            tire_brand=tire_brand,
            tire_model=tire_model,
            tire_condition=tire_condition.value if tire_condition else None,
            cost_price=cost_price,
            sale_price=sale_price,
            stock_quantity=stock_quantity,
            min_stock_quantity=min_stock_quantity,
            supplier_id=supplier_id,
            location=location,
            unit_measure=unit_measure,
            is_active=True,
            created_by=created_by,
        )
        db.add(product)
        db.flush()

        if stock_quantity > 0:
            db.add(
                StockMovement(
                    unit_id=unit_id,
                    product_id=product.id,
                    movement_type=StockMovementType.PURCHASE_ENTRY.value,
                    quantity_delta=stock_quantity,
                    previous_quantity=0,
                    new_quantity=stock_quantity,
                    unit_cost=cost_price,
                    supplier_id=supplier_id,
                    reason="Saldo inicial de cadastro (seed)",
                    reference_type="INITIAL_STOCK",
                    created_by=created_by,
                )
            )
    return product


def _ensure_work_order(
    db: Session,
    *,
    unit_id: uuid.UUID,
    number: int,
    client_id: uuid.UUID,
    vehicle_id: uuid.UUID,
    status: WorkOrderStatus,
    description: str,
    internal_notes: str | None,
    created_by: uuid.UUID,
    assigned_to: uuid.UUID | None = None,
    items: list[dict] | None = None,
    checklist: dict | None = None,
    completed_at=None,
) -> WorkOrder:
    wo = (
        db.query(WorkOrder)
        .filter(WorkOrder.unit_id == unit_id, WorkOrder.number == number)
        .first()
    )
    if wo is None:
        wo = WorkOrder(
            unit_id=unit_id,
            number=number,
            client_id=client_id,
            vehicle_id=vehicle_id,
            status=status.value,
            description=description,
            internal_notes=internal_notes,
            created_by=created_by,
            assigned_to=assigned_to,
            completed_at=completed_at,
        )
        db.add(wo)
        db.flush()

        subtotal_services = Decimal("0.00")
        subtotal_products = Decimal("0.00")
        if items:
            for item_data in items:
                price = Decimal(str(item_data["unit_price"]))
                qty = int(item_data["quantity"])
                tot = price * Decimal(qty)
                cost = (
                    Decimal(str(item_data["cost_price"]))
                    if item_data.get("cost_price")
                    else None
                )
                if item_data["item_type"] == WorkOrderItemType.SERVICE.value:
                    subtotal_services += tot
                else:
                    subtotal_products += tot

                db.add(
                    WorkOrderItem(
                        work_order_id=wo.id,
                        item_type=item_data["item_type"],
                        product_id=item_data.get("product_id"),
                        name=item_data["name"],
                        quantity=qty,
                        unit_price=price,
                        cost_price=cost,
                        total_price=tot,
                    )
                )

        wo.subtotal_services = subtotal_services
        wo.subtotal_products = subtotal_products
        wo.total_amount = subtotal_services + subtotal_products

        if checklist:
            db.add(
                WorkOrderChecklist(
                    work_order_id=wo.id,
                    fuel_level=checklist.get("fuel_level"),
                    odometer=checklist.get("odometer"),
                    notes=checklist.get("notes"),
                )
            )
        db.flush()
    return wo


def _ensure_quote(
    db: Session,
    *,
    unit_id: uuid.UUID,
    number: int,
    client_id: uuid.UUID,
    vehicle_id: uuid.UUID,
    status: QuoteStatus,
    description: str,
    created_by: uuid.UUID,
    valid_until=None,
    discount: Decimal = Decimal("0.00"),
    converted_work_order_id: uuid.UUID | None = None,
    items: list[dict] | None = None,
) -> Quote:
    quote = (
        db.query(Quote)
        .filter(Quote.unit_id == unit_id, Quote.number == number)
        .first()
    )
    if quote is None:
        quote = Quote(
            unit_id=unit_id,
            number=number,
            client_id=client_id,
            vehicle_id=vehicle_id,
            status=status.value,
            description=description,
            valid_until=valid_until,
            discount=discount,
            converted_work_order_id=converted_work_order_id,
            created_by=created_by,
        )
        db.add(quote)
        db.flush()

        subtotal_services = Decimal("0.00")
        subtotal_products = Decimal("0.00")
        if items:
            for item_data in items:
                price = Decimal(str(item_data["unit_price"]))
                qty = int(item_data["quantity"])
                tot = price * Decimal(qty)
                if item_data["item_type"] == WorkOrderItemType.SERVICE.value:
                    subtotal_services += tot
                else:
                    subtotal_products += tot

                db.add(
                    QuoteItem(
                        quote_id=quote.id,
                        item_type=item_data["item_type"],
                        product_id=item_data.get("product_id"),
                        name=item_data["name"],
                        quantity=qty,
                        unit_price=price,
                        total_price=tot,
                    )
                )

        quote.subtotal_services = subtotal_services
        quote.subtotal_products = subtotal_products
        tot_all = (subtotal_services + subtotal_products) - discount
        quote.total_amount = tot_all if tot_all >= Decimal("0.00") else Decimal("0.00")
        db.flush()
    return quote


def _ensure_whatsapp_message(
    db: Session,
    *,
    unit_id: uuid.UUID,
    client_id: uuid.UUID,
    phone: str,
    message_type: WhatsAppMessageType,
    reference_type: str,
    reference_id: uuid.UUID,
    content: str,
    created_by: uuid.UUID,
) -> WhatsAppMessage:
    msg = (
        db.query(WhatsAppMessage)
        .filter(
            WhatsAppMessage.unit_id == unit_id,
            WhatsAppMessage.reference_type == reference_type,
            WhatsAppMessage.reference_id == reference_id,
            WhatsAppMessage.message_type == message_type.value,
        )
        .first()
    )
    if msg is None:
        msg = WhatsAppMessage(
            unit_id=unit_id,
            client_id=client_id,
            phone=phone,
            message_type=message_type.value,
            reference_type=reference_type,
            reference_id=reference_id,
            content=content,
            created_by=created_by,
        )
        db.add(msg)
        db.flush()
    return msg


def _ensure_cash_register(
    db: Session,
    *,
    unit_id: uuid.UUID,
    opened_by: uuid.UUID,
    initial_balance: Decimal,
    notes: str | None = None,
) -> CashRegister:
    reg = (
        db.query(CashRegister)
        .filter(
            CashRegister.unit_id == unit_id,
            CashRegister.status == CashRegisterStatus.OPEN.value,
        )
        .first()
    )
    if reg is None:
        reg = CashRegister(
            unit_id=unit_id,
            status=CashRegisterStatus.OPEN.value,
            opened_by=opened_by,
            opening_balance=initial_balance,
            expected_balance=initial_balance,
            total_inflows=Decimal("0.00"),
            total_outflows=Decimal("0.00"),
            notes=notes,
        )
        db.add(reg)
        db.flush()
    return reg


def _ensure_cash_movement(
    db: Session,
    *,
    cash_register_id: uuid.UUID,
    unit_id: uuid.UUID,
    movement_type: str,
    category: str,
    payment_method: str,
    amount: Decimal,
    description: str,
    created_by: uuid.UUID,
) -> CashMovement:
    mov = (
        db.query(CashMovement)
        .filter(
            CashMovement.cash_register_id == cash_register_id,
            CashMovement.description == description,
            CashMovement.amount == amount,
        )
        .first()
    )
    if mov is None:
        mov = CashMovement(
            cash_register_id=cash_register_id,
            unit_id=unit_id,
            movement_type=movement_type,
            category=category,
            payment_method=payment_method,
            amount=amount,
            description=description,
            created_by=created_by,
        )
        db.add(mov)

        # Atualiza totais do caixa
        reg = db.get(CashRegister, cash_register_id)
        if reg:
            if movement_type == CashMovementType.INFLOW.value:
                reg.total_inflows += amount
                reg.expected_balance += amount
            else:
                reg.total_outflows += amount
                reg.expected_balance -= amount
        db.flush()
    return mov


def _ensure_receivable(
    db: Session,
    *,
    unit_id: uuid.UUID,
    client_id: uuid.UUID,
    original_amount: Decimal,
    current_balance: Decimal,
    due_date: date,
    description: str,
    created_by: uuid.UUID,
    status: str = ReceivableStatus.PENDING.value,
    work_order_id: uuid.UUID | None = None,
) -> Receivable:
    rec = (
        db.query(Receivable)
        .filter(
            Receivable.unit_id == unit_id,
            Receivable.client_id == client_id,
            Receivable.description == description,
        )
        .first()
    )
    if rec is None:
        rec = Receivable(
            unit_id=unit_id,
            client_id=client_id,
            work_order_id=work_order_id,
            status=status,
            original_amount=original_amount,
            current_balance=current_balance,
            due_date=due_date,
            description=description,
            created_by=created_by,
        )
        db.add(rec)
        db.flush()
    return rec


def _ensure_receivable_payment(
    db: Session,
    *,
    receivable_id: uuid.UUID,
    amount: Decimal,
    payment_method: str,
    created_by: uuid.UUID,
    cash_movement_id: uuid.UUID | None = None,
    notes: str | None = None,
) -> ReceivablePayment:
    pay = (
        db.query(ReceivablePayment)
        .filter(
            ReceivablePayment.receivable_id == receivable_id,
            ReceivablePayment.amount == amount,
        )
        .first()
    )
    if pay is None:
        pay = ReceivablePayment(
            receivable_id=receivable_id,
            amount=amount,
            payment_method=payment_method,
            cash_movement_id=cash_movement_id,
            notes=notes,
            created_by=created_by,
        )
        db.add(pay)
        db.flush()
    return pay


def _ensure_schedule(
    db: Session,
    *,
    unit_id: uuid.UUID,
    client_id: uuid.UUID,
    vehicle_id: uuid.UUID | None,
    scheduled_date: date,
    scheduled_time: time,
    service_description: str,
    created_by: uuid.UUID,
    status: str = ScheduleStatus.SCHEDULED.value,
    notes: str | None = None,
    estimated_duration_minutes: int = 30,
    work_order_id: uuid.UUID | None = None,
) -> Schedule:
    sched = (
        db.query(Schedule)
        .filter(
            Schedule.unit_id == unit_id,
            Schedule.scheduled_date == scheduled_date,
            Schedule.scheduled_time == scheduled_time,
            Schedule.service_description == service_description,
        )
        .first()
    )
    if sched is None:
        sched = Schedule(
            unit_id=unit_id,
            client_id=client_id,
            vehicle_id=vehicle_id,
            scheduled_date=scheduled_date,
            scheduled_time=scheduled_time,
            service_description=service_description,
            created_by=created_by,
            status=status,
            notes=notes,
            estimated_duration_minutes=estimated_duration_minutes,
            work_order_id=work_order_id,
        )
        db.add(sched)
        db.flush()
    return sched


def seed_data(db: Session) -> None:
    """Garante estrutura essencial (unidades, módulos, formas de pagamento e donos iniciais).
    Dados fictícios de demonstração são populados apenas fora de produção.
    """
    settings = get_settings()
    is_production = settings.app_env.strip().lower() == "production"
    seed_demo_env = os.getenv("SEED_DEMO_DATA", "").strip().lower()
    should_seed_demo = (not is_production) and (seed_demo_env not in {"0", "false", "no"})
    default_password = settings.seed_default_password

    borracharia = _ensure_unit(
        db,
        slug="borracharia",
        name="Borracharia",
        phone=None if is_production else "(11) 99999-0001",
        address=None if is_production else "Av. Principal, 100 - Box 1",
    )
    mecanica = _ensure_unit(
        db,
        slug="mecanica_motos",
        name="Mecânica de Motos",
        phone=None if is_production else "(11) 99999-0002",
        address=None if is_production else "Av. Principal, 100 - Box 2",
    )

    _ensure_payment_method(db, code="pix", name="Pix")
    _ensure_payment_method(db, code="fiado", name="Fiado")

    _ensure_unit_modules(db, borracharia)
    _ensure_unit_modules(db, mecanica)

    super_admin_emails = set(settings.initial_super_admin_emails_list)
    for super_admin_email in settings.initial_super_admin_emails_list:
        if super_admin_email == "mateusgregorio178@gmail.com":
            sa_username = "mateusgregorio178"
            sa_full_name = "Mateus Gregório"
        else:
            local = re.sub(
                r"[^a-z0-9_.-]+", "", super_admin_email.split("@", 1)[0].lower()
            ).strip(".-")
            sa_username = (local if len(local) >= 3 else f"super_{local or 'admin'}")[:50]
            sa_full_name = sa_username.replace(".", " ").replace("_", " ").title()
        _ensure_user(
            db,
            username=sa_username,
            email=super_admin_email,
            full_name=sa_full_name,
            password=None,
            role=UserRole.SUPER_ADMIN,
            unit_id=None,
            promote_super_admin=True,
        )

    for owner_email in settings.initial_owner_emails_list:
        if owner_email in super_admin_emails:
            continue
        if owner_email == "mateusgregorio178@gmail.com":
            owner_username = "mateusgregorio178"
            owner_full_name = "Mateus Gregório"
        else:
            local = re.sub(r"[^a-z0-9_.-]+", "", owner_email.split("@", 1)[0].lower()).strip(".-")
            owner_username = (local if len(local) >= 3 else f"owner_{local or 'admin'}")[:50]
            owner_full_name = owner_username.replace(".", " ").replace("_", " ").title()
        _ensure_user(
            db,
            username=owner_username,
            email=owner_email,
            full_name=owner_full_name,
            password=None,
            role=UserRole.OWNER,
            unit_id=None,
        )

    if not should_seed_demo:
        db.commit()
        return

    dono1 = _ensure_user(
        db,
        username="dono1",
        email="dono1@oficina.local",
        full_name="Carlos Dono (Fictício)",
        password=default_password,
        role=UserRole.OWNER,
        unit_id=None,
    )
    _ensure_user(
        db,
        username="dono2",
        email="dono2@oficina.local",
        full_name="Marcos Dono (Fictício)",
        password=default_password,
        role=UserRole.OWNER,
        unit_id=None,
    )
    _ensure_user(
        db,
        username="func_borracharia",
        email="borracharia@oficina.local",
        full_name="João Borracheiro (Fictício)",
        password=default_password,
        role=UserRole.EMPLOYEE,
        unit_id=borracharia.id,
    )
    _ensure_user(
        db,
        username="func_motos",
        email="motos@oficina.local",
        full_name="Pedro Mecânico (Fictício)",
        password=default_password,
        role=UserRole.EMPLOYEE,
        unit_id=mecanica.id,
    )

    c1 = _ensure_client(
        db,
        full_name="José Almeida (Fictício)",
        nickname="Zé do Caminhão",
        phone="(11) 98888-1001",
        cpf_cnpj="11122233344",
        notes="Cliente frequente de borracharia pesada.",
        credit_limit=Decimal("800.00"),
        created_by=dono1.id,
    )
    c2 = _ensure_client(
        db,
        full_name="Ana Paula Ferreira (Fictício)",
        nickname="Ana Motoboy",
        phone="(11) 98888-1002",
        cpf_cnpj="22233344455",
        notes="Atendida nas duas unidades.",
        credit_limit=Decimal("300.00"),
        created_by=dono1.id,
    )
    c3 = _ensure_client(
        db,
        full_name="Fazenda Boa Vista Agro (Fictício)",
        nickname="Boa Vista",
        phone="(11) 98888-1003",
        cpf_cnpj="12345678000199",
        notes="Manutenção de pneus agrícolas.",
        credit_limit=Decimal("2500.00"),
        created_by=dono1.id,
    )

    v1 = _ensure_vehicle(
        db,
        client_id=c1.id,
        license_plate="ABC1D23",
        vehicle_type=VehicleType.TRUCK_BUS,
        brand="Volvo",
        model="FH 540",
        year=2021,
        color="Branco",
        notes="Pneu 295/80 R22.5",
    )
    v2 = _ensure_vehicle(
        db,
        client_id=c2.id,
        license_plate="MOT2E45",
        vehicle_type=VehicleType.MOTORCYCLE,
        brand="Honda",
        model="CG 160 Titan",
        year=2023,
        color="Vermelha",
        notes="Revisão a cada 3.000 km",
    )
    v3 = _ensure_vehicle(
        db,
        client_id=c2.id,
        license_plate="CAR3F67",
        vehicle_type=VehicleType.CAR,
        brand="Fiat",
        model="Uno",
        year=2019,
        color="Prata",
        notes="Pneu 175/70 R14",
    )
    v4 = _ensure_vehicle(
        db,
        client_id=c3.id,
        license_plate="TRT4G89",
        vehicle_type=VehicleType.TRACTOR_AGRI,
        brand="Massey Ferguson",
        model="MF 4275",
        year=2020,
        color="Vermelho",
        notes="Pneu traseiro 18.4-30",
    )

    # --- Fase 2: Fornecedores e Produtos / Pneus de Estoque ---

    # Unidade: Borracharia
    supp_borr = _ensure_supplier(
        db,
        unit_id=borracharia.id,
        name="Distribuidora Paulista de Pneus Ltda",
        phone="(11) 98765-4321",
        cpf_cnpj="11222333000188",
        notes="Entrega às terças e quintas",
    )

    _ensure_product(
        db,
        unit_id=borracharia.id,
        sku="PNEU-1757014-P1",
        name="Pneu Pirelli 175/70 R14 Cinturato P1",
        category=ProductCategory.TIRE,
        is_tire=True,
        tire_measure="175/70 R14",
        tire_brand="Pirelli",
        tire_model="Cinturato P1",
        tire_condition=TireCondition.NEW,
        cost_price=Decimal("220.00"),
        sale_price=Decimal("330.00"),
        stock_quantity=8,
        min_stock_quantity=4,
        supplier_id=supp_borr.id,
        location="Pátio A1",
        unit_measure="UN",
        created_by=dono1.id,
    )

    _ensure_product(
        db,
        unit_id=borracharia.id,
        sku="PNEU-1757014-USD",
        name="Pneu Usado Passeio 175/70 R14 Meia Vida",
        category=ProductCategory.TIRE,
        is_tire=True,
        tire_measure="175/70 R14",
        tire_brand="Pirelli",
        tire_model=None,
        tire_condition=TireCondition.USED,
        cost_price=Decimal("60.00"),
        sale_price=Decimal("130.00"),
        stock_quantity=3,
        min_stock_quantity=2,
        supplier_id=supp_borr.id,
        location="Pátio Usados",
        unit_measure="UN",
        created_by=dono1.id,
    )

    _ensure_product(
        db,
        unit_id=borracharia.id,
        sku="PNEU-2958022-MCH",
        name="Pneu de Caminhão 295/80 R22.5 Michelin X Multi",
        category=ProductCategory.TIRE,
        is_tire=True,
        tire_measure="295/80 R22.5",
        tire_brand="Michelin",
        tire_model="X Multi",
        tire_condition=TireCondition.NEW,
        cost_price=Decimal("1850.00"),
        sale_price=Decimal("2450.00"),
        stock_quantity=4,
        min_stock_quantity=2,
        supplier_id=supp_borr.id,
        location="Pátio Pesado",
        unit_measure="UN",
        created_by=dono1.id,
    )

    # Item com estoque baixo na Borracharia (2 unidades <= estoque mínimo de 10)
    _ensure_product(
        db,
        unit_id=borracharia.id,
        sku="BICO-TR414",
        name="Bico de Válvula TR-414 sem câmara",
        category=ProductCategory.ACCESSORY,
        is_tire=False,
        tire_measure=None,
        tire_brand=None,
        tire_model=None,
        tire_condition=None,
        cost_price=Decimal("1.50"),
        sale_price=Decimal("7.00"),
        stock_quantity=2,
        min_stock_quantity=10,
        supplier_id=supp_borr.id,
        location="Gaveta Bicos",
        unit_measure="UN",
        created_by=dono1.id,
    )

    _ensure_product(
        db,
        unit_id=borracharia.id,
        sku="REM-R02-VIP",
        name="Remendo a Frio R-02 Vipal",
        category=ProductCategory.PART,
        is_tire=False,
        tire_measure=None,
        tire_brand=None,
        tire_model=None,
        tire_condition=None,
        cost_price=Decimal("3.00"),
        sale_price=Decimal("12.00"),
        stock_quantity=50,
        min_stock_quantity=15,
        supplier_id=supp_borr.id,
        location="Bancada Vulc",
        unit_measure="UN",
        created_by=dono1.id,
    )

    # Unidade: Mecânica de Motos
    supp_motos = _ensure_supplier(
        db,
        unit_id=mecanica.id,
        name="Moto Peças Brasil Atacadista",
        phone="(11) 97654-3210",
        cpf_cnpj="99888777000166",
        notes="Faturamento 28 dias",
    )

    _ensure_product(
        db,
        unit_id=mecanica.id,
        sku="PNEU-MOTO-909018-LEV",
        name="Pneu Traseiro Moto 90/90-18 Levorin Matrix",
        category=ProductCategory.TIRE,
        is_tire=True,
        tire_measure="90/90-18",
        tire_brand="Levorin",
        tire_model="Matrix",
        tire_condition=TireCondition.NEW,
        cost_price=Decimal("120.00"),
        sale_price=Decimal("195.00"),
        stock_quantity=6,
        min_stock_quantity=3,
        supplier_id=supp_motos.id,
        location="Prateleira Pneus Moto",
        unit_measure="UN",
        created_by=dono1.id,
    )

    # Item com estoque baixo na Mecânica (1 unidade <= estoque mínimo de 2)
    _ensure_product(
        db,
        unit_id=mecanica.id,
        sku="PNEU-MOTO-8010018-USD",
        name="Pneu Usado Dianteiro Moto 80/100-18",
        category=ProductCategory.TIRE,
        is_tire=True,
        tire_measure="80/100-18",
        tire_brand="Levorin",
        tire_model=None,
        tire_condition=TireCondition.USED,
        cost_price=Decimal("35.00"),
        sale_price=Decimal("75.00"),
        stock_quantity=1,
        min_stock_quantity=2,
        supplier_id=supp_motos.id,
        location="Prateleira Usados Moto",
        unit_measure="UN",
        created_by=dono1.id,
    )

    _ensure_product(
        db,
        unit_id=mecanica.id,
        sku="OLEO-MOBIL-20W50",
        name="Óleo Motor Mobil Super Moto 20W50 1L",
        category=ProductCategory.FLUID,
        is_tire=False,
        tire_measure=None,
        tire_brand=None,
        tire_model=None,
        tire_condition=None,
        cost_price=Decimal("22.00"),
        sale_price=Decimal("38.00"),
        stock_quantity=24,
        min_stock_quantity=6,
        supplier_id=supp_motos.id,
        location="Prateleira Óleos",
        unit_measure="LT",
        created_by=dono1.id,
    )

    _ensure_product(
        db,
        unit_id=mecanica.id,
        sku="REL-CG160-VAZ",
        name="Kit Relação Transmissão CG 160 Vaz",
        category=ProductCategory.PART,
        is_tire=False,
        tire_measure=None,
        tire_brand=None,
        tire_model=None,
        tire_condition=None,
        cost_price=Decimal("85.00"),
        sale_price=Decimal("150.00"),
        stock_quantity=5,
        min_stock_quantity=2,
        supplier_id=supp_motos.id,
        location="Caixa Relações",
        unit_measure="JG",
        created_by=dono1.id,
    )

    # Item com estoque zerado na Mecânica de Motos (0 unidades <= min 4)
    _ensure_product(
        db,
        unit_id=mecanica.id,
        sku="PAST-CG160-COB",
        name="Pastilha de Freio Dianteira Cobreq CG 160",
        category=ProductCategory.PART,
        is_tire=False,
        tire_measure=None,
        tire_brand=None,
        tire_model=None,
        tire_condition=None,
        cost_price=Decimal("18.00"),
        sale_price=Decimal("40.00"),
        stock_quantity=0,
        min_stock_quantity=4,
        supplier_id=supp_motos.id,
        location="Caixa Freios",
        unit_measure="PAR",
        created_by=dono1.id,
    )

    # --- Fase 3: Ordens de Serviço, Orçamentos e WhatsApp ---
    from datetime import date, datetime, timedelta, timezone

    p_pneu = db.query(Product).filter(Product.unit_id == borracharia.id, Product.sku == "PNEU-1757014-PIR").first()
    p_remendo = db.query(Product).filter(Product.unit_id == borracharia.id, Product.sku == "REM-VIPAL-R01").first()
    p_oleo = db.query(Product).filter(Product.unit_id == mecanica.id, Product.sku == "OLEO-MOBIL-10W30").first()
    p_relacao = db.query(Product).filter(Product.unit_id == mecanica.id, Product.sku == "REL-CG160-DID").first()

    now_utc = datetime.now(timezone.utc)

    # OS #1 Borracharia (CONCLUÍDA)
    wo_b1 = _ensure_work_order(
        db,
        unit_id=borracharia.id,
        number=1,
        client_id=c2.id,
        vehicle_id=v3.id,
        status=WorkOrderStatus.COMPLETED,
        description="Troca de 2 pneus dianteiros e alinhamento",
        internal_notes="Serviço executado com sucesso e veículo liberado.",
        created_by=dono1.id,
        completed_at=now_utc,
        checklist={
            "fuel_level": FuelLevel.HALF.value,
            "odometer": 85400,
            "notes": "Pequeno arranhão parachoque dianteiro esquerdo.",
        },
        items=[
            {
                "item_type": WorkOrderItemType.SERVICE.value,
                "name": "Alinhamento e Balanceamento",
                "quantity": 1,
                "unit_price": "80.00",
            },
            {
                "item_type": WorkOrderItemType.PRODUCT.value,
                "product_id": p_pneu.id if p_pneu else None,
                "name": "Pneu Pirelli Cinturato P1 175/70 R14",
                "quantity": 2,
                "unit_price": "330.00",
                "cost_price": "220.00",
            },
        ],
    )

    # OS #2 Borracharia (EM ANDAMENTO)
    _ensure_work_order(
        db,
        unit_id=borracharia.id,
        number=2,
        client_id=c1.id,
        vehicle_id=v1.id,
        status=WorkOrderStatus.IN_PROGRESS,
        description="Conserto de furo pneu traseiro direito e calibragem geral",
        internal_notes="Aguardando liberação do borracheiro.",
        created_by=dono1.id,
        checklist={
            "fuel_level": FuelLevel.FULL.value,
            "odometer": 215000,
            "notes": None,
        },
        items=[
            {
                "item_type": WorkOrderItemType.SERVICE.value,
                "name": "Remendo a Quente Pneu Pesado",
                "quantity": 1,
                "unit_price": "65.00",
            },
            {
                "item_type": WorkOrderItemType.PRODUCT.value,
                "product_id": p_remendo.id if p_remendo else None,
                "name": "Remendo a Frio Redondo Vipal R-01",
                "quantity": 1,
                "unit_price": "8.00",
            },
        ],
    )

    # OS #3 Borracharia (ABERTA NA FILA)
    _ensure_work_order(
        db,
        unit_id=borracharia.id,
        number=3,
        client_id=c3.id,
        vehicle_id=v4.id,
        status=WorkOrderStatus.OPEN,
        description="Avaliação de corte lateral em pneu agrícola traseiro",
        internal_notes=None,
        created_by=dono1.id,
        checklist={
            "fuel_level": FuelLevel.ONE_QUARTER.value,
            "odometer": 4200,
            "notes": "Pneu com barro na lateral.",
        },
    )

    # Orçamento #1 Borracharia (ABERTO)
    quote_b1 = _ensure_quote(
        db,
        unit_id=borracharia.id,
        number=1,
        client_id=c2.id,
        vehicle_id=v3.id,
        status=QuoteStatus.OPEN,
        description="Troca preventiva dos 2 pneus traseiros 175/70 R14",
        created_by=dono1.id,
        valid_until=date.today() + timedelta(days=7),
        items=[
            {
                "item_type": WorkOrderItemType.PRODUCT.value,
                "product_id": p_pneu.id if p_pneu else None,
                "name": "Pneu Pirelli Cinturato P1 175/70 R14",
                "quantity": 2,
                "unit_price": "330.00",
            },
            {
                "item_type": WorkOrderItemType.SERVICE.value,
                "name": "Montagem e Balanceamento",
                "quantity": 2,
                "unit_price": "25.00",
            },
        ],
    )

    # Orçamento #2 Borracharia (CONVERTIDO EM OS)
    _ensure_quote(
        db,
        unit_id=borracharia.id,
        number=2,
        client_id=c2.id,
        vehicle_id=v3.id,
        status=QuoteStatus.CONVERTED,
        description="Orçamento inicial convertido na OS #0001",
        created_by=dono1.id,
        converted_work_order_id=wo_b1.id,
        items=[
            {
                "item_type": WorkOrderItemType.SERVICE.value,
                "name": "Alinhamento e Balanceamento",
                "quantity": 1,
                "unit_price": "80.00",
            },
            {
                "item_type": WorkOrderItemType.PRODUCT.value,
                "product_id": p_pneu.id if p_pneu else None,
                "name": "Pneu Pirelli Cinturato P1 175/70 R14",
                "quantity": 2,
                "unit_price": "330.00",
            },
        ],
    )

    # OS #1 Mecânica de Motos (ABERTA)
    _ensure_work_order(
        db,
        unit_id=mecanica.id,
        number=1,
        client_id=c2.id,
        vehicle_id=v2.id,
        status=WorkOrderStatus.OPEN,
        description="Revisão dos 18.000 km, troca de óleo e kit relação",
        internal_notes="Cliente aguarda orçamento de pastilhas.",
        created_by=dono1.id,
        checklist={
            "fuel_level": FuelLevel.HALF.value,
            "odometer": 18250,
            "notes": "Baú traseiro instalado.",
        },
        items=[
            {
                "item_type": WorkOrderItemType.PRODUCT.value,
                "product_id": p_oleo.id if p_oleo else None,
                "name": "Óleo de Motor Mobil Super Moto 10W-30 4T",
                "quantity": 1,
                "unit_price": "38.00",
            },
            {
                "item_type": WorkOrderItemType.PRODUCT.value,
                "product_id": p_relacao.id if p_relacao else None,
                "name": "Kit Relação Transmissão DID CG 160",
                "quantity": 1,
                "unit_price": "150.00",
            },
            {
                "item_type": WorkOrderItemType.SERVICE.value,
                "name": "Mão de Obra Troca de Relação e Óleo",
                "quantity": 1,
                "unit_price": "60.00",
            },
        ],
    )

    # WhatsApp Messages de Exemplo
    _ensure_whatsapp_message(
        db,
        unit_id=borracharia.id,
        client_id=c2.id,
        phone="5511988881002",
        message_type=WhatsAppMessageType.WORK_ORDER_READY,
        reference_type="WORK_ORDER",
        reference_id=wo_b1.id,
        content="Olá, Ana Paula Ferreira! Aqui é da Borracharia.\nSeu veículo Fiat Uno (CAR3F67) já está pronto! 🚗✨\n\n🛠️ *Ordem de Serviço #0001 Concluída*\n💰 *Valor Total: R$ 740.00*\n\nPode vir retirar quando quiser. Ficamos à disposição!",
        created_by=dono1.id,
    )

    _ensure_whatsapp_message(
        db,
        unit_id=borracharia.id,
        client_id=c2.id,
        phone="5511988881002",
        message_type=WhatsAppMessageType.QUOTE_SEND,
        reference_type="QUOTE",
        reference_id=quote_b1.id,
        content="Olá, Ana Paula Ferreira! Aqui é da Borracharia.\nPreparamos o orçamento para o seu veículo Fiat Uno (CAR3F67):\n\n📋 *Orçamento #0001*\n• Pneu Pirelli Cinturato P1 175/70 R14 (2x) — R$ 660.00\n• Montagem e Balanceamento (2x) — R$ 50.00\n\n💰 *Valor Total: R$ 710.00*\n\nPodemos aprovar para iniciar o serviço? Basta nos responder por aqui!",
        created_by=dono1.id,
    )

    # -------------------------------------------------------------------------
    # Fase 4: Caixa Diário e Fiado / Contas a Receber
    # -------------------------------------------------------------------------
    # 1. Caixa aberto na Borracharia
    reg_borr = _ensure_cash_register(
        db,
        unit_id=borracharia.id,
        opened_by=dono1.id,
        initial_balance=Decimal("150.00"),
        notes="Caixa diário aberto da Borracharia",
    )
    _ensure_cash_movement(
        db,
        cash_register_id=reg_borr.id,
        unit_id=borracharia.id,
        movement_type=CashMovementType.INFLOW.value,
        category="SERVICE_PAYMENT",
        payment_method="CASH",
        amount=Decimal("70.00"),
        description="Conserto de pneu de caminhão à vista",
        created_by=dono1.id,
    )
    _ensure_cash_movement(
        db,
        cash_register_id=reg_borr.id,
        unit_id=borracharia.id,
        movement_type=CashMovementType.OUTFLOW.value,
        category="EXPENSE",
        payment_method="CASH",
        amount=Decimal("25.00"),
        description="Lanche e café para a oficina",
        created_by=dono1.id,
    )

    # 2. Caixa aberto na Mecânica de Motos
    _ensure_cash_register(
        db,
        unit_id=mecanica.id,
        opened_by=dono1.id,
        initial_balance=Decimal("200.00"),
        notes="Caixa diário aberto da Mecânica de Motos",
    )

    # 3. Títulos de Fiado / Contas a Receber
    rec_b1 = _ensure_receivable(
        db,
        unit_id=borracharia.id,
        client_id=c1.id,
        original_amount=Decimal("350.00"),
        current_balance=Decimal("200.00"),
        due_date=date.today() + timedelta(days=15),
        description="Vulcanização e pneu aro 16 a prazo",
        created_by=dono1.id,
        status=ReceivableStatus.PARTIALLY_PAID.value,
    )
    _ensure_receivable_payment(
        db,
        receivable_id=rec_b1.id,
        amount=Decimal("150.00"),
        payment_method="PIX",
        created_by=dono1.id,
        notes="Amortização inicial via Pix",
    )

    # Título atrasado (5 dias atrás) para validação de inadimplência e relatório DRE/Cobrança
    _ensure_receivable(
        db,
        unit_id=borracharia.id,
        client_id=c2.id,
        original_amount=Decimal("120.00"),
        current_balance=Decimal("120.00"),
        due_date=date.today() - timedelta(days=5),
        description="Troca de câmara de ar e remendo a prazo",
        created_by=dono1.id,
        status=ReceivableStatus.PENDING.value,
    )

    # 4. Agendamentos de Serviços (Fase 5 - scheduling)
    _ensure_schedule(
        db,
        unit_id=borracharia.id,
        client_id=c1.id,
        vehicle_id=v1.id,
        scheduled_date=date.today(),
        scheduled_time=time(9, 0),
        estimated_duration_minutes=60,
        service_description="Troca de 2 pneus dianteiros + balanceamento",
        notes="Cliente confirmou presença via WhatsApp",
        status=ScheduleStatus.CONFIRMED.value,
        created_by=dono1.id,
    )

    _ensure_schedule(
        db,
        unit_id=borracharia.id,
        client_id=c2.id,
        vehicle_id=v2.id,
        scheduled_date=date.today() + timedelta(days=1),
        scheduled_time=time(14, 0),
        estimated_duration_minutes=30,
        service_description="Vulcanização a quente em pneu de caminhonete",
        notes="Trazer estepe para revisão",
        status=ScheduleStatus.SCHEDULED.value,
        created_by=dono1.id,
    )

    _ensure_schedule(
        db,
        unit_id=mecanica.id,
        client_id=c3.id,
        vehicle_id=v3.id,
        scheduled_date=date.today(),
        scheduled_time=time(10, 30),
        estimated_duration_minutes=45,
        service_description="Troca de relação e pastilha de freio",
        notes="Moto CG 160 Titan",
        status=ScheduleStatus.SCHEDULED.value,
        created_by=dono1.id,
    )

    db.commit()


def main() -> None:
    db = SessionLocal()
    try:
        seed_data(db)
    finally:
        db.close()


if __name__ == "__main__":
    main()
