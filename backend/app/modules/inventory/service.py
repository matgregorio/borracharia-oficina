from datetime import datetime, timezone
from decimal import Decimal
import uuid
from fastapi import status
from sqlalchemy import Text, cast, func, or_
from sqlalchemy.orm import Session

from app.core.audit.service import log_audit
from app.core.contracts.inventory import (
    InventoryItemSnapshot,
    InventoryServiceContract,
)
from app.core.exceptions import AppException
from app.core.modules.models import UnitModule
from app.core.users.models import User
from app.core.utils import escape_like
from app.modules.inventory.models import (
    Product,
    ProductCategory,
    ProductPriceHistory,
    StockMovement,
    StockMovementType,
    Supplier,
    TireCondition,
)
from app.modules.inventory.schemas import (
    InventoryAlertsResponse,
    PaginatedProductsResponse,
    PaginatedStockMovementsResponse,
    ProductCreateRequest,
    ProductEmployeeResponse,
    ProductOwnerResponse,
    ProductPriceHistoryResponse,
    ProductUpdateRequest,
    PurchaseEntryRequest,
    StockAdjustmentRequest,
    StockMovementEmployeeResponse,
    StockMovementOwnerResponse,
    SupplierCreateRequest,
    SupplierResponse,
    SupplierUpdateRequest,
    calculate_margins,
    format_decimal,
)


def serialize_product(
    product: Product, is_owner: bool, supplier_name: str | None = None
) -> ProductOwnerResponse | ProductEmployeeResponse:
    is_low_stock = product.stock_quantity <= product.min_stock_quantity
    s_name = supplier_name if supplier_name is not None else (product.supplier.name if product.supplier else None)

    base_dict = {
        "id": product.id,
        "unit_id": product.unit_id,
        "sku": product.sku,
        "name": product.name,
        "category": ProductCategory(product.category),
        "is_tire": product.is_tire,
        "tire_measure": product.tire_measure,
        "tire_brand": product.tire_brand,
        "tire_model": product.tire_model,
        "tire_condition": TireCondition(product.tire_condition) if product.tire_condition else None,
        "sale_price": format_decimal(product.sale_price) or "0.00",
        "stock_quantity": product.stock_quantity,
        "min_stock_quantity": product.min_stock_quantity,
        "is_low_stock": is_low_stock,
        "supplier_id": product.supplier_id,
        "supplier_name": s_name,
        "location": product.location,
        "unit_measure": product.unit_measure,
        "ncm": product.ncm,
        "cfop": product.cfop,
        "cest": product.cest,
        "photo_url": product.photo_url,
        "compatible_motorcycles": product.compatible_motorcycles or [],
        "is_active": product.is_active,
        "created_at": product.created_at,
    }

    if is_owner:
        margin_amount, margin_percent = calculate_margins(product.cost_price, product.sale_price)
        return ProductOwnerResponse(
            **base_dict,
            cost_price=format_decimal(product.cost_price) or "0.00",
            margin_amount=margin_amount,
            margin_percent=margin_percent,
        )
    return ProductEmployeeResponse(**base_dict)


def serialize_movement(
    movement: StockMovement,
    is_owner: bool,
    product_name: str | None = None,
    supplier_name: str | None = None,
    created_by_name: str | None = None,
) -> StockMovementOwnerResponse | StockMovementEmployeeResponse:
    p_name = product_name or (movement.product.name if movement.product else "")
    s_name = supplier_name or (movement.supplier.name if movement.supplier else None)
    c_name = created_by_name or ""

    base_dict = {
        "id": movement.id,
        "unit_id": movement.unit_id,
        "product_id": movement.product_id,
        "product_name": p_name,
        "movement_type": StockMovementType(movement.movement_type),
        "quantity_delta": movement.quantity_delta,
        "previous_quantity": movement.previous_quantity,
        "new_quantity": movement.new_quantity,
        "supplier_id": movement.supplier_id,
        "supplier_name": s_name,
        "invoice_number": movement.invoice_number,
        "reason": movement.reason,
        "reference_type": movement.reference_type,
        "reference_id": movement.reference_id,
        "created_by_name": c_name,
        "created_at": movement.created_at,
    }

    if is_owner:
        return StockMovementOwnerResponse(
            **base_dict,
            unit_cost=format_decimal(movement.unit_cost) if movement.unit_cost is not None else None,
        )
    return StockMovementEmployeeResponse(**base_dict)


# --- Suppliers Service ---

