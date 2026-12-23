"""Add warranty, next revision reminder and checklist damage photos to work orders.

Revision ID: 0013_wo_warranty_revision_photos
Revises: 0012_schedule_pickup_mode
Create Date: 2026-12-23 01:05:00.000000
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0013_wo_warranty_revision_photos"
down_revision: Union[str, None] = "0012_schedule_pickup_mode"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("work_orders", sa.Column("warranty_days", sa.Integer(), nullable=True))
    op.add_column("work_orders", sa.Column("warranty_expires_at", sa.Date(), nullable=True))
    op.add_column("work_orders", sa.Column("next_revision_days", sa.Integer(), nullable=True))
    op.add_column("work_orders", sa.Column("next_revision_date", sa.Date(), nullable=True))
    op.add_column(
        "work_orders",
        sa.Column("next_revision_note", sa.String(length=255), nullable=True),
    )
    op.add_column(
        "work_order_checklists",
        sa.Column(
            "damage_photos",
            sa.JSON(),
            nullable=True,
            server_default=sa.text("'[]'"),
        ),
    )


def downgrade() -> None:
    op.drop_column("work_order_checklists", "damage_photos")
    op.drop_column("work_orders", "next_revision_note")
    op.drop_column("work_orders", "next_revision_date")
    op.drop_column("work_orders", "next_revision_days")
    op.drop_column("work_orders", "warranty_expires_at")
    op.drop_column("work_orders", "warranty_days")
