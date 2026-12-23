"""Add pickup_mode and pickup_address to schedules table.

Revision ID: 0012_schedule_pickup_mode
Revises: 0011_product_photo_and_moto_compat
Create Date: 2026-12-23 00:55:00.000000
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0012_schedule_pickup_mode"
down_revision: Union[str, None] = "0011_product_photo_and_moto_compat"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "schedules",
        sa.Column(
            "pickup_mode",
            sa.String(length=30),
            nullable=False,
            server_default=sa.text("'CLIENT_BRINGS'"),
        ),
    )
    op.add_column(
        "schedules",
        sa.Column("pickup_address", sa.String(length=255), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("schedules", "pickup_address")
    op.drop_column("schedules", "pickup_mode")