def list_suppliers(
    db: Session,
    unit_id: uuid.UUID,
    q: str | None = None,
    include_inactive: bool = False,
) -> list[SupplierResponse]:
    query = db.query(Supplier).filter(Supplier.unit_id == unit_id)
    if not include_inactive:
        query = query.filter(Supplier.is_active.is_(True))
    if q and q.strip():
        term = q.strip()
        like_term = f"%{escape_like(term)}%"
        query = query.filter(
            or_(
                Supplier.name.ilike(like_term, escape="\\"),
                Supplier.phone.ilike(like_term, escape="\\"),
                Supplier.cpf_cnpj.ilike(like_term, escape="\\"),
            )
        )
    items = query.order_by(Supplier.name.asc()).all()
    return [SupplierResponse.model_validate(item) for item in items]


def create_supplier(
    db: Session,
    unit_id: uuid.UUID,
    payload: SupplierCreateRequest,
    actor: User,
    ip_address: str | None,
) -> SupplierResponse:
    supplier = Supplier(
        unit_id=unit_id,
        name=payload.name,
        phone=payload.phone.strip() if payload.phone else None,
        cpf_cnpj=payload.cpf_cnpj,
        notes=payload.notes,
        is_active=True,
    )
    db.add(supplier)
    db.flush()

    log_audit(
        db,
        user_id=actor.id,
        unit_id=unit_id,
        action="SUPPLIER_CREATED",
        entity_type="supplier",
        entity_id=supplier.id,
        ip_address=ip_address,
        details={"name": supplier.name},
    )
    db.commit()
    db.refresh(supplier)
    return SupplierResponse.model_validate(supplier)


def update_supplier(
    db: Session,
    unit_id: uuid.UUID,
    supplier_id: uuid.UUID,
    payload: SupplierUpdateRequest,
    actor: User,
    ip_address: str | None,
) -> SupplierResponse:
    supplier = (
        db.query(Supplier)
        .filter(Supplier.id == supplier_id, Supplier.unit_id == unit_id)
        .first()
    )
    if supplier is None:
        raise AppException(
            status_code=status.HTTP_404_NOT_FOUND,
            code="SUPPLIER_NOT_FOUND",
            message="Fornecedor não encontrado nesta unidade.",
        )

    data = payload.model_dump(exclude_unset=True)
    if "name" in data and data["name"] is not None:
        supplier.name = data["name"]
    if "phone" in data:
        supplier.phone = data["phone"].strip() if data["phone"] else None
    if "cpf_cnpj" in data:
        supplier.cpf_cnpj = data["cpf_cnpj"]
    if "notes" in data:
        supplier.notes = data["notes"]
    if "is_active" in data and data["is_active"] is not None:
        supplier.is_active = data["is_active"]

    log_audit(
        db,
        user_id=actor.id,
        unit_id=unit_id,
        action="SUPPLIER_UPDATED",
        entity_type="supplier",
        entity_id=supplier.id,
        ip_address=ip_address,
        details={"updated_fields": sorted(data.keys())},
    )
    db.commit()
    db.refresh(supplier)
    return SupplierResponse.model_validate(supplier)


# --- Products Service ---

def list_products(
    db: Session,
    unit_id: uuid.UUID,
    is_owner: bool,
    q: str | None = None,
    category: ProductCategory | None = None,
    tire_condition: TireCondition | None = None,
    low_stock_only: bool = False,
    include_inactive: bool = False,
    page: int = 1,
    page_size: int = 20,
) -> PaginatedProductsResponse:
    query = (
        db.query(Product, Supplier.name)
        .outerjoin(Supplier, Product.supplier_id == Supplier.id)
        .filter(Product.unit_id == unit_id)
    )

    if not include_inactive:
        query = query.filter(Product.is_active.is_(True))

    if category is not None:
        query = query.filter(Product.category == category.value)

    if tire_condition is not None:
        query = query.filter(Product.tire_condition == tire_condition.value)

    if low_stock_only:
        query = query.filter(Product.stock_quantity <= Product.min_stock_quantity)

    if q and q.strip():
        term = q.strip()
        like_term = f"%{escape_like(term)}%"
        query = query.filter(
            or_(
                Product.name.ilike(like_term, escape="\\"),
                Product.sku.ilike(like_term, escape="\\"),
                Product.tire_measure.ilike(like_term, escape="\\"),
                Product.tire_brand.ilike(like_term, escape="\\"),
                cast(Product.compatible_motorcycles, Text).ilike(like_term, escape="\\"),
            )
        )

    total = query.count()
    rows = (
        query.order_by(Product.name.asc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )

    items = [
        serialize_product(product, is_owner=is_owner, supplier_name=supp_name)
        for product, supp_name in rows
    ]
    return PaginatedProductsResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
    )


