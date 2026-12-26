"""Allow owners to permanently remove fixed expense records."""
from alembic import op

revision = "0026"
down_revision = "0025"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("GRANT DELETE ON balsave.fixed_expense_match_history, balsave.fixed_expense_versions, balsave.fixed_expenses TO balsave_app")


def downgrade() -> None:
    op.execute("REVOKE DELETE ON balsave.fixed_expense_match_history, balsave.fixed_expense_versions, balsave.fixed_expenses FROM balsave_app")
