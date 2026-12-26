"""Allow owners to permanently remove fixed expense records."""
from alembic import op

revision = "0026"
down_revision = "0025"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("GRANT DELETE ON salvalor.fixed_expense_match_history, salvalor.fixed_expense_versions, salvalor.fixed_expenses TO salvalor_app")


def downgrade() -> None:
    op.execute("REVOKE DELETE ON salvalor.fixed_expense_match_history, salvalor.fixed_expense_versions, salvalor.fixed_expenses FROM salvalor_app")