def get_product(
    db: Session,
    unit_id: uuid.UUID,
    product_id: uuid.UUID,
    is_owner: bool,
) -> ProductOwnerResponse | ProductEmployeeResponse:
    row = (
        db.query(Product, Supplier.name)
        .outerjoin(Supplier, Product.supplier_id == Supplier.id)
        .filter(Product.id == product_id, Product.unit_id == unit_id)
        .first()
    )
    if row is None:
        raise AppException(
            status_code=status.HTTP_404_NOT_FOUND,
            code="PRODUCT_NOT_FOUND",
            message="Produto não encontrado nesta unidade.",
        )
    product, supplier_name = row
    return serialize_product(product, is_owner=is_owner, supplier_name=supplier_name)


def list_price_history(
    db: Session,
    unit_id: uuid.UUID,
    product_id: uuid.UUID,
) -> list[ProductPriceHistoryResponse]:
    product = (
        db.query(Product)
        .filter(Product.id == product_id, Product.unit_id == unit_id)
        .first()
    )
    if product is None:
        raise AppException(
            status_code=status.HTTP_404_NOT_FOUND,
            code="PRODUCT_NOT_FOUND",
            message="Produto não encontrado nesta unidade.",
        )

    rows = (
        db.query(ProductPriceHistory)
        .filter(
            ProductPriceHistory.unit_id == unit_id,
            ProductPriceHistory.product_id == product_id,
        )
        .order_by(ProductPriceHistory.created_at.desc())
        .limit(50)
        .all()
    )

    return [
        ProductPriceHistoryResponse(
            id=row.id,
            unit_id=row.unit_id,
            product_id=row.product_id,
            previous_cost_price=format_decimal(row.previous_cost_price),
            new_cost_price=format_decimal(row.new_cost_price) or "0.00",
            previous_sale_price=format_decimal(row.previous_sale_price),
            new_sale_price=format_decimal(row.new_sale_price) or "0.00",
            reason=row.reason,
            created_by=row.created_by,
            created_at=row.created_at,
        )
        for row in rows
    ]


def create_product(
    db: Session,
    unit_id: uuid.UUID,
    payload: ProductCreateRequest,
    actor: User,
    ip_address: str | None,
) -> ProductOwnerResponse:
    if payload.sku:
        existing_sku = (
            db.query(Product)
            .filter(Product.unit_id == unit_id, Product.sku == payload.sku)
            .first()
        )
        if existing_sku is not None:
            raise AppException(
                status_code=status.HTTP_409_CONFLICT,
                code="SKU_ALREADY_EXISTS",
                message="SKU já cadastrado nesta unidade.",
            )

    supplier_name = None
    if payload.supplier_id:
        supplier = (
            db.query(Supplier)
            .filter(Supplier.id == payload.supplier_id, Supplier.unit_id == unit_id)
            .first()
        )
        if supplier is None:
            raise AppException(
                status_code=status.HTTP_400_BAD_REQUEST,
                code="INVALID_SUPPLIER",
                message="Fornecedor informado não pertence a esta unidade ou não existe.",
            )
        supplier_name = supplier.name

    cost_dec = Decimal(payload.cost_price)
    sale_dec = Decimal(payload.sale_price)
    init_stock = payload.initial_stock
    is_tire = payload.is_tire or (payload.category == ProductCategory.TIRE)

    product = Product(
        unit_id=unit_id,
        sku=payload.sku,
        name=payload.name,
        category=payload.category.value,
        is_tire=is_tire,
        tire_measure=payload.tire_measure.strip() if payload.tire_measure else None,
        tire_brand=payload.tire_brand.strip() if payload.tire_brand else None,
        tire_model=payload.tire_model.strip() if payload.tire_model else None,
        tire_condition=payload.tire_condition.value if payload.tire_condition else None,
        cost_price=cost_dec,
        sale_price=sale_dec,
        stock_quantity=init_stock,
        min_stock_quantity=payload.min_stock_quantity,
        supplier_id=payload.supplier_id,
        location=payload.location.strip() if payload.location else None,
        unit_measure=payload.unit_measure.strip().upper(),
        ncm=payload.ncm.strip() if payload.ncm else None,
        cfop=payload.cfop.strip() if payload.cfop else None,
        cest=payload.cest.strip() if payload.cest else None,
        photo_url=payload.photo_url,
        compatible_motorcycles=[
            item.model_dump() for item in (payload.compatible_motorcycles or [])
        ],
        is_active=True,
        created_by=actor.id,
    )
    db.add(product)
    db.flush()

    db.add(
        ProductPriceHistory(
            unit_id=unit_id,
            product_id=product.id,
            previous_cost_price=None,
            new_cost_price=cost_dec,
            previous_sale_price=None,
            new_sale_price=sale_dec,
            reason="Cadastro inicial",
            created_by=actor.id,
        )
    )

    if init_stock > 0:
        movement = StockMovement(
            unit_id=unit_id,
            product_id=product.id,
            movement_type=StockMovementType.PURCHASE_ENTRY.value,
            quantity_delta=init_stock,
            previous_quantity=0,
            new_quantity=init_stock,
            unit_cost=cost_dec,
            supplier_id=payload.supplier_id,
            reason="Saldo inicial de cadastro",
            reference_type="INITIAL_STOCK",
            created_by=actor.id,
        )
        db.add(movement)

    log_audit(
        db,
        user_id=actor.id,
        unit_id=unit_id,
        action="PRODUCT_CREATED",
        entity_type="product",
        entity_id=product.id,
        ip_address=ip_address,
        details={"name": product.name, "category": product.category, "initial_stock": init_stock},
    )
    db.commit()
    db.refresh(product)
    return serialize_product(product, is_owner=True, supplier_name=supplier_name)


