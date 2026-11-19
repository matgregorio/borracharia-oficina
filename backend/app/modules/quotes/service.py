from decimal import Decimal
import uuid
import sqlalchemy as sa
from sqlalchemy.orm import Session

from app.core.audit.service import log_audit
from app.core.contracts import service_registry
from app.core.contracts.quotes import QuoteItemSummary, QuoteServiceContract, QuoteSummary
from app.core.contracts.work_orders import WorkOrderServiceContract
from app.core.exceptions import AppException
from app.core.clients.models import Client
from app.core.units.models import Unit
from app.core.vehicles.models import Vehicle
from app.modules.quotes.models import Quote, QuoteItem, QuoteStatus
from app.modules.quotes.schemas import (
    QuoteCreateRequest,
    QuoteItemResponse,
    QuoteResponse,
    QuoteUpdateRequest,
    format_decimal,
)
from app.modules.work_orders.models import WorkOrder, WorkOrderItemType
from app.modules.work_orders.schemas import WorkOrderEmployeeResponse, WorkOrderOwnerResponse
from app.modules.work_orders.service import work_order_service


def escape_like(text: str, escape_char: str = "\\") -> str:
    return (
        text.replace(escape_char, escape_char + escape_char)
        .replace("%", escape_char + "%")
        .replace("_", escape_char + "_")
    )


