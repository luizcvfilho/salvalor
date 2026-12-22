"""Store monthly category budgets."""
from alembic import op

revision = "0020"
down_revision = "0019"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
        CREATE TABLE balsave.budgets (
            user_id uuid NOT NULL,
            category_id uuid NOT NULL,
            month date NOT NULL CHECK (EXTRACT(DAY FROM month) = 1),
            limit_cents bigint NOT NULL CHECK (limit_cents >= 0 AND limit_cents <= 100000000000000),
            PRIMARY KEY (user_id, category_id, month),
            FOREIGN KEY (user_id, category_id)
                REFERENCES balsave.categories (user_id, id)
        );
        GRANT SELECT, INSERT, UPDATE, DELETE ON balsave.budgets TO balsave_app;
    """)


def downgrade() -> None:
    op.execute("DROP TABLE balsave.budgets")
