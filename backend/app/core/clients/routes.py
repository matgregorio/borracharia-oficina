import re
import uuid
from decimal import Decimal

from fastapi import APIRouter, Depends, Query, Request, status
from sqlalchemy import exists, func, or_
from sqlalchemy.orm import Session

from app.core.audit.service import log_audit
from app.core.auth.dependencies import get_current_user
from app.core.clients.models import Client
from app.core.clients.schemas import (
    ClientCreateRequest,
    ClientDetailResponse,
    ClientResponse,
    ClientUpdateRequest,
    PaginatedClientsResponse,
    format_decimal_str,
)
from app.core.exceptions import AppException
from app.core.users.models import User, UserRole
from app.core.utils import escape_like
from app.core.vehicles.models import Vehicle, VehicleType
from app.core.vehicles.schemas import VehicleResponse
from app.database import get_db

router = APIRouter(prefix="/api/v1/clients", tags=["Clients"])


def _to_client_response(
    client: Client, *, vehicles_count: int, is_owner: bool
) -> ClientResponse:
    return ClientResponse(
        id=client.id,
        full_name=client.full_name,
        nickname=client.nickname,
        phone=client.phone,
        cpf_cnpj=client.cpf_cnpj,
        notes=client.notes,
        credit_limit=format_decimal_str(client.credit_limit) if is_owner else None,
        is_active=client.is_active,
        vehicles_count=vehicles_count,
        created_at=client.created_at,
    )


def _to_vehicle_response(vehicle: Vehicle, client_name: str) -> VehicleResponse:
    return VehicleResponse(
        id=vehicle.id,
        client_id=vehicle.client_id,
        client_name=client_name,
        license_plate=vehicle.license_plate,
        vehicle_type=VehicleType(vehicle.vehicle_type),
        brand=vehicle.brand,
        model=vehicle.model,
        year=vehicle.year,
        color=vehicle.color,
        notes=vehicle.notes,
        is_active=vehicle.is_active,
        created_at=vehicle.created_at,
    )