class QuoteService:
    def _recalculate_totals(self, quote: Quote) -> None:
        subtotal_services = Decimal("0.00")
        subtotal_products = Decimal("0.00")
        for item in quote.items:
            if item.item_type == WorkOrderItemType.SERVICE.value:
                subtotal_services += Decimal(item.total_price)
            else:
                subtotal_products += Decimal(item.total_price)

        quote.subtotal_services = subtotal_services
        quote.subtotal_products = subtotal_products
        discount = Decimal(quote.discount or Decimal("0.00"))
        total = (subtotal_services + subtotal_products) - discount
        if total < Decimal("0.00"):
            total = Decimal("0.00")
        quote.total_amount = total

    def _get_next_number(self, db: Session, unit_id: uuid.UUID) -> int:
        db.execute(
            sa.select(Unit.id).where(Unit.id == unit_id).with_for_update()
        )
        query = sa.select(
            sa.func.coalesce(sa.func.max(Quote.number), 0)
        ).where(Quote.unit_id == unit_id)
        current_max = db.execute(query).scalar_one()
        return int(current_max) + 1

    def serialize_quote(self, quote: Quote) -> QuoteResponse:
        items_dto = [
            QuoteItemResponse(
                id=item.id,
                quote_id=item.quote_id,
                item_type=WorkOrderItemType(item.item_type),
                product_id=item.product_id,
                name=item.name,
                quantity=item.quantity,
                unit_price=format_decimal(item.unit_price) or "0.00",
                total_price=format_decimal(item.total_price) or "0.00",
            )
            for item in quote.items
        ]

        return QuoteResponse(
            id=quote.id,
            unit_id=quote.unit_id,
            number=quote.number,
            client_id=quote.client_id,
            client_name=quote.client.full_name if quote.client else "Cliente não identificado",
            client_phone=quote.client.phone if quote.client else None,
            vehicle_id=quote.vehicle_id,
            vehicle_plate=quote.vehicle.license_plate if quote.vehicle else "S/P",
            vehicle_model=quote.vehicle.model if quote.vehicle else None,
            status=QuoteStatus(quote.status),
            description=quote.description,
            subtotal_services=format_decimal(quote.subtotal_services) or "0.00",
            subtotal_products=format_decimal(quote.subtotal_products) or "0.00",
            discount=format_decimal(quote.discount) or "0.00",
            total_amount=format_decimal(quote.total_amount) or "0.00",
            valid_until=quote.valid_until,
            converted_work_order_id=quote.converted_work_order_id,
            created_at=quote.created_at,
            items=items_dto,
        )

    def list_quotes(
        self,
        db: Session,
        unit_id: uuid.UUID,
        search: str | None = None,
        status: QuoteStatus | None = None,
        client_id: uuid.UUID | None = None,
        vehicle_id: uuid.UUID | None = None,
        page: int = 1,
        page_size: int = 20,
    ) -> tuple[list[QuoteResponse], int]:
        query = (
            sa.select(Quote)
            .join(Client, Quote.client_id == Client.id)
            .join(Vehicle, Quote.vehicle_id == Vehicle.id)
            .where(Quote.unit_id == unit_id)
        )

        if status:
            query = query.where(Quote.status == status.value)
        if client_id:
            query = query.where(Quote.client_id == client_id)
        if vehicle_id:
            query = query.where(Quote.vehicle_id == vehicle_id)

        if search and search.strip():
            clean = search.strip()
            escaped = escape_like(clean)
            like_pattern = f"%{escaped}%"
            conditions = [
                Client.full_name.ilike(like_pattern, escape="\\"),
                Vehicle.license_plate.ilike(like_pattern, escape="\\"),
            ]
            if clean.isdigit():
                conditions.append(Quote.number == int(clean))
            query = query.where(sa.or_(*conditions))

        count_query = sa.select(sa.func.count()).select_from(query.subquery())
        total = db.execute(count_query).scalar_one()

        limit = max(1, min(page_size, 100))
        offset = max(0, (page - 1) * limit)

        query = query.order_by(Quote.created_at.desc()).offset(offset).limit(limit)
        results = db.execute(query).scalars().all()

        return [self.serialize_quote(q) for q in results], int(total)

    def get_quote(
        self,
        db: Session,
        unit_id: uuid.UUID,
        quote_id: uuid.UUID,
    ) -> QuoteResponse:
        query = sa.select(Quote).where(
            Quote.unit_id == unit_id, Quote.id == quote_id
        )
        quote = db.execute(query).scalar_one_or_none()
        if not quote:
            raise AppException(
                status_code=404,
                code="QUOTE_NOT_FOUND",
                message="Orçamento não encontrado.",
            )
        return self.serialize_quote(quote)

    def create_quote(
        self,
        db: Session,
        unit_id: uuid.UUID,
        payload: QuoteCreateRequest,
        actor_user_id: uuid.UUID,
    ) -> QuoteResponse:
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

        number = self._get_next_number(db, unit_id)

        quote = Quote(
            unit_id=unit_id,
            number=number,
            client_id=payload.client_id,
            vehicle_id=payload.vehicle_id,
            status=QuoteStatus.OPEN.value,
            description=payload.description,
            valid_until=payload.valid_until,
            discount=Decimal(payload.discount or "0.00"),
            created_by=actor_user_id,
        )
        db.add(quote)
        db.flush()

        for item_data in payload.items:
            unit_price = Decimal(item_data.unit_price)
            qty = item_data.quantity
            total_price = unit_price * Decimal(qty)
            item = QuoteItem(
                quote_id=quote.id,
                item_type=item_data.item_type.value,
                product_id=item_data.product_id,
                name=item_data.name,
                quantity=qty,
                unit_price=unit_price,
                total_price=total_price,
            )
            quote.items.append(item)

        db.flush()
        self._recalculate_totals(quote)

        log_audit(
            db,
            user_id=actor_user_id,
            action="QUOTE_CREATED",
            entity_type="quotes",
            entity_id=quote.id,
            unit_id=unit_id,
            details={"number": number},
        )

        db.commit()
        db.refresh(quote)
        return self.serialize_quote(quote)

    def update_quote(
        self,
        db: Session,
        unit_id: uuid.UUID,
        quote_id: uuid.UUID,
        payload: QuoteUpdateRequest,
        actor_user_id: uuid.UUID,
    ) -> QuoteResponse:
        query = (
            sa.select(Quote)
            .where(Quote.unit_id == unit_id, Quote.id == quote_id)
            .with_for_update()
        )
        quote = db.execute(query).scalar_one_or_none()
        if not quote:
            raise AppException(
                status_code=404,
                code="QUOTE_NOT_FOUND",
                message="Orçamento não encontrado.",
            )

        if quote.status == QuoteStatus.CONVERTED.value:
            raise AppException(
                status_code=409,
                code="QUOTE_ALREADY_CONVERTED",
                message="Orçamento já convertido em OS não pode ser alterado.",
            )

        if payload.description is not None:
            quote.description = payload.description
        if payload.status is not None:
            quote.status = payload.status.value
        if payload.valid_until is not None:
            quote.valid_until = payload.valid_until
        if payload.discount is not None:
            quote.discount = Decimal(payload.discount)
            self._recalculate_totals(quote)

        log_audit(
            db,
            user_id=actor_user_id,
            action="QUOTE_UPDATED",
            entity_type="quotes",
            entity_id=quote.id,
            unit_id=unit_id,
            details={"number": quote.number, "status": quote.status},
        )

        db.commit()
        db.refresh(quote)
        return self.serialize_quote(quote)

    def convert_to_work_order(
        self,
        db: Session,
        unit_id: uuid.UUID,
        quote_id: uuid.UUID,
        actor_user_id: uuid.UUID,
        is_owner: bool,
    ) -> WorkOrderOwnerResponse | WorkOrderEmployeeResponse:
        query = (
            sa.select(Quote)
            .where(Quote.unit_id == unit_id, Quote.id == quote_id)
            .with_for_update()
        )
        quote = db.execute(query).scalar_one_or_none()
        if not quote:
            raise AppException(
                status_code=404,
                code="QUOTE_NOT_FOUND",
                message="Orçamento não encontrado.",
            )

        if quote.status == QuoteStatus.CONVERTED.value or quote.converted_work_order_id:
            raise AppException(
                status_code=409,
                code="QUOTE_ALREADY_CONVERTED",
                message="Este orçamento já foi convertido em Ordem de Serviço.",
            )

        contract = service_registry.get(WorkOrderServiceContract)
        if not contract:
            raise AppException(
                status_code=500,
                code="WORK_ORDER_CONTRACT_UNAVAILABLE",
                message="Módulo de ordens de serviço indisponível para conversão.",
            )

        items_payload = [
            {
                "item_type": item.item_type,
                "product_id": str(item.product_id) if item.product_id else None,
                "name": item.name,
                "quantity": item.quantity,
                "unit_price": str(item.unit_price),
            }
            for item in quote.items
        ]

        desc = f"Convertido do Orçamento #{quote.number:04d}: {quote.description}"
        wo_id = contract.create_from_quote(
            db=db,
            unit_id=unit_id,
            client_id=quote.client_id,
            vehicle_id=quote.vehicle_id,
            description=desc,
            items=items_payload,
            created_by=actor_user_id,
            discount=quote.discount,
        )

        quote.status = QuoteStatus.CONVERTED.value
        quote.converted_work_order_id = wo_id

        log_audit(
            db,
            user_id=actor_user_id,
            action="QUOTE_CONVERTED",
            entity_type="quotes",
            entity_id=quote.id,
            unit_id=unit_id,
            details={"quote_number": quote.number, "work_order_id": str(wo_id)},
        )

        db.commit()

        # Retorna a OS criada formatada
        wo = db.execute(
            sa.select(WorkOrder).where(WorkOrder.id == wo_id)
        ).scalar_one()
        return work_order_service.serialize_work_order(wo, is_owner)

    # Implementação do Contrato QuoteServiceContract
    def get_summary(
        self,
        db: Session,
        unit_id: uuid.UUID,
        quote_id: uuid.UUID,
    ) -> QuoteSummary | None:
        query = sa.select(Quote).where(
            Quote.unit_id == unit_id, Quote.id == quote_id
        )
        quote = db.execute(query).scalar_one_or_none()
        if not quote:
            return None

        items_summary = [
            QuoteItemSummary(
                item_type=item.item_type,
                name=item.name,
                quantity=item.quantity,
                unit_price=item.unit_price,
                total_price=item.total_price,
            )
            for item in quote.items
        ]

        return QuoteSummary(
            id=quote.id,
            unit_id=quote.unit_id,
            number=quote.number,
            client_id=quote.client_id,
            client_name=quote.client.full_name if quote.client else "",
            client_phone=quote.client.phone if quote.client else None,
            vehicle_plate=quote.vehicle.license_plate if quote.vehicle else "",
            vehicle_model=quote.vehicle.model if quote.vehicle else None,
            status=quote.status,
            total_amount=quote.total_amount,
            valid_until=quote.valid_until,
            items=items_summary,
        )


quote_service = QuoteService()
