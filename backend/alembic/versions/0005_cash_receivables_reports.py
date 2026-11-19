"""Cash register, receivables, receipts, and reports modules tables

Revision ID: 0005_cash_receivables_reports
Revises: 0004_work_orders_quotes_whatsapp
Create Date: 2026-11-17 21:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0005_cash_receivables_reports"
down_revision: Union[str, None] = "0004_work_orders_quotes_whatsapp"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. cash_registers
    op.create_table(
        "cash_registers",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "unit_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("units.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="OPEN"),
        sa.Column("opened_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("closed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "opened_by",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column(
            "closed_by",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("opening_balance", sa.Numeric(precision=12, scale=2), nullable=False, server_default="0.00"),
        sa.Column("closing_balance", sa.Numeric(precision=12, scale=2), nullable=True),
        sa.Column("total_inflows", sa.Numeric(precision=12, scale=2), nullable=False, server_default="0.00"),
        sa.Column("total_outflows", sa.Numeric(precision=12, scale=2), nullable=False, server_default="0.00"),
        sa.Column("expected_balance", sa.Numeric(precision=12, scale=2), nullable=False, server_default="0.00"),
        sa.Column("difference", sa.Numeric(precision=12, scale=2), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.CheckConstraint("opening_balance >= 0", name="chk_cash_register_opening_balance"),
    )
    op.create_index("ix_cash_registers_unit_id", "cash_registers", ["unit_id"])
    op.create_index("ix_cash_registers_status", "cash_registers", ["status"])
    op.create_index(
        "uq_cash_register_open_per_unit",
        "cash_registers",
        ["unit_id"],
        unique=True,
        postgresql_where=sa.text("status = 'OPEN'"),
    )

    # 2. cash_movements
    op.create_table(
        "cash_movements",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "cash_register_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("cash_registers.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "unit_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("units.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("movement_type", sa.String(length=20), nullable=False),
        sa.Column("category", sa.String(length=40), nullable=False),
        sa.Column("payment_method", sa.String(length=30), nullable=False),
        sa.Column("amount", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("description", sa.String(length=255), nullable=False),
        sa.Column("reference_type", sa.String(length=30), nullable=True),
        sa.Column("reference_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column(
            "created_by",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("amount > 0", name="chk_cash_movement_amount"),
    )
    op.create_index("ix_cash_movements_cash_register_id", "cash_movements", ["cash_register_id"])
    op.create_index("ix_cash_movements_unit_id", "cash_movements", ["unit_id"])
    op.create_index("ix_cash_movements_reference_id", "cash_movements", ["reference_id"])

    # 3. receivables
    op.create_table(
        "receivables",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "unit_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("units.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column(
            "client_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("clients.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column(
            "work_order_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("work_orders.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="PENDING"),
        sa.Column("original_amount", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("current_balance", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("due_date", sa.Date(), nullable=False),
        sa.Column("description", sa.String(length=255), nullable=False),
        sa.Column(
            "approved_by",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column(
            "created_by",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("original_amount > 0", name="chk_receivable_original_amount"),
        sa.CheckConstraint("current_balance >= 0", name="chk_receivable_current_balance"),
    )
    op.create_index("ix_receivables_unit_id", "receivables", ["unit_id"])
    op.create_index("ix_receivables_client_id", "receivables", ["client_id"])
    op.create_index("ix_receivables_work_order_id", "receivables", ["work_order_id"])
    op.create_index("ix_receivables_status", "receivables", ["status"])
    op.create_index("ix_receivables_due_date", "receivables", ["due_date"])

    # 4. receivable_payments
    op.create_table(
        "receivable_payments",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "receivable_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("receivables.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("amount", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("payment_method", sa.String(length=30), nullable=False),
        sa.Column("payment_date", sa.Date(), nullable=False, server_default=sa.func.current_date()),
        sa.Column(
            "cash_movement_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("cash_movements.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column(
            "created_by",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("amount > 0", name="chk_receivable_payment_amount"),
    )
    op.create_index("ix_receivable_payments_receivable_id", "receivable_payments", ["receivable_id"])


def downgrade() -> None:
    op.drop_table("receivable_payments")
    op.drop_table("receivables")
    op.drop_table("cash_movements")
    op.drop_index("uq_cash_register_open_per_unit", table_name="cash_registers")
    op.drop_table("cash_registers")
