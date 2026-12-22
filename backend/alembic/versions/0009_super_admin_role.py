"""Add SUPER_ADMIN role hierarchy and promote initial super admin

Revision ID: 0009_super_admin_role
Revises: 0008_google_auth_allowlist
Create Date: 2026-12-22 13:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0009_super_admin_role"
down_revision: Union[str, None] = "0008_google_auth_allowlist"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.drop_constraint("ck_users_employee_unit", "users", type_="check")
    op.create_check_constraint(
        "ck_users_employee_unit",
        "users",
        "(role IN ('SUPER_ADMIN', 'OWNER')) OR (role = 'EMPLOYEE' AND unit_id IS NOT NULL)",
    )
    op.execute(
        sa.text(
            """
            UPDATE users
            SET role = 'SUPER_ADMIN', unit_id = NULL, is_active = true
            WHERE lower(email) = 'mateusgregorio178@gmail.com'
            """
        )
    )


def downgrade() -> None:
    op.execute(
        sa.text(
            """
            UPDATE users
            SET role = 'OWNER'
            WHERE role = 'SUPER_ADMIN'
            """
        )
    )
    op.drop_constraint("ck_users_employee_unit", "users", type_="check")
    op.create_check_constraint(
        "ck_users_employee_unit",
        "users",
        "(role = 'OWNER') OR (role = 'EMPLOYEE' AND unit_id IS NOT NULL)",
    )