def update_product(
    db: Session,
    unit_id: uuid.UUID,
    product_id: uuid.UUID,
    payload: ProductUpdateRequest,
    actor: User,
    ip_address: str | None,
) -> ProductOwnerResponse:
    product = (
        db.query(Product)
        .filter(Product.id == product_id, Product.unit_id == unit_id)
        .first()
    )
    if product is None:
        raise AppException(
            status_code=status.HTTP_404_NOT_FOUND,
            code="PRODUCT_NOT_FOUND",
            message="Produto não encontrado nesta unidade.",
        )

    data = payload.model_dump(exclude_unset=True)

    if "sku" in data and data["sku"]:
        existing = (
            db.query(Product)
            .filter(
                Product.unit_id == unit_id,
                Product.sku == data["sku"],
                Product.id != product.id,
            )
            .first()
        )
        if existing is not None:
            raise AppException(
                status_code=status.HTTP_409_CONFLICT,
                code="SKU_ALREADY_EXISTS",
                message="SKU já em uso na unidade.",
            )
        product.sku = data["sku"]
    elif "sku" in data and data["sku"] is None:
        product.sku = None

    if "supplier_id" in data and data["supplier_id"]:
        supplier = (
            db.query(Supplier)
            .filter(Supplier.id == data["supplier_id"], Supplier.unit_id == unit_id)
            .first()
        )
        if supplier is None:
            raise AppException(
                status_code=status.HTTP_400_BAD_REQUEST,
                code="INVALID_SUPPLIER",
                message="Fornecedor informado não pertence a esta unidade ou não existe.",
            )
        product.supplier_id = data["supplier_id"]
    elif "supplier_id" in data and data["supplier_id"] is None:
        product.supplier_id = None

    if "name" in data and data["name"] is not None:
        product.name = data["name"]
    if "category" in data and data["category"] is not None:
        product.category = data["category"].value
    if "is_tire" in data and data["is_tire"] is not None:
        product.is_tire = data["is_tire"]
    elif "category" in data and data["category"] is not None:
        if data["category"] == ProductCategory.TIRE:
            product.is_tire = True
    if "tire_measure" in data:
        product.tire_measure = data["tire_measure"].strip() if data["tire_measure"] else None
    if "tire_brand" in data:
        product.tire_brand = data["tire_brand"].strip() if data["tire_brand"] else None
    if "tire_model" in data:
        product.tire_model = data["tire_model"].strip() if data["tire_model"] else None
    if "tire_condition" in data:
        product.tire_condition = data["tire_condition"].value if data["tire_condition"] else None
    prev_cost_price = product.cost_price
    prev_sale_price = product.sale_price
    if "cost_price" in data and data["cost_price"] is not None:
        product.cost_price = Decimal(data["cost_price"])
    if "sale_price" in data and data["sale_price"] is not None:
        product.sale_price = Decimal(data["sale_price"])
    if product.cost_price != prev_cost_price or product.sale_price != prev_sale_price:
        db.add(
            ProductPriceHistory(
                unit_id=unit_id,
                product_id=product.id,
                previous_cost_price=prev_cost_price,
                new_cost_price=product.cost_price,
                previous_sale_price=prev_sale_price,
                new_sale_price=product.sale_price,
                reason="Alteração manual de preço",
                created_by=actor.id,
            )
        )
    if "min_stock_quantity" in data and data["min_stock_quantity"] is not None:
        product.min_stock_quantity = data["min_stock_quantity"]
    if "location" in data:
        product.location = data["location"].strip() if data["location"] else None
    if "unit_measure" in data and data["unit_measure"] is not None:
        product.unit_measure = data["unit_measure"].strip().upper()
    if "ncm" in data:
        product.ncm = data["ncm"].strip() if data["ncm"] else None
    if "cfop" in data:
        product.cfop = data["cfop"].strip() if data["cfop"] else None
    if "cest" in data:
        product.cest = data["cest"].strip() if data["cest"] else None
    if "photo_url" in data:
        product.photo_url = data["photo_url"]
    if "compatible_motorcycles" in data and data["compatible_motorcycles"] is not None:
        product.compatible_motorcycles = [
            item.model_dump() if hasattr(item, "model_dump") else dict(item)
            for item in data["compatible_motorcycles"]
        ]
    if "is_active" in data and data["is_active"] is not None:
        product.is_active = data["is_active"]

    log_audit(
        db,
        user_id=actor.id,
        unit_id=unit_id,
        action="PRODUCT_UPDATED",
        entity_type="product",
        entity_id=product.id,
        ip_address=ip_address,
        details={"updated_fields": sorted(data.keys())},
    )
    db.commit()
    db.refresh(product)
    return serialize_product(product, is_owner=True)


