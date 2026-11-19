import re
import uuid

from fastapi import APIRouter, Depends, Query, Request, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.audit.service import log_audit
from app.core.auth.dependencies import get_current_user
from app.core.clients.models import Client
from app.core.exceptions import AppException
from app.core.users.models import User
from app.core.utils import escape_like
from app.core.vehicles.models import Vehicle, VehicleType
from app.core.vehicles.schemas import (
    PaginatedVehiclesResponse,
    VehicleCreateRequest,
    VehicleResponse,
    VehicleUpdateRequest,
)
from app.database import get_db

router = APIRouter(prefix="/api/v1/vehicles", tags=["Vehicles"])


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


@router.get("", response_model=PaginatedVehiclesResponse)
def list_vehicles(
    q: str | None = Query(default=None),
    client_id: uuid.UUID | None = Query(default=None),
    vehicle_type: VehicleType | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PaginatedVehiclesResponse:
    query = db.query(Vehicle, Client.full_name).join(
        Client, Vehicle.client_id == Client.id
    )

    if client_id is not None:
        query = query.filter(Vehicle.client_id == client_id)

    if vehicle_type is not None:
        query = query.filter(Vehicle.vehicle_type == vehicle_type.value)

    if q and q.strip():
        term = q.strip()
        like_term = f"%{escape_like(term)}%"
        plate_term = f"%{escape_like(re.sub(r'[\\s-]+', '', term).upper())}%"
        query = query.filter(
            or_(
                Vehicle.license_plate.ilike(plate_term, escape="\\"),
                Vehicle.brand.ilike(like_term, escape="\\"),
                Vehicle.model.ilike(like_term, escape="\\"),
                Client.full_name.ilike(like_term, escape="\\"),
                Client.nickname.ilike(like_term, escape="\\"),
            )
        )

    total = query.count()
    rows = (
        query.order_by(Vehicle.license_plate.asc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )

    return PaginatedVehiclesResponse(
        items=[_to_vehicle_response(vehicle, client_name) for vehicle, client_name in rows],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.post("", response_model=VehicleResponse, status_code=status.HTTP_201_CREATED)
def create_vehicle(
    payload: VehicleCreateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> VehicleResponse:
    client = db.get(Client, payload.client_id)
    if client is None:
        raise AppException(
            status_code=status.HTTP_404_NOT_FOUND,
            code="CLIENT_NOT_FOUND",
            message="Cliente informado não encontrado.",
        )

    existing = (
        db.query(Vehicle)
        .filter(Vehicle.license_plate == payload.license_plate)
        .first()
    )
    if existing is not None:
        raise AppException(
            status_code=status.HTTP_409_CONFLICT,
            code="LICENSE_PLATE_EXISTS",
            message="Placa já cadastrada no sistema.",
        )

    vehicle = Vehicle(
        client_id=client.id,
        license_plate=payload.license_plate,
        vehicle_type=payload.vehicle_type.value,
        brand=payload.brand,
        model=payload.model,
        year=payload.year,
        color=payload.color.strip() if payload.color else None,
        notes=payload.notes,
    )
    db.add(vehicle)
    db.flush()

    log_audit(
        db,
        user_id=current_user.id,
        unit_id=current_user.unit_id,
        action="VEHICLE_CREATED",
        entity_type="vehicle",
        entity_id=vehicle.id,
        ip_address=request.client.host if request.client else None,
        details={"license_plate": vehicle.license_plate, "client_id": str(client.id)},
    )
    db.commit()
    db.refresh(vehicle)
    return _to_vehicle_response(vehicle, client.full_name)


@router.get("/{vehicle_id}", response_model=VehicleResponse)
def get_vehicle(
    vehicle_id: uuid.UUID,
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> VehicleResponse:
    row = (
        db.query(Vehicle, Client.full_name)
        .join(Client, Vehicle.client_id == Client.id)
        .filter(Vehicle.id == vehicle_id)
        .first()
    )
    if row is None:
        raise AppException(
            status_code=status.HTTP_404_NOT_FOUND,
            code="VEHICLE_NOT_FOUND",
            message="Veículo não encontrado.",
        )
    vehicle, client_name = row
    return _to_vehicle_response(vehicle, client_name)


@router.patch("/{vehicle_id}", response_model=VehicleResponse)
def update_vehicle(
    vehicle_id: uuid.UUID,
    payload: VehicleUpdateRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> VehicleResponse:
    vehicle = db.get(Vehicle, vehicle_id)
    if vehicle is None:
        raise AppException(
            status_code=status.HTTP_404_NOT_FOUND,
            code="VEHICLE_NOT_FOUND",
            message="Veículo não encontrado.",
        )

    data = payload.model_dump(exclude_unset=True)

    if "client_id" in data and data["client_id"] is not None:
        new_client = db.get(Client, data["client_id"])
        if new_client is None:
            raise AppException(
                status_code=status.HTTP_404_NOT_FOUND,
                code="CLIENT_NOT_FOUND",
                message="Cliente informado não encontrado.",
            )
        vehicle.client_id = new_client.id

    if "license_plate" in data and data["license_plate"] is not None:
        existing = (
            db.query(Vehicle)
            .filter(
                Vehicle.license_plate == data["license_plate"],
                Vehicle.id != vehicle.id,
            )
            .first()
        )
        if existing is not None:
            raise AppException(
                status_code=status.HTTP_409_CONFLICT,
                code="LICENSE_PLATE_EXISTS",
                message="Placa já pertence a outro veículo.",
            )
        vehicle.license_plate = data["license_plate"]

    if "vehicle_type" in data and data["vehicle_type"] is not None:
        vehicle.vehicle_type = data["vehicle_type"].value
    if "brand" in data and data["brand"] is not None:
        vehicle.brand = data["brand"].strip()
    if "model" in data and data["model"] is not None:
        vehicle.model = data["model"].strip()
    if "year" in data:
        vehicle.year = data["year"]
    if "color" in data:
        vehicle.color = data["color"].strip() if data["color"] else None
    if "notes" in data:
        vehicle.notes = data["notes"]
    if "is_active" in data and data["is_active"] is not None:
        vehicle.is_active = data["is_active"]

    log_audit(
        db,
        user_id=current_user.id,
        unit_id=current_user.unit_id,
        action="VEHICLE_UPDATED",
        entity_type="vehicle",
        entity_id=vehicle.id,
        ip_address=request.client.host if request.client else None,
        details={"updated_fields": sorted(data.keys())},
    )
    db.commit()
    db.refresh(vehicle)

    client = db.get(Client, vehicle.client_id)
    if client is None:
        raise AppException(
            status_code=status.HTTP_404_NOT_FOUND,
            code="CLIENT_NOT_FOUND",
            message="Cliente informado não encontrado.",
        )
    return _to_vehicle_response(vehicle, client.full_name)
