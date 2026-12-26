"""Allow the application role to delete tags and cascade their assignments."""

from alembic import op

revision = "0013"
down_revision = "0012"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("GRANT DELETE ON salvalor.tags TO salvalor_app")


def downgrade() -> None:
    op.execute("REVOKE DELETE ON salvalor.tags FROM salvalor_app")