# --- Purchases and Adjustments ---

def register_purchase(
    db: Session,
    unit_id: uuid.UUID,
    payload: PurchaseEntryRequest,
    actor: User,
    ip_address: str | None,
) -> StockMovementOwnerResponse:
    product = (
        db.query(Product)
        .filter(Product.id == payload.product_id, Product.unit_id == unit_id)
        .with_for_update()
        .first()
    )
    if product is None:
        raise AppException(
            status_code=status.HTTP_404_NOT_FOUND,
            code="PRODUCT_OR_SUPPLIER_NOT_FOUND",
            message="Produto não encontrado nesta unidade.",
        )

    supplier_name = None
    if payload.supplier_id:
        supplier = (
            db.query(Supplier)
            .filter(Supplier.id == payload.supplier_id, Supplier.unit_id == unit_id)
            .first()
        )
        if supplier is None:
            raise AppException(
                status_code=status.HTTP_404_NOT_FOUND,
                code="PRODUCT_OR_SUPPLIER_NOT_FOUND",
                message="Fornecedor informado não pertence a esta unidade ou não existe.",
            )
        supplier_name = supplier.name

    prev_qty = product.stock_quantity
    new_qty = prev_qty + payload.quantity
    unit_cost_dec = Decimal(payload.unit_cost)

    prev_cost_price = product.cost_price
    product.stock_quantity = new_qty
    if payload.update_product_cost:
        product.cost_price = unit_cost_dec
        if unit_cost_dec != prev_cost_price:
            db.add(
                ProductPriceHistory(
                    unit_id=unit_id,
                    product_id=product.id,
                    previous_cost_price=prev_cost_price,
                    new_cost_price=unit_cost_dec,
                    previous_sale_price=product.sale_price,
                    new_sale_price=product.sale_price,
                    reason=(
                        f"Entrada de compra (NF {payload.invoice_number})"
                        if payload.invoice_number
                        else "Entrada de compra"
                    ),
                    created_by=actor.id,
                )
            )

    reason = payload.notes or f"Entrada de compra ({payload.quantity} {product.unit_measure})"
    movement = StockMovement(
        unit_id=unit_id,
        product_id=product.id,
        movement_type=StockMovementType.PURCHASE_ENTRY.value,
        quantity_delta=payload.quantity,
        previous_quantity=prev_qty,
        new_quantity=new_qty,
        unit_cost=unit_cost_dec,
        supplier_id=payload.supplier_id,
        invoice_number=payload.invoice_number,
        reason=reason,
        reference_type="PURCHASE",
        reference_id=payload.invoice_number,
        created_by=actor.id,
    )
    db.add(movement)
    db.flush()

    log_audit(
        db,
        user_id=actor.id,
        unit_id=unit_id,
        action="PURCHASE_REGISTERED",
        entity_type="stock_movement",
        entity_id=movement.id,
        ip_address=ip_address,
        details={
            "product_id": str(product.id),
            "quantity": payload.quantity,
            "unit_cost": str(unit_cost_dec),
            "new_stock": new_qty,
        },
    )
    db.commit()
    db.refresh(movement)
    return serialize_movement(
        movement,
        is_owner=True,
        product_name=product.name,
        supplier_name=supplier_name,
        created_by_name=actor.full_name,
    )


