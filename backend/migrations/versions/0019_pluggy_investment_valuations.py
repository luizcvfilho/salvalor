"""Store dated Pluggy investment valuations for portfolio reporting."""
from alembic import op

revision = "0019"
down_revision = "0018"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
        CREATE TABLE salvalor.pluggy_investment_captures (
            user_id uuid NOT NULL REFERENCES salvalor.users(id) ON DELETE CASCADE,
            captured_on date NOT NULL,
            connection_count integer NOT NULL CHECK (connection_count > 0),
            PRIMARY KEY (user_id, captured_on)
        );
        CREATE TABLE salvalor.pluggy_investment_capture_items (
            user_id uuid NOT NULL,
            captured_on date NOT NULL,
            item_id uuid NOT NULL REFERENCES salvalor.pluggy_connections(item_id) ON DELETE CASCADE,
            PRIMARY KEY (user_id, captured_on, item_id),
            FOREIGN KEY (user_id, captured_on)
                REFERENCES salvalor.pluggy_investment_captures(user_id, captured_on) ON DELETE CASCADE
        );
        CREATE TABLE salvalor.pluggy_investment_valuations (
            user_id uuid NOT NULL,
            captured_on date NOT NULL,
            investment_id uuid NOT NULL,
            item_id uuid NOT NULL,
            valued_on date NOT NULL,
            balance_cents bigint,
            included_in_account boolean NOT NULL,
            PRIMARY KEY (user_id, captured_on, investment_id),
            FOREIGN KEY (user_id, captured_on, item_id)
                REFERENCES salvalor.pluggy_investment_capture_items(user_id, captured_on, item_id) ON DELETE CASCADE
        );
        GRANT SELECT, INSERT, UPDATE, DELETE ON salvalor.pluggy_investment_captures, salvalor.pluggy_investment_capture_items, salvalor.pluggy_investment_valuations TO salvalor_app;
    """)


def downgrade() -> None:
    op.execute("DROP TABLE salvalor.pluggy_investment_valuations, salvalor.pluggy_investment_capture_items, salvalor.pluggy_investment_captures")
