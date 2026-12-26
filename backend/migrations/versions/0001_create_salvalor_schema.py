"""Create the initial SalValor schema and application tables."""

from alembic import op

from migrations.initial_schema import create_tables

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("CREATE SCHEMA salvalor")
    op.execute("GRANT USAGE ON SCHEMA salvalor TO salvalor_app")
    create_tables()


def downgrade() -> None:
    op.execute("DROP TABLE IF EXISTS salvalor.refunds")
    op.execute("DROP TABLE IF EXISTS salvalor.transactions")
    op.execute("DROP FUNCTION IF EXISTS salvalor.validate_refund()")
    op.execute("DROP TABLE IF EXISTS salvalor.categories")
    op.execute("DROP TABLE IF EXISTS salvalor.accounts")
    op.execute("DROP TABLE IF EXISTS salvalor.users")
    op.execute("DROP SCHEMA salvalor")