def register_adjustment(
    db: Session,
    unit_id: uuid.UUID,
    payload: StockAdjustmentRequest,
    actor: User,
    ip_address: str | None,
) -> StockMovementOwnerResponse:
    if payload.quantity_delta is None and payload.new_quantity is None:
        raise AppException(
            status_code=status.HTTP_400_BAD_REQUEST,
            code="INVALID_ADJUSTMENT",
            message="Informe quantity_delta OU new_quantity para o ajuste.",
        )

    product = (
        db.query(Product)
        .filter(Product.id == payload.product_id, Product.unit_id == unit_id)
        .with_for_update()
        .first()
    )
    if product is None:
        raise AppException(
            status_code=status.HTTP_404_NOT_FOUND,
            code="PRODUCT_NOT_FOUND",
            message="Produto não encontrado nesta unidade.",
        )

    prev_qty = product.stock_quantity
    if payload.quantity_delta is not None:
        delta = payload.quantity_delta
        if delta == 0:
            raise AppException(
                status_code=status.HTTP_400_BAD_REQUEST,
                code="INVALID_ADJUSTMENT",
                message="A variação de quantidade não pode ser zero.",
            )
        new_qty = prev_qty + delta
    else:
        new_qty = payload.new_quantity  # type: ignore
        delta = new_qty - prev_qty
        if delta == 0:
            raise AppException(
                status_code=status.HTTP_400_BAD_REQUEST,
                code="INVALID_ADJUSTMENT",
                message="O novo saldo é idêntico ao saldo atual.",
            )

    if new_qty < 0:
        raise AppException(
            status_code=status.HTTP_409_CONFLICT,
            code="INSUFFICIENT_STOCK",
            message=f"Saldo insuficiente para ajuste negativo (saldo atual: {prev_qty}).",
        )

    product.stock_quantity = new_qty
    movement = StockMovement(
        unit_id=unit_id,
        product_id=product.id,
        movement_type=StockMovementType.MANUAL_ADJUSTMENT.value,
        quantity_delta=delta,
        previous_quantity=prev_qty,
        new_quantity=new_qty,
        unit_cost=product.cost_price,
        reason=payload.reason,
        reference_type="MANUAL",
        created_by=actor.id,
    )
    db.add(movement)
    db.flush()

    log_audit(
        db,
        user_id=actor.id,
        unit_id=unit_id,
        action="STOCK_ADJUSTMENT_REGISTERED",
        entity_type="stock_movement",
        entity_id=movement.id,
        ip_address=ip_address,
        details={
            "product_id": str(product.id),
            "delta": delta,
            "previous_quantity": prev_qty,
            "new_quantity": new_qty,
            "reason": payload.reason,
        },
    )
    db.commit()
    db.refresh(movement)
    return serialize_movement(
        movement,
        is_owner=True,
        product_name=product.name,
        created_by_name=actor.full_name,
    )


# --- Movements List & Alerts ---

def list_movements(
    db: Session,
    unit_id: uuid.UUID,
    is_owner: bool,
    product_id: uuid.UUID | None = None,
    movement_type: StockMovementType | None = None,
    page: int = 1,
    page_size: int = 20,
) -> PaginatedStockMovementsResponse:
    query = (
        db.query(StockMovement, Product.name, Supplier.name, User.full_name)
        .join(Product, StockMovement.product_id == Product.id)
        .outerjoin(Supplier, StockMovement.supplier_id == Supplier.id)
        .join(User, StockMovement.created_by == User.id)
        .filter(StockMovement.unit_id == unit_id)
    )

    if product_id is not None:
        query = query.filter(StockMovement.product_id == product_id)
    if movement_type is not None:
        query = query.filter(StockMovement.movement_type == movement_type.value)

    total = query.count()
    rows = (
        query.order_by(StockMovement.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )

    items = [
        serialize_movement(
            movement,
            is_owner=is_owner,
            product_name=prod_name,
            supplier_name=supp_name,
            created_by_name=creator_name,
        )
        for movement, prod_name, supp_name, creator_name in rows
    ]
    return PaginatedStockMovementsResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
    )


