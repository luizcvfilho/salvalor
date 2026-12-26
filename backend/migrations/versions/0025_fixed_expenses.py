"""Store fixed expense revisions and occurrence decisions."""
from alembic import op

revision = "0025"
down_revision = "0024"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
        CREATE TABLE salvalor.fixed_expenses (
            user_id uuid NOT NULL REFERENCES salvalor.users(id),
            id uuid NOT NULL,
            PRIMARY KEY (user_id, id)
        );
        CREATE TABLE salvalor.fixed_expense_versions (
            user_id uuid NOT NULL,
            expense_id uuid NOT NULL,
            month date NOT NULL CHECK (EXTRACT(DAY FROM month) = 1),
            name text NOT NULL,
            reference_id text NOT NULL,
            reference_name text NOT NULL,
            amount_cents bigint NOT NULL CHECK (amount_cents > 0 AND amount_cents <= 100000000000000),
            due_day integer NOT NULL CHECK (due_day BETWEEN 1 AND 31),
            archived boolean NOT NULL DEFAULT false,
            PRIMARY KEY (user_id, expense_id, month),
            FOREIGN KEY (user_id, expense_id) REFERENCES salvalor.fixed_expenses (user_id, id)
        );
        CREATE TABLE salvalor.fixed_expense_matches (
            user_id uuid NOT NULL,
            expense_id uuid NOT NULL,
            month date NOT NULL CHECK (EXTRACT(DAY FROM month) = 1),
            entry_id text NOT NULL,
            PRIMARY KEY (user_id, expense_id, month),
            UNIQUE (user_id, entry_id),
            FOREIGN KEY (user_id, expense_id) REFERENCES salvalor.fixed_expenses (user_id, id)
        );
        CREATE TABLE salvalor.fixed_expense_match_history (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id uuid NOT NULL,
            expense_id uuid NOT NULL,
            month date NOT NULL,
            entry_id text NOT NULL,
            action text NOT NULL CHECK (action IN ('linked', 'unlinked')),
            changed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
            FOREIGN KEY (user_id, expense_id) REFERENCES salvalor.fixed_expenses (user_id, id)
        );
        GRANT SELECT, INSERT, UPDATE ON salvalor.fixed_expenses, salvalor.fixed_expense_versions TO salvalor_app;
        GRANT SELECT, INSERT, UPDATE, DELETE ON salvalor.fixed_expense_matches TO salvalor_app;
        GRANT SELECT, INSERT ON salvalor.fixed_expense_match_history TO salvalor_app;
    """)


def downgrade() -> None:
    op.execute("DROP TABLE salvalor.fixed_expense_match_history, salvalor.fixed_expense_matches, salvalor.fixed_expense_versions, salvalor.fixed_expenses")