@router.get("", response_model=PaginatedClientsResponse)
def list_clients(
    q: str | None = Query(default=None),
    is_active: bool | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PaginatedClientsResponse:
    query = db.query(Client)

    if is_active is not None:
        query = query.filter(Client.is_active.is_(is_active))

    if q and q.strip():
        term = q.strip()
        like_term = f"%{escape_like(term)}%"
        plate_term = f"%{escape_like(re.sub(r'[\\s-]+', '', term).upper())}%"
        digits_term = re.sub(r"\D+", "", term)

        filters = [
            Client.full_name.ilike(like_term, escape="\\"),
            Client.nickname.ilike(like_term, escape="\\"),
            Client.phone.ilike(like_term, escape="\\"),
            exists().where(
                Vehicle.client_id == Client.id,
                Vehicle.license_plate.ilike(plate_term, escape="\\"),
            ),
        ]
        if digits_term:
            filters.append(Client.cpf_cnpj.ilike(f"%{escape_like(digits_term)}%", escape="\\"))
        query = query.filter(or_(*filters))

    total = query.count()
    clients = (
        query.order_by(Client.full_name.asc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )

    counts_by_client: dict[uuid.UUID, int] = {}
    if clients:
        client_ids = [c.id for c in clients]
        rows = (
            db.query(Vehicle.client_id, func.count(Vehicle.id))
            .filter(Vehicle.client_id.in_(client_ids))
            .group_by(Vehicle.client_id)
            .all()
        )
        counts_by_client = {cid: int(cnt) for cid, cnt in rows}

    is_owner = UserRole.is_owner_or_above(current_user.role)
    items = [
        _to_client_response(
            c,
            vehicles_count=counts_by_client.get(c.id, 0),
            is_owner=is_owner,
        )
        for c in clients
    ]
    return PaginatedClientsResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
    )


@router.post("", response_model=ClientResponse, status_code=status.HTTP_201_CREATED)
def create_client(
    payload: ClientCreateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ClientResponse:
    is_owner = UserRole.is_owner_or_above(current_user.role)
    credit_limit = Decimal(payload.credit_limit) if payload.credit_limit else Decimal("0.00")

    if not is_owner and credit_limit > Decimal("0.00"):
        raise AppException(
            status_code=status.HTTP_403_FORBIDDEN,
            code="FORBIDDEN",
            message="Funcionário não tem permissão para definir limite de crédito.",
        )

    if payload.cpf_cnpj:
        existing = (
            db.query(Client).filter(Client.cpf_cnpj == payload.cpf_cnpj).first()
        )
        if existing is not None:
            raise AppException(
                status_code=status.HTTP_409_CONFLICT,
                code="CPF_CNPJ_ALREADY_EXISTS",
                message="CPF/CNPJ já cadastrado.",
            )

    client = Client(
        full_name=payload.full_name,
        nickname=payload.nickname.strip() if payload.nickname else None,
        phone=payload.phone,
        cpf_cnpj=payload.cpf_cnpj,
        notes=payload.notes,
        credit_limit=credit_limit,
        created_by=current_user.id,
    )
    db.add(client)
    db.flush()

    log_audit(
        db,
        user_id=current_user.id,
        unit_id=current_user.unit_id,
        action="CLIENT_CREATED",
        entity_type="client",
        entity_id=client.id,
        ip_address=request.client.host if request.client else None,
        details={"full_name": client.full_name},
    )
    db.commit()
    db.refresh(client)
    return _to_client_response(client, vehicles_count=0, is_owner=is_owner)


@router.get("/{client_id}", response_model=ClientDetailResponse)
def get_client(
    client_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ClientDetailResponse:
    client = db.get(Client, client_id)
    if client is None:
        raise AppException(
            status_code=status.HTTP_404_NOT_FOUND,
            code="CLIENT_NOT_FOUND",
            message="Cliente não encontrado.",
        )

    is_owner = UserRole.is_owner_or_above(current_user.role)
    vehicles = (
        db.query(Vehicle)
        .filter(Vehicle.client_id == client.id)
        .order_by(Vehicle.created_at.asc())
        .all()
    )
    return ClientDetailResponse(
        id=client.id,
        full_name=client.full_name,
        nickname=client.nickname,
        phone=client.phone,
        cpf_cnpj=client.cpf_cnpj,
        notes=client.notes,
        credit_limit=format_decimal_str(client.credit_limit) if is_owner else None,
        is_active=client.is_active,
        vehicles_count=len(vehicles),
        created_at=client.created_at,
        vehicles=[_to_vehicle_response(v, client.full_name) for v in vehicles],
    )


@router.patch("/{client_id}", response_model=ClientResponse)
def update_client(
    client_id: uuid.UUID,
    payload: ClientUpdateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ClientResponse:
    client = db.get(Client, client_id)
    if client is None:
        raise AppException(
            status_code=status.HTTP_404_NOT_FOUND,
            code="CLIENT_NOT_FOUND",
            message="Cliente não encontrado.",
        )

    is_owner = UserRole.is_owner_or_above(current_user.role)
    data = payload.model_dump(exclude_unset=True)

    if "credit_limit" in data and not is_owner:
        raise AppException(
            status_code=status.HTTP_403_FORBIDDEN,
            code="FORBIDDEN",
            message="Funcionário não tem permissão para alterar limite de crédito.",
        )

    if "cpf_cnpj" in data and data["cpf_cnpj"]:
        existing = (
            db.query(Client)
            .filter(Client.cpf_cnpj == data["cpf_cnpj"], Client.id != client.id)
            .first()
        )
        if existing is not None:
            raise AppException(
                status_code=status.HTTP_409_CONFLICT,
                code="CPF_CNPJ_ALREADY_EXISTS",
                message="CPF/CNPJ já cadastrado para outro cliente.",
            )

    if "full_name" in data and data["full_name"] is not None:
        client.full_name = data["full_name"].strip()
    if "nickname" in data:
        client.nickname = data["nickname"].strip() if data["nickname"] else None
    if "phone" in data and data["phone"] is not None:
        client.phone = data["phone"].strip()
    if "cpf_cnpj" in data:
        client.cpf_cnpj = data["cpf_cnpj"]
    if "notes" in data:
        client.notes = data["notes"]
    if "credit_limit" in data and data["credit_limit"] is not None:
        client.credit_limit = Decimal(data["credit_limit"])
    if "is_active" in data and data["is_active"] is not None:
        client.is_active = data["is_active"]

    log_audit(
        db,
        user_id=current_user.id,
        unit_id=current_user.unit_id,
        action="CLIENT_UPDATED",
        entity_type="client",
        entity_id=client.id,
        ip_address=request.client.host if request.client else None,
        details={"updated_fields": sorted(data.keys())},
    )
    db.commit()
    db.refresh(client)

    vehicles_count = (
        db.query(func.count(Vehicle.id)).filter(Vehicle.client_id == client.id).scalar()
        or 0
    )
    return _to_client_response(
        client, vehicles_count=int(vehicles_count), is_owner=is_owner
    )