def get_alerts(
    db: Session,
    unit_id: uuid.UUID,
    is_owner: bool,
) -> InventoryAlertsResponse:
    rows = (
        db.query(Product, Supplier.name)
        .outerjoin(Supplier, Product.supplier_id == Supplier.id)
        .filter(
            Product.unit_id == unit_id,
            Product.is_active.is_(True),
            Product.stock_quantity <= Product.min_stock_quantity,
        )
        .order_by(Product.stock_quantity.asc(), Product.name.asc())
        .all()
    )

    low_count = 0
    zero_count = 0
    items = []

    for product, supp_name in rows:
        if product.stock_quantity == 0:
            zero_count += 1
        else:
            low_count += 1
        items.append(serialize_product(product, is_owner=is_owner, supplier_name=supp_name))

    return InventoryAlertsResponse(
        low_stock_count=low_count,
        out_of_stock_count=zero_count,
        items=items,
    )


# --- Implementation of InventoryServiceContract ---

def _to_inventory_snapshot(product: Product) -> InventoryItemSnapshot:
    return InventoryItemSnapshot(
        product_id=product.id,
        unit_id=product.unit_id,
        name=product.name,
        sale_price=product.sale_price,
        cost_price=product.cost_price,
        stock_quantity=product.stock_quantity,
        is_active=product.is_active,
        ncm=product.ncm,
        cfop=product.cfop,
        unit_measure=product.unit_measure,
        cest=product.cest,
        sku=product.sku,
    )


class InventoryServiceImpl(InventoryServiceContract):
    """Implementação do contrato de serviço consumido por outros módulos e eventos."""

    def get_product_snapshot(
        self,
        db: Session,
        unit_id: uuid.UUID,
        product_id: uuid.UUID,
    ) -> InventoryItemSnapshot | None:
        product = (
            db.query(Product)
            .filter(Product.id == product_id, Product.unit_id == unit_id)
            .first()
        )
        if product is None:
            return None
        return _to_inventory_snapshot(product)

    def get_products_snapshots(
        self,
        db: Session,
        unit_id: uuid.UUID,
        product_ids: list[uuid.UUID],
    ) -> dict[uuid.UUID, InventoryItemSnapshot]:
        unique_ids = list({pid for pid in product_ids if pid is not None})
        if not unique_ids:
            return {}
        products = (
            db.query(Product)
            .filter(Product.unit_id == unit_id, Product.id.in_(unique_ids))
            .all()
        )
        return {product.id: _to_inventory_snapshot(product) for product in products}

    def deduct_for_work_order(
        self,
        db: Session,
        unit_id: uuid.UUID,
        work_order_id: uuid.UUID,
        items: list[tuple[uuid.UUID, int]],
        actor_user_id: uuid.UUID,
    ) -> dict[uuid.UUID, Decimal]:
        # Verifica se o módulo de estoque está ligado nesta unidade
        unit_mod = (
            db.query(UnitModule)
            .filter(UnitModule.unit_id == unit_id, UnitModule.module_code == "inventory")
            .first()
        )
        if unit_mod is not None and not unit_mod.is_enabled:
            return {}

        cost_map: dict[uuid.UUID, Decimal] = {}
        sorted_items = sorted(items, key=lambda x: str(x[0]))
        for product_id, qty in sorted_items:
            if qty <= 0:
                continue
            product = (
                db.query(Product)
                .filter(Product.id == product_id, Product.unit_id == unit_id)
                .with_for_update()
                .first()
            )
            if product is None:
                raise AppException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    code="PRODUCT_NOT_FOUND",
                    message=f"Produto {product_id} não encontrado na unidade.",
                )
            if product.stock_quantity < qty:
                raise AppException(
                    status_code=status.HTTP_409_CONFLICT,
                    code="INSUFFICIENT_STOCK",
                    message=(
                        f"Estoque insuficiente para o produto '{product.name}' "
                        f"(saldo atual: {product.stock_quantity}, solicitado: {qty})."
                    ),
                )

            prev_qty = product.stock_quantity
            new_qty = prev_qty - qty
            product.stock_quantity = new_qty
            cost_map[product.id] = product.cost_price

            movement = StockMovement(
                unit_id=unit_id,
                product_id=product.id,
                movement_type=StockMovementType.WORK_ORDER_OUT.value,
                quantity_delta=-qty,
                previous_quantity=prev_qty,
                new_quantity=new_qty,
                unit_cost=product.cost_price,
                reason=f"Baixa por Ordem de Serviço #{work_order_id}",
                reference_type="WORK_ORDER",
                reference_id=str(work_order_id),
                created_by=actor_user_id,
            )
            db.add(movement)

        return cost_map

    def reverse_for_work_order(
        self,
        db: Session,
        unit_id: uuid.UUID,
        work_order_id: uuid.UUID,
        items: list[tuple[uuid.UUID, int]],
        actor_user_id: uuid.UUID,
    ) -> None:
        unit_mod = (
            db.query(UnitModule)
            .filter(UnitModule.unit_id == unit_id, UnitModule.module_code == "inventory")
            .first()
        )
        if unit_mod is not None and not unit_mod.is_enabled:
            return

        sorted_items = sorted(items, key=lambda x: str(x[0]))
        for product_id, qty in sorted_items:
            if qty <= 0:
                continue
            product = (
                db.query(Product)
                .filter(Product.id == product_id, Product.unit_id == unit_id)
                .with_for_update()
                .first()
            )
            if product is None:
                continue

            prev_qty = product.stock_quantity
            new_qty = prev_qty + qty
            product.stock_quantity = new_qty

            movement = StockMovement(
                unit_id=unit_id,
                product_id=product.id,
                movement_type=StockMovementType.WORK_ORDER_REVERSAL.value,
                quantity_delta=qty,
                previous_quantity=prev_qty,
                new_quantity=new_qty,
                unit_cost=product.cost_price,
                reason=f"Estorno por cancelamento de OS #{work_order_id}",
                reference_type="WORK_ORDER",
                reference_id=str(work_order_id),
                created_by=actor_user_id,
            )
            db.add(movement)


