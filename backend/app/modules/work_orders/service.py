from collections import defaultdict
from datetime import datetime, timedelta, timezone
from decimal import Decimal
import uuid
import sqlalchemy as sa
from sqlalchemy.orm import Session

from app.core.audit.service import log_audit
from app.core.contracts import service_registry
from app.core.contracts.inventory import InventoryServiceContract
from app.core.contracts.work_orders import (
    WorkOrderFiscalItemSnapshot,
    WorkOrderFiscalSnapshot,
    WorkOrderServiceContract,
    WorkOrderSummary,
)
from app.core.events.bus import event_bus
from app.core.exceptions import AppException
from app.core.clients.models import Client
from app.core.units.models import Unit
from app.core.vehicles.models import Vehicle
from app.core.users.models import User
from app.modules.work_orders.models import (
    FuelLevel,
    WorkOrder,
    WorkOrderChecklist,
    WorkOrderItem,
    WorkOrderItemType,
    WorkOrderStatus,
)
from app.modules.work_orders.schemas import (
    WorkOrderChecklistResponse,
    WorkOrderChecklistSaveRequest,
    WorkOrderCreateRequest,
    WorkOrderEmployeeResponse,
    WorkOrderItemCreateRequest,
    WorkOrderItemEmployeeResponse,
    WorkOrderItemOwnerResponse,
    WorkOrderOwnerResponse,
    WorkOrderStatusUpdateRequest,
    WorkOrderUpdateRequest,
    format_decimal,
)


def escape_like(text: str, escape_char: str = "\\") -> str:
    return (
        text.replace(escape_char, escape_char + escape_char)
        .replace("%", escape_char + "%")
        .replace("_", escape_char + "_")
    )


