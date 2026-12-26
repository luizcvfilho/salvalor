"""Store owner-scoped assets and liabilities with dated valuations."""
from alembic import op

revision = "0021"
down_revision = "0020"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
        CREATE TABLE salvalor.net_worth_items (
            id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES salvalor.users(id),
            name text NOT NULL, kind text NOT NULL CHECK (kind IN ('asset', 'liability')),
            UNIQUE (user_id, id)
        );
        CREATE TABLE salvalor.net_worth_valuations (
            user_id uuid NOT NULL, item_id uuid NOT NULL, valued_on date NOT NULL,
            amount_cents bigint NOT NULL CHECK (amount_cents BETWEEN 0 AND 100000000000000),
            PRIMARY KEY (user_id, item_id, valued_on),
            FOREIGN KEY (user_id, item_id) REFERENCES salvalor.net_worth_items(user_id, id)
        );
        CREATE TABLE salvalor.net_worth_provider_captures (
            user_id uuid NOT NULL REFERENCES salvalor.users(id), captured_on date NOT NULL,
            PRIMARY KEY (user_id, captured_on)
        );
        CREATE TABLE salvalor.net_worth_provider_values (
            user_id uuid NOT NULL, captured_on date NOT NULL, component_id text NOT NULL,
            name text NOT NULL, kind text NOT NULL CHECK (kind IN ('asset', 'liability')),
            amount_cents bigint, valued_on date, included_in text,
            PRIMARY KEY (user_id, captured_on, component_id),
            FOREIGN KEY (user_id, captured_on) REFERENCES salvalor.net_worth_provider_captures(user_id, captured_on) ON DELETE CASCADE
        );
        GRANT SELECT, INSERT, UPDATE, DELETE ON salvalor.net_worth_items, salvalor.net_worth_valuations,
            salvalor.net_worth_provider_captures, salvalor.net_worth_provider_values TO salvalor_app;
    """)


def downgrade() -> None:
    op.execute("DROP TABLE salvalor.net_worth_provider_values, salvalor.net_worth_provider_captures, salvalor.net_worth_valuations, salvalor.net_worth_items")