inventory_service = InventoryServiceImpl()


# --- Event Bus Subscribers ---

def on_work_order_completed(db: Session, payload: dict) -> None:
    """Consome evento work_order.completed e realiza baixa atômica dos produtos."""
    unit_id_raw = payload.get("unit_id")
    work_order_id_raw = payload.get("work_order_id")
    actor_id_raw = payload.get("actor_user_id")
    items_raw = payload.get("items", [])

    if not unit_id_raw or not work_order_id_raw or not actor_id_raw or not items_raw:
        return

    unit_id = uuid.UUID(str(unit_id_raw))
    work_order_id = uuid.UUID(str(work_order_id_raw))
    actor_user_id = uuid.UUID(str(actor_id_raw))

    product_items: list[tuple[uuid.UUID, int]] = []
    for item in items_raw:
        if item.get("type") == "PRODUCT" or item.get("product_id"):
            product_items.append((uuid.UUID(str(item["product_id"])), int(item["quantity"])))

    if product_items:
        inventory_service.deduct_for_work_order(
            db=db,
            unit_id=unit_id,
            work_order_id=work_order_id,
            items=product_items,
            actor_user_id=actor_user_id,
        )


def on_work_order_canceled(db: Session, payload: dict) -> None:
    """Consome evento work_order.canceled e realiza estorno atômico dos produtos."""
    unit_id_raw = payload.get("unit_id")
    work_order_id_raw = payload.get("work_order_id")
    actor_id_raw = payload.get("actor_user_id")
    items_raw = payload.get("items", [])

    if not unit_id_raw or not work_order_id_raw or not actor_id_raw or not items_raw:
        return

    unit_id = uuid.UUID(str(unit_id_raw))
    work_order_id = uuid.UUID(str(work_order_id_raw))
    actor_user_id = uuid.UUID(str(actor_id_raw))

    product_items: list[tuple[uuid.UUID, int]] = []
    for item in items_raw:
        if item.get("type") == "PRODUCT" or item.get("product_id"):
            product_items.append((uuid.UUID(str(item["product_id"])), int(item["quantity"])))

    if product_items:
        inventory_service.reverse_for_work_order(
            db=db,
            unit_id=unit_id,
            work_order_id=work_order_id,
            items=product_items,
            actor_user_id=actor_user_id,
        )