class WorkOrderService:
    def _recalculate_totals(self, wo: WorkOrder) -> None:
        subtotal_services = Decimal("0.00")
        subtotal_products = Decimal("0.00")
        for item in wo.items:
            if item.item_type == WorkOrderItemType.SERVICE.value:
                subtotal_services += Decimal(item.total_price)
            else:
                subtotal_products += Decimal(item.total_price)

        wo.subtotal_services = subtotal_services
        wo.subtotal_products = subtotal_products
        discount = Decimal(wo.discount or Decimal("0.00"))
        total = (subtotal_services + subtotal_products) - discount
        if total < Decimal("0.00"):
            total = Decimal("0.00")
        wo.total_amount = total

    def _get_next_number(self, db: Session, unit_id: uuid.UUID) -> int:
        db.execute(
            sa.select(Unit.id).where(Unit.id == unit_id).with_for_update()
        )
        query = sa.select(
            sa.func.coalesce(sa.func.max(WorkOrder.number), 0)
        ).where(WorkOrder.unit_id == unit_id)
        current_max = db.execute(query).scalar_one()
        return int(current_max) + 1

    def serialize_work_order(
        self, wo: WorkOrder, is_owner: bool
    ) -> WorkOrderOwnerResponse | WorkOrderEmployeeResponse:
        checklist_dto: WorkOrderChecklistResponse | None = None
        if wo.checklist:
            checklist_dto = WorkOrderChecklistResponse(
                id=wo.checklist.id,
                work_order_id=wo.checklist.work_order_id,
                fuel_level=FuelLevel(wo.checklist.fuel_level)
                if wo.checklist.fuel_level
                else None,
                odometer=wo.checklist.odometer,
                notes=wo.checklist.notes,
                damage_photos=list(getattr(wo.checklist, "damage_photos", None) or []),
                created_at=wo.checklist.created_at,
            )

        client_name = wo.client.full_name if wo.client else "Cliente não identificado"
        client_phone = wo.client.phone if wo.client else None
        vehicle_plate = wo.vehicle.license_plate if wo.vehicle else "S/P"
        vehicle_model = wo.vehicle.model if wo.vehicle else None

        if is_owner:
            owner_items: list[WorkOrderItemOwnerResponse] = []
            total_cost = Decimal("0.00")
            for item in wo.items:
                cost_str = format_decimal(item.cost_price)
                if item.cost_price is not None:
                    total_cost += Decimal(item.cost_price) * Decimal(item.quantity)
                owner_items.append(
                    WorkOrderItemOwnerResponse(
                        id=item.id,
                        work_order_id=item.work_order_id,
                        item_type=WorkOrderItemType(item.item_type),
                        product_id=item.product_id,
                        service_code=item.service_code,
                        name=item.name,
                        quantity=item.quantity,
                        unit_price=format_decimal(item.unit_price) or "0.00",
                        total_price=format_decimal(item.total_price) or "0.00",
                        created_at=item.created_at,
                        cost_price=cost_str,
                    )
                )

            total_amount = Decimal(wo.total_amount)
            total_profit = total_amount - total_cost
            if total_amount > Decimal("0.00"):
                margin_percent = (total_profit / total_amount) * Decimal("100")
            else:
                margin_percent = Decimal("0.00")

            return WorkOrderOwnerResponse(
                id=wo.id,
                unit_id=wo.unit_id,
                number=wo.number,
                client_id=wo.client_id,
                client_name=client_name,
                client_phone=client_phone,
                vehicle_id=wo.vehicle_id,
                vehicle_plate=vehicle_plate,
                vehicle_model=vehicle_model,
                status=WorkOrderStatus(wo.status),
                description=wo.description,
                internal_notes=wo.internal_notes,
                subtotal_services=format_decimal(wo.subtotal_services) or "0.00",
                subtotal_products=format_decimal(wo.subtotal_products) or "0.00",
                discount=format_decimal(wo.discount) or "0.00",
                total_amount=format_decimal(wo.total_amount) or "0.00",
                opened_at=wo.opened_at,
                completed_at=wo.completed_at,
                warranty_days=getattr(wo, "warranty_days", None),
                warranty_expires_at=getattr(wo, "warranty_expires_at", None),
                next_revision_days=getattr(wo, "next_revision_days", None),
                next_revision_date=getattr(wo, "next_revision_date", None),
                next_revision_note=getattr(wo, "next_revision_note", None),
                created_by=wo.created_by,
                assigned_to=wo.assigned_to,
                created_at=wo.created_at,
                items=owner_items,
                checklist=checklist_dto,
                total_cost=format_decimal(total_cost) or "0.00",
                total_profit=format_decimal(total_profit) or "0.00",
                margin_percent=format_decimal(margin_percent) or "0.00",
            )

        employee_items: list[WorkOrderItemEmployeeResponse] = []
        for item in wo.items:
            employee_items.append(
                WorkOrderItemEmployeeResponse(
                    id=item.id,
                    work_order_id=item.work_order_id,
                    item_type=WorkOrderItemType(item.item_type),
                    product_id=item.product_id,
                    service_code=item.service_code,
                    name=item.name,
                    quantity=item.quantity,
                    unit_price=format_decimal(item.unit_price) or "0.00",
                    total_price=format_decimal(item.total_price) or "0.00",
                    created_at=item.created_at,
                )
            )

        return WorkOrderEmployeeResponse(
            id=wo.id,
            unit_id=wo.unit_id,
            number=wo.number,
            client_id=wo.client_id,
            client_name=client_name,
            client_phone=client_phone,
            vehicle_id=wo.vehicle_id,
            vehicle_plate=vehicle_plate,
            vehicle_model=vehicle_model,
            status=WorkOrderStatus(wo.status),
            description=wo.description,
            internal_notes=wo.internal_notes,
            subtotal_services=format_decimal(wo.subtotal_services) or "0.00",
            subtotal_products=format_decimal(wo.subtotal_products) or "0.00",
            discount=format_decimal(wo.discount) or "0.00",
            total_amount=format_decimal(wo.total_amount) or "0.00",
            opened_at=wo.opened_at,
            completed_at=wo.completed_at,
            warranty_days=getattr(wo, "warranty_days", None),
            warranty_expires_at=getattr(wo, "warranty_expires_at", None),
            next_revision_days=getattr(wo, "next_revision_days", None),
            next_revision_date=getattr(wo, "next_revision_date", None),
            next_revision_note=getattr(wo, "next_revision_note", None),
            created_by=wo.created_by,
            assigned_to=wo.assigned_to,
            created_at=wo.created_at,
            items=employee_items,
            checklist=checklist_dto,
        )

    def list_work_orders(
        self,
        db: Session,
        unit_id: uuid.UUID,
        is_owner: bool,
        search: str | None = None,
        status: WorkOrderStatus | None = None,
        client_id: uuid.UUID | None = None,
        vehicle_id: uuid.UUID | None = None,
        page: int = 1,
        page_size: int = 20,
    ) -> tuple[list[WorkOrderOwnerResponse | WorkOrderEmployeeResponse], int]:
        query = (
            sa.select(WorkOrder)
            .join(Client, WorkOrder.client_id == Client.id)
            .join(Vehicle, WorkOrder.vehicle_id == Vehicle.id)
            .where(WorkOrder.unit_id == unit_id)
        )

        if status:
            query = query.where(WorkOrder.status == status.value)
        if client_id:
            query = query.where(WorkOrder.client_id == client_id)
        if vehicle_id:
            query = query.where(WorkOrder.vehicle_id == vehicle_id)

        if search and search.strip():
            clean = search.strip()
            escaped = escape_like(clean)
            like_pattern = f"%{escaped}%"
            conditions = [
                Client.full_name.ilike(like_pattern, escape="\\"),
                Vehicle.license_plate.ilike(like_pattern, escape="\\"),
            ]
            if clean.isdigit():
                conditions.append(WorkOrder.number == int(clean))
            query = query.where(sa.or_(*conditions))

        count_query = sa.select(sa.func.count()).select_from(query.subquery())
        total = db.execute(count_query).scalar_one()

        limit = max(1, min(page_size, 100))
        offset = max(0, (page - 1) * limit)

        query = query.order_by(WorkOrder.created_at.desc()).offset(offset).limit(limit)
        results = db.execute(query).scalars().all()

        items = [self.serialize_work_order(wo, is_owner) for wo in results]
        return items, int(total)

    def get_work_order(
        self,
        db: Session,
        unit_id: uuid.UUID,
        work_order_id: uuid.UUID,
        is_owner: bool,
    ) -> WorkOrderOwnerResponse | WorkOrderEmployeeResponse:
        query = sa.select(WorkOrder).where(
            WorkOrder.unit_id == unit_id, WorkOrder.id == work_order_id
        )
        wo = db.execute(query).scalar_one_or_none()
        if not wo:
            raise AppException(
                status_code=404,
                code="WORK_ORDER_NOT_FOUND",
                message="Ordem de serviço não encontrada.",
            )
        return self.serialize_work_order(wo, is_owner)

    def create_work_order(
        self,
        db: Session,
        unit_id: uuid.UUID,
        payload: WorkOrderCreateRequest,
        actor_user_id: uuid.UUID,
        is_owner: bool,
    ) -> WorkOrderOwnerResponse | WorkOrderEmployeeResponse:
        client = db.execute(
            sa.select(Client).where(Client.id == payload.client_id)
        ).scalar_one_or_none()
        if not client:
            raise AppException(
                status_code=404,
                code="CLIENT_NOT_FOUND",
                message="Cliente não encontrado.",
            )

        vehicle = db.execute(
            sa.select(Vehicle).where(Vehicle.id == payload.vehicle_id)
        ).scalar_one_or_none()
        if not vehicle:
            raise AppException(
                status_code=404,
                code="VEHICLE_NOT_FOUND",
                message="Veículo não encontrado.",
            )

        if vehicle.client_id != client.id:
            raise AppException(
                status_code=400,
                code="VEHICLE_CLIENT_MISMATCH",
                message="O veículo informado não pertence ao cliente selecionado.",
            )

        if payload.assigned_to:
            technician = db.execute(
                sa.select(User).where(User.id == payload.assigned_to)
            ).scalar_one_or_none()
            if not technician or not technician.is_active:
                raise AppException(
                    status_code=404,
                    code="USER_NOT_FOUND",
                    message="Usuário atribuído não encontrado ou inativo.",
                )

        number = self._get_next_number(db, unit_id)

        wo = WorkOrder(
            unit_id=unit_id,
            number=number,
            client_id=payload.client_id,
            vehicle_id=payload.vehicle_id,
            status=WorkOrderStatus.OPEN.value,
            description=payload.description,
            internal_notes=payload.internal_notes,
            created_by=actor_user_id,
            assigned_to=payload.assigned_to,
        )
        db.add(wo)
        db.flush()

        log_audit(
            db,
            user_id=actor_user_id,
            action="WORK_ORDER_CREATED",
            entity_type="work_orders",
            entity_id=wo.id,
            unit_id=unit_id,
            details={
                "number": number,
                "client_id": str(payload.client_id),
                "vehicle_id": str(payload.vehicle_id),
                "status": wo.status,
            },
        )

        db.commit()
        db.refresh(wo)
        return self.serialize_work_order(wo, is_owner)

    def update_work_order(
        self,
        db: Session,
        unit_id: uuid.UUID,
        work_order_id: uuid.UUID,
        payload: WorkOrderUpdateRequest,
        actor_user_id: uuid.UUID,
        is_owner: bool,
    ) -> WorkOrderOwnerResponse | WorkOrderEmployeeResponse:
        query = (
            sa.select(WorkOrder)
            .where(WorkOrder.unit_id == unit_id, WorkOrder.id == work_order_id)
            .with_for_update()
        )
        wo = db.execute(query).scalar_one_or_none()
        if not wo:
            raise AppException(
                status_code=404,
                code="WORK_ORDER_NOT_FOUND",
                message="Ordem de serviço não encontrada.",
            )

        if wo.status in (WorkOrderStatus.COMPLETED.value, WorkOrderStatus.CANCELED.value):
            raise AppException(
                status_code=409,
                code="WORK_ORDER_FINALIZED",
                message="Ordem de serviço finalizada não pode ser editada.",
            )

        if payload.description is not None:
            wo.description = payload.description
        if payload.internal_notes is not None:
            wo.internal_notes = payload.internal_notes
        if payload.assigned_to is not None:
            technician = db.execute(
                sa.select(User).where(User.id == payload.assigned_to)
            ).scalar_one_or_none()
            if not technician or not technician.is_active:
                raise AppException(
                    status_code=404,
                    code="USER_NOT_FOUND",
                    message="Usuário atribuído não encontrado ou inativo.",
                )
            wo.assigned_to = payload.assigned_to

        if payload.discount is not None:
            wo.discount = Decimal(payload.discount)
            self._recalculate_totals(wo)
        if payload.warranty_days is not None:
            wo.warranty_days = payload.warranty_days if payload.warranty_days > 0 else None
        if payload.next_revision_days is not None:
            wo.next_revision_days = payload.next_revision_days if payload.next_revision_days > 0 else None
        if payload.next_revision_note is not None:
            wo.next_revision_note = payload.next_revision_note.strip() or None

        log_audit(
            db,
            user_id=actor_user_id,
            action="WORK_ORDER_UPDATED",
            entity_type="work_orders",
            entity_id=wo.id,
            unit_id=unit_id,
            details={"number": wo.number},
        )

        db.commit()
        db.refresh(wo)
        return self.serialize_work_order(wo, is_owner)

    def update_status(
        self,
        db: Session,
        unit_id: uuid.UUID,
        work_order_id: uuid.UUID,
        payload: WorkOrderStatusUpdateRequest,
        actor_user_id: uuid.UUID,
        is_owner: bool,
    ) -> WorkOrderOwnerResponse | WorkOrderEmployeeResponse:
        query = (
            sa.select(WorkOrder)
            .where(WorkOrder.unit_id == unit_id, WorkOrder.id == work_order_id)
            .with_for_update()
        )
        wo = db.execute(query).scalar_one_or_none()
        if not wo:
            raise AppException(
                status_code=404,
                code="WORK_ORDER_NOT_FOUND",
                message="Ordem de serviço não encontrada.",
            )

        current_status = wo.status
        target_status = payload.status.value

        if current_status == target_status:
            return self.serialize_work_order(wo, is_owner)

        if current_status == WorkOrderStatus.CANCELED.value:
            raise AppException(
                status_code=409,
                code="CANNOT_TRANSITION_CANCELED",
                message="Ordem de serviço cancelada não pode mudar de status.",
            )

        if (
            current_status == WorkOrderStatus.COMPLETED.value
            and target_status != WorkOrderStatus.CANCELED.value
        ):
            raise AppException(
                status_code=409,
                code="CANNOT_REOPEN_COMPLETED",
                message="Ordem de serviço concluída só pode ser cancelada.",
            )

        if target_status == WorkOrderStatus.COMPLETED.value:
            product_items = [
                item
                for item in wo.items
                if item.item_type == WorkOrderItemType.PRODUCT.value
                and item.product_id is not None
            ]

            if product_items:
                contract = service_registry.get(InventoryServiceContract)
                if not contract:
                    raise AppException(
                        status_code=500,
                        code="INVENTORY_CONTRACT_UNAVAILABLE",
                        message="Módulo de estoque não disponível para baixa.",
                    )

                qty_by_prod: dict[uuid.UUID, int] = defaultdict(int)
                for item in product_items:
                    qty_by_prod[item.product_id] += item.quantity  # type: ignore[index]

                deduct_list = list(qty_by_prod.items())
                frozen_costs = contract.deduct_for_work_order(
                    db,
                    unit_id=unit_id,
                    work_order_id=wo.id,
                    items=deduct_list,
                    actor_user_id=actor_user_id,
                )

                for item in product_items:
                    if item.product_id in frozen_costs:
                        item.cost_price = frozen_costs[item.product_id]

            wo.status = WorkOrderStatus.COMPLETED.value
            completed_now = datetime.now(timezone.utc)
            wo.completed_at = completed_now

            if payload.warranty_days is not None:
                wo.warranty_days = payload.warranty_days if payload.warranty_days > 0 else None
            if wo.warranty_days and wo.warranty_days > 0:
                wo.warranty_expires_at = (completed_now + timedelta(days=wo.warranty_days)).date()
            else:
                wo.warranty_expires_at = None

            if payload.next_revision_days is not None:
                wo.next_revision_days = (
                    payload.next_revision_days if payload.next_revision_days > 0 else None
                )
            if payload.next_revision_note is not None:
                wo.next_revision_note = payload.next_revision_note.strip() or None
            if wo.next_revision_days and wo.next_revision_days > 0:
                wo.next_revision_date = (completed_now + timedelta(days=wo.next_revision_days)).date()
            else:
                wo.next_revision_date = None

            event_bus.publish(
                db,
                "work_order.completed",
                {
                    "unit_id": str(unit_id),
                    "work_order_id": str(wo.id),
                    "client_id": str(wo.client_id),
                    "total_amount": str(wo.total_amount),
                    "actor_user_id": str(actor_user_id),
                },
            )

            log_audit(
                db,
                user_id=actor_user_id,
                action="WORK_ORDER_COMPLETED",
                entity_type="work_orders",
                entity_id=wo.id,
                unit_id=unit_id,
                details={"number": wo.number, "total_amount": str(wo.total_amount)},
            )

        elif target_status == WorkOrderStatus.CANCELED.value:
            if current_status == WorkOrderStatus.COMPLETED.value:
                product_items = [
                    item
                    for item in wo.items
                    if item.item_type == WorkOrderItemType.PRODUCT.value
                    and item.product_id is not None
                ]
                if product_items:
                    contract = service_registry.get(InventoryServiceContract)
                    if contract:
                        qty_by_prod = defaultdict(int)
                        for item in product_items:
                            qty_by_prod[item.product_id] += item.quantity  # type: ignore[index]
                        reverse_list = list(qty_by_prod.items())
                        contract.reverse_for_work_order(
                            db,
                            unit_id=unit_id,
                            work_order_id=wo.id,
                            items=reverse_list,
                            actor_user_id=actor_user_id,
                        )

                event_bus.publish(
                    db,
                    "work_order.canceled",
                    {
                        "unit_id": str(unit_id),
                        "work_order_id": str(wo.id),
                        "client_id": str(wo.client_id),
                        "actor_user_id": str(actor_user_id),
                    },
                )

            wo.status = WorkOrderStatus.CANCELED.value
            if payload.cancellation_reason:
                notes = wo.internal_notes or ""
                reason_str = f"[Cancelamento]: {payload.cancellation_reason.strip()}"
                wo.internal_notes = f"{notes}\n{reason_str}".strip()

            log_audit(
                db,
                user_id=actor_user_id,
                action="WORK_ORDER_CANCELED",
                entity_type="work_orders",
                entity_id=wo.id,
                unit_id=unit_id,
                details={
                    "number": wo.number,
                    "reason": payload.cancellation_reason,
                    "previous_status": current_status,
                },
            )
        else:
            wo.status = target_status
            log_audit(
                db,
                user_id=actor_user_id,
                action="WORK_ORDER_STATUS_CHANGED",
                entity_type="work_orders",
                entity_id=wo.id,
                unit_id=unit_id,
                details={"number": wo.number, "from": current_status, "to": target_status},
            )

        db.commit()
        db.refresh(wo)
        return self.serialize_work_order(wo, is_owner)

    def add_item(
        self,
        db: Session,
        unit_id: uuid.UUID,
        work_order_id: uuid.UUID,
        payload: WorkOrderItemCreateRequest,
        actor_user_id: uuid.UUID,
        is_owner: bool,
    ) -> WorkOrderOwnerResponse | WorkOrderEmployeeResponse:
        query = (
            sa.select(WorkOrder)
            .where(WorkOrder.unit_id == unit_id, WorkOrder.id == work_order_id)
            .with_for_update()
        )
        wo = db.execute(query).scalar_one_or_none()
        if not wo:
            raise AppException(
                status_code=404,
                code="WORK_ORDER_NOT_FOUND",
                message="Ordem de serviço não encontrada.",
            )

        if wo.status in (WorkOrderStatus.COMPLETED.value, WorkOrderStatus.CANCELED.value):
            raise AppException(
                status_code=409,
                code="WORK_ORDER_FINALIZED",
                message="Não é possível adicionar itens a uma OS finalizada.",
            )

        item_cost_price: Decimal | None = None
        item_name = (payload.name or "").strip()

        if payload.item_type == WorkOrderItemType.PRODUCT:
            if not payload.product_id:
                raise AppException(
                    status_code=400,
                    code="PRODUCT_ID_REQUIRED",
                    message="ID do produto é obrigatório para itens do tipo PRODUCT.",
                )
            contract = service_registry.get(InventoryServiceContract)
            if contract:
                snapshot = contract.get_product_snapshot(db, unit_id, payload.product_id)
                if not snapshot or not snapshot.is_active:
                    raise AppException(
                        status_code=404,
                        code="PRODUCT_NOT_FOUND",
                        message="Produto não encontrado ou inativo nesta unidade.",
                    )
                item_cost_price = snapshot.cost_price
                if not item_name:
                    item_name = snapshot.name

        if len(item_name) < 2:
            raise AppException(
                status_code=400,
                code="INVALID_ITEM_NAME",
                message="Nome ou descrição do item deve ter ao menos 2 caracteres.",
            )

        unit_price = Decimal(payload.unit_price)
        quantity = payload.quantity
        total_price = unit_price * Decimal(quantity)
        service_code = (
            payload.service_code.strip() or None
            if payload.item_type == WorkOrderItemType.SERVICE and payload.service_code
            else None
        )

        item = WorkOrderItem(
            work_order_id=wo.id,
            item_type=payload.item_type.value,
            product_id=payload.product_id,
            service_code=service_code,
            name=item_name,
            quantity=quantity,
            unit_price=unit_price,
            total_price=total_price,
            cost_price=item_cost_price,
        )
        wo.items.append(item)
        db.flush()

        self._recalculate_totals(wo)

        log_audit(
            db,
            user_id=actor_user_id,
            action="WORK_ORDER_ITEM_ADDED",
            entity_type="work_orders",
            entity_id=wo.id,
            unit_id=unit_id,
            details={
                "number": wo.number,
                "item_id": str(item.id),
                "name": item.name,
                "item_type": item.item_type,
            },
        )

        db.commit()
        db.refresh(wo)
        return self.serialize_work_order(wo, is_owner)

    def remove_item(
        self,
        db: Session,
        unit_id: uuid.UUID,
        work_order_id: uuid.UUID,
        item_id: uuid.UUID,
        actor_user_id: uuid.UUID,
        is_owner: bool,
    ) -> WorkOrderOwnerResponse | WorkOrderEmployeeResponse:
        query = (
            sa.select(WorkOrder)
            .where(WorkOrder.unit_id == unit_id, WorkOrder.id == work_order_id)
            .with_for_update()
        )
        wo = db.execute(query).scalar_one_or_none()
        if not wo:
            raise AppException(
                status_code=404,
                code="WORK_ORDER_NOT_FOUND",
                message="Ordem de serviço não encontrada.",
            )

        if wo.status in (WorkOrderStatus.COMPLETED.value, WorkOrderStatus.CANCELED.value):
            raise AppException(
                status_code=409,
                code="WORK_ORDER_FINALIZED",
                message="Não é possível remover itens de uma OS finalizada.",
            )

        item_to_remove = next((i for i in wo.items if i.id == item_id), None)
        if not item_to_remove:
            raise AppException(
                status_code=404,
                code="ITEM_NOT_FOUND",
                message="Item da ordem de serviço não encontrado.",
            )

        wo.items.remove(item_to_remove)
        db.delete(item_to_remove)
        db.flush()

        self._recalculate_totals(wo)

        log_audit(
            db,
            user_id=actor_user_id,
            action="WORK_ORDER_ITEM_REMOVED",
            entity_type="work_orders",
            entity_id=wo.id,
            unit_id=unit_id,
            details={"number": wo.number, "item_id": str(item_id)},
        )

        db.commit()
        db.refresh(wo)
        return self.serialize_work_order(wo, is_owner)

    def get_checklist(
        self,
        db: Session,
        unit_id: uuid.UUID,
        work_order_id: uuid.UUID,
    ) -> WorkOrderChecklistResponse:
        query = sa.select(WorkOrder).where(
            WorkOrder.unit_id == unit_id, WorkOrder.id == work_order_id
        )
        wo = db.execute(query).scalar_one_or_none()
        if not wo:
            raise AppException(
                status_code=404,
                code="WORK_ORDER_NOT_FOUND",
                message="Ordem de serviço não encontrada.",
            )
        if not wo.checklist:
            raise AppException(
                status_code=404,
                code="CHECKLIST_NOT_FOUND",
                message="Checklist de entrada não cadastrado para esta OS.",
            )

        return WorkOrderChecklistResponse(
            id=wo.checklist.id,
            work_order_id=wo.checklist.work_order_id,
            fuel_level=FuelLevel(wo.checklist.fuel_level)
            if wo.checklist.fuel_level
            else None,
            odometer=wo.checklist.odometer,
            notes=wo.checklist.notes,
            created_at=wo.checklist.created_at,
        )

    def save_checklist(
        self,
        db: Session,
        unit_id: uuid.UUID,
        work_order_id: uuid.UUID,
        payload: WorkOrderChecklistSaveRequest,
        actor_user_id: uuid.UUID,
    ) -> WorkOrderChecklistResponse:
        query = (
            sa.select(WorkOrder)
            .where(WorkOrder.unit_id == unit_id, WorkOrder.id == work_order_id)
            .with_for_update()
        )
        wo = db.execute(query).scalar_one_or_none()
        if not wo:
            raise AppException(
                status_code=404,
                code="WORK_ORDER_NOT_FOUND",
                message="Ordem de serviço não encontrada.",
            )

        fuel_val = payload.fuel_level.value if payload.fuel_level else None
        if wo.checklist:
            wo.checklist.fuel_level = fuel_val
            wo.checklist.odometer = payload.odometer
            wo.checklist.notes = payload.notes
            if payload.damage_photos is not None:
                wo.checklist.damage_photos = payload.damage_photos
            checklist = wo.checklist
        else:
            checklist = WorkOrderChecklist(
                work_order_id=wo.id,
                fuel_level=fuel_val,
                odometer=payload.odometer,
                notes=payload.notes,
                damage_photos=payload.damage_photos or [],
            )
            db.add(checklist)

        log_audit(
            db,
            user_id=actor_user_id,
            action="WORK_ORDER_CHECKLIST_SAVED",
            entity_type="work_orders",
            entity_id=wo.id,
            unit_id=unit_id,
            details={"number": wo.number},
        )

        db.commit()
        db.refresh(checklist)

        return WorkOrderChecklistResponse(
            id=checklist.id,
            work_order_id=checklist.work_order_id,
            fuel_level=FuelLevel(checklist.fuel_level) if checklist.fuel_level else None,
            odometer=checklist.odometer,
            notes=checklist.notes,
            damage_photos=list(getattr(checklist, "damage_photos", None) or []),
            created_at=checklist.created_at,
        )

    # Implementação do Contrato WorkOrderServiceContract
    def create_from_quote(
        self,
        db: Session,
        unit_id: uuid.UUID,
        client_id: uuid.UUID,
        vehicle_id: uuid.UUID,
        description: str,
        items: list[dict[str, object]],
        created_by: uuid.UUID,
        discount: Decimal = Decimal("0.00"),
    ) -> uuid.UUID:
        number = self._get_next_number(db, unit_id)

        wo = WorkOrder(
            unit_id=unit_id,
            number=number,
            client_id=client_id,
            vehicle_id=vehicle_id,
            status=WorkOrderStatus.OPEN.value,
            description=description,
            discount=discount,
            created_by=created_by,
        )
        db.add(wo)
        db.flush()

        for item_data in items:
            item_type = str(item_data.get("item_type", WorkOrderItemType.SERVICE.value))
            name = str(item_data.get("name", ""))
            quantity = int(item_data.get("quantity", 1))  # type: ignore[arg-type]
            unit_price = Decimal(str(item_data.get("unit_price", "0.00")))
            total_price = unit_price * Decimal(quantity)
            raw_prod_id = item_data.get("product_id")
            product_id = (
                uuid.UUID(str(raw_prod_id))
                if raw_prod_id and str(raw_prod_id) != "None"
                else None
            )

            raw_service_code = item_data.get("service_code")
            service_code = (
                str(raw_service_code).strip() or None
                if raw_service_code
                and str(raw_service_code) != "None"
                and item_type == WorkOrderItemType.SERVICE.value
                else None
            )

            wo_item = WorkOrderItem(
                work_order_id=wo.id,
                item_type=item_type,
                product_id=product_id,
                service_code=service_code,
                name=name,
                quantity=quantity,
                unit_price=unit_price,
                total_price=total_price,
            )
            wo.items.append(wo_item)

        db.flush()
        self._recalculate_totals(wo)

        log_audit(
            db,
            user_id=created_by,
            action="WORK_ORDER_CONVERTED_FROM_QUOTE",
            entity_type="work_orders",
            entity_id=wo.id,
            unit_id=unit_id,
            details={"number": number},
        )

        db.commit()
        return wo.id

    def create_from_schedule(
        self,
        db: Session,
        unit_id: uuid.UUID,
        client_id: uuid.UUID,
        vehicle_id: uuid.UUID,
        description: str,
        created_by: uuid.UUID,
    ) -> tuple[uuid.UUID, int]:
        number = self._get_next_number(db, unit_id)

        wo = WorkOrder(
            unit_id=unit_id,
            number=number,
            client_id=client_id,
            vehicle_id=vehicle_id,
            status=WorkOrderStatus.OPEN.value,
            description=description,
            internal_notes="Convertido a partir de agendamento",
            created_by=created_by,
        )
        db.add(wo)
        db.flush()

        # Item inicial de serviço
        wo_item = WorkOrderItem(
            work_order_id=wo.id,
            item_type=WorkOrderItemType.SERVICE.value,
            name=description,
            quantity=1,
            unit_price=Decimal("0.00"),
            total_price=Decimal("0.00"),
        )
        wo.items.append(wo_item)
        db.flush()
        self._recalculate_totals(wo)

        log_audit(
            db,
            user_id=created_by,
            action="WORK_ORDER_CONVERTED_FROM_SCHEDULE",
            entity_type="work_orders",
            entity_id=wo.id,
            unit_id=unit_id,
            details={"number": number},
        )

        db.commit()
        return wo.id, number

    def get_summary(
        self,
        db: Session,
        unit_id: uuid.UUID,
        work_order_id: uuid.UUID,
    ) -> WorkOrderSummary | None:
        query = sa.select(WorkOrder).where(
            WorkOrder.unit_id == unit_id, WorkOrder.id == work_order_id
        )
        wo = db.execute(query).scalar_one_or_none()
        if not wo:
            return None
        return WorkOrderSummary(
            id=wo.id,
            unit_id=wo.unit_id,
            number=wo.number,
            client_id=wo.client_id,
            client_name=wo.client.full_name if wo.client else "",
            client_phone=wo.client.phone if wo.client else None,
            vehicle_plate=wo.vehicle.license_plate if wo.vehicle else "",
            vehicle_model=wo.vehicle.model if wo.vehicle else None,
            status=wo.status,
            total_amount=wo.total_amount,
            description=wo.description,
        )

    def get_fiscal_snapshot(
        self,
        db: Session,
        unit_id: uuid.UUID,
        work_order_id: uuid.UUID,
    ) -> WorkOrderFiscalSnapshot | None:
        query = sa.select(WorkOrder).where(
            WorkOrder.unit_id == unit_id, WorkOrder.id == work_order_id
        )
        wo = db.execute(query).scalar_one_or_none()
        if not wo:
            return None

        items = [
            WorkOrderFiscalItemSnapshot(
                id=item.id,
                item_type=item.item_type,
                product_id=item.product_id,
                service_code=item.service_code,
                name=item.name,
                quantity=item.quantity,
                unit_price=Decimal(item.unit_price),
                total_price=Decimal(item.total_price),
            )
            for item in wo.items
        ]

        return WorkOrderFiscalSnapshot(
            id=wo.id,
            unit_id=wo.unit_id,
            number=wo.number,
            status=wo.status,
            description=wo.description,
            client_id=wo.client_id,
            client_name=wo.client.full_name if wo.client else "",
            client_cpf_cnpj=wo.client.cpf_cnpj if wo.client else None,
            client_phone=wo.client.phone if wo.client else None,
            client_address=getattr(wo.client, "address", None) if wo.client else None,
            vehicle_id=wo.vehicle_id,
            vehicle_plate=wo.vehicle.license_plate if wo.vehicle else "",
            vehicle_brand=wo.vehicle.brand if wo.vehicle else None,
            vehicle_model=wo.vehicle.model if wo.vehicle else None,
            subtotal_services=Decimal(wo.subtotal_services),
            subtotal_products=Decimal(wo.subtotal_products),
            discount=Decimal(wo.discount),
            total_amount=Decimal(wo.total_amount),
            opened_at=wo.opened_at,
            completed_at=wo.completed_at,
            items=items,
        )


work_order_service = WorkOrderService()
