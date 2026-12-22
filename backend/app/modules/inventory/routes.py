import uuid
from fastapi import APIRouter, Depends, Query, Request, status
from sqlalchemy.orm import Session

from app.core.auth.dependencies import (
    get_current_user,
    require_module_enabled,
    require_owner,
)
from app.core.units.models import Unit
from app.core.users.models import User, UserRole
from app.database import get_db
from app.modules.inventory.models import (
    ProductCategory,
    StockMovementType,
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
)
from app.modules.inventory.service import (
    create_product,
    create_supplier,
    get_alerts,
    get_product,
    list_movements,
    list_price_history,
    list_products,
    list_suppliers,
    register_adjustment,
    register_purchase,
    update_product,
    update_supplier,
)

router = APIRouter(
    prefix="/api/v1/units/{unit_id}/inventory",
    tags=["Inventory"],
)


def _client_ip(request: Request) -> str | None:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else None


# --- Products ---

@router.get("/products", response_model=PaginatedProductsResponse)
def get_inventory_products(
    q: str | None = Query(default=None),
    category: ProductCategory | None = Query(default=None),
    tire_condition: TireCondition | None = Query(default=None),
    low_stock_only: bool = Query(default=False),
    include_inactive: bool = Query(default=False),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    unit: Unit = Depends(require_module_enabled("inventory")),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PaginatedProductsResponse:
    is_owner = UserRole.is_owner_or_above(current_user.role)
    return list_products(
        db=db,
        unit_id=unit.id,
        is_owner=is_owner,
        q=q,
        category=category,
        tire_condition=tire_condition,
        low_stock_only=low_stock_only,
        include_inactive=include_inactive,
        page=page,
        page_size=page_size,
    )


@router.post(
    "/products",
    response_model=ProductOwnerResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_inventory_product(
    payload: ProductCreateRequest,
    request: Request,
    unit: Unit = Depends(require_module_enabled("inventory")),
    actor: User = Depends(require_owner),
    db: Session = Depends(get_db),
) -> ProductOwnerResponse:
    return create_product(
        db=db,
        unit_id=unit.id,
        payload=payload,
        actor=actor,
        ip_address=_client_ip(request),
    )


@router.get(
    "/products/{product_id}",
    response_model=ProductOwnerResponse | ProductEmployeeResponse,
)
def get_inventory_product(
    product_id: uuid.UUID,
    unit: Unit = Depends(require_module_enabled("inventory")),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ProductOwnerResponse | ProductEmployeeResponse:
    is_owner = UserRole.is_owner_or_above(current_user.role)
    return get_product(
        db=db,
        unit_id=unit.id,
        product_id=product_id,
        is_owner=is_owner,
    )


@router.get(
    "/products/{product_id}/price-history",
    response_model=list[ProductPriceHistoryResponse],
)
def get_inventory_product_price_history(
    product_id: uuid.UUID,
    unit: Unit = Depends(require_module_enabled("inventory")),
    _: User = Depends(require_owner),
    db: Session = Depends(get_db),
) -> list[ProductPriceHistoryResponse]:
    return list_price_history(
        db=db,
        unit_id=unit.id,
        product_id=product_id,
    )


@router.patch(
    "/products/{product_id}",
    response_model=ProductOwnerResponse,
)
def patch_inventory_product(
    product_id: uuid.UUID,
    payload: ProductUpdateRequest,
    request: Request,
    unit: Unit = Depends(require_module_enabled("inventory")),
    actor: User = Depends(require_owner),
    db: Session = Depends(get_db),
) -> ProductOwnerResponse:
    return update_product(
        db=db,
        unit_id=unit.id,
        product_id=product_id,
        payload=payload,
        actor=actor,
        ip_address=_client_ip(request),
    )


# --- Purchases and Adjustments ---

@router.post(
    "/purchases",
    response_model=StockMovementOwnerResponse,
    status_code=status.HTTP_201_CREATED,
)
def post_inventory_purchase(
    payload: PurchaseEntryRequest,
    request: Request,
    unit: Unit = Depends(require_module_enabled("inventory")),
    actor: User = Depends(require_owner),
    db: Session = Depends(get_db),
) -> StockMovementOwnerResponse:
    return register_purchase(
        db=db,
        unit_id=unit.id,
        payload=payload,
        actor=actor,
        ip_address=_client_ip(request),
    )


@router.post(
    "/adjustments",
    response_model=StockMovementOwnerResponse,
    status_code=status.HTTP_201_CREATED,
)
def post_inventory_adjustment(
    payload: StockAdjustmentRequest,
    request: Request,
    unit: Unit = Depends(require_module_enabled("inventory")),
    actor: User = Depends(require_owner),
    db: Session = Depends(get_db),
) -> StockMovementOwnerResponse:
    return register_adjustment(
        db=db,
        unit_id=unit.id,
        payload=payload,
        actor=actor,
        ip_address=_client_ip(request),
    )


# --- Movements ---

@router.get("/movements", response_model=PaginatedStockMovementsResponse)
def get_inventory_movements(
    product_id: uuid.UUID | None = Query(default=None),
    movement_type: StockMovementType | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    unit: Unit = Depends(require_module_enabled("inventory")),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PaginatedStockMovementsResponse:
    is_owner = UserRole.is_owner_or_above(current_user.role)
    return list_movements(
        db=db,
        unit_id=unit.id,
        is_owner=is_owner,
        product_id=product_id,
        movement_type=movement_type,
        page=page,
        page_size=page_size,
    )


# --- Suppliers ---

@router.get("/suppliers", response_model=list[SupplierResponse])
def get_inventory_suppliers(
    q: str | None = Query(default=None),
    include_inactive: bool = Query(default=False),
    unit: Unit = Depends(require_module_enabled("inventory")),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[SupplierResponse]:
    return list_suppliers(
        db=db,
        unit_id=unit.id,
        q=q,
        include_inactive=include_inactive,
    )


@router.post(
    "/suppliers",
    response_model=SupplierResponse,
    status_code=status.HTTP_201_CREATED,
)
def post_inventory_supplier(
    payload: SupplierCreateRequest,
    request: Request,
    unit: Unit = Depends(require_module_enabled("inventory")),
    actor: User = Depends(require_owner),
    db: Session = Depends(get_db),
) -> SupplierResponse:
    return create_supplier(
        db=db,
        unit_id=unit.id,
        payload=payload,
        actor=actor,
        ip_address=_client_ip(request),
    )


@router.get(
    "/products/{product_id}/price-history",
    response_model=list[ProductPriceHistoryResponse],
)
def get_inventory_product_price_history(
    product_id: uuid.UUID,
    unit: Unit = Depends(require_module_enabled("inventory")),
    _: User = Depends(require_owner),
    db: Session = Depends(get_db),
) -> list[ProductPriceHistoryResponse]:
    return list_price_history(
        db=db,
        unit_id=unit.id,
        product_id=product_id,
    )


@router.patch(
    "/suppliers/{supplier_id}",
    response_model=SupplierResponse,
)
def patch_inventory_supplier(
    supplier_id: uuid.UUID,
    payload: SupplierUpdateRequest,
    request: Request,
    unit: Unit = Depends(require_module_enabled("inventory")),
    actor: User = Depends(require_owner),
    db: Session = Depends(get_db),
) -> SupplierResponse:
    return update_supplier(
        db=db,
        unit_id=unit.id,
        supplier_id=supplier_id,
        payload=payload,
        actor=actor,
        ip_address=_client_ip(request),
    )


# --- Alerts ---

@router.get("/alerts", response_model=InventoryAlertsResponse)
def get_inventory_alerts(
    unit: Unit = Depends(require_module_enabled("inventory")),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> InventoryAlertsResponse:
    is_owner = UserRole.is_owner_or_above(current_user.role)
    return get_alerts(
        db=db,
        unit_id=unit.id,
        is_owner=is_owner,
    )
