"""Add product photo_url and compatible_motorcycles columns.

Revision ID: 0011_product_photo_and_moto_compat
Revises: 0010_production_enhancements
Create Date: 2026-12-23 00:45:00.000000
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0011_product_photo_and_moto_compat"
down_revision: Union[str, None] = "0010_production_enhancements"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "products",
        sa.Column("photo_url", sa.Text(), nullable=True),
    )
    op.add_column(
        "products",
        sa.Column(
            "compatible_motorcycles",
            sa.JSON(),
            nullable=True,
            server_default=sa.text("'[]'"),
        ),
    )


def downgrade() -> None:
    op.drop_column("products", "compatible_motorcycles")
    op.drop_column("products", "photo_url")
