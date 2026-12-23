"""Store dated overlap decisions and connected-card debt valuations."""
from alembic import op

revision = "0022"
down_revision = "0021"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
        CREATE TABLE balsave.net_worth_overlap_decisions (
            user_id uuid NOT NULL REFERENCES balsave.users(id),
            manual_id text NOT NULL, provider_id text NOT NULL, effective_on date NOT NULL,
            decision text NOT NULL CHECK (decision IN ('distinct', 'duplicate', 'unknown')),
            PRIMARY KEY (user_id, manual_id, provider_id, effective_on)
        );
        CREATE TABLE balsave.net_worth_card_debts (
            user_id uuid NOT NULL REFERENCES balsave.users(id), card_id uuid NOT NULL,
            valued_on date NOT NULL, amount_cents bigint CHECK (amount_cents BETWEEN 0 AND 100000000000000),
            PRIMARY KEY (user_id, card_id, valued_on)
        );
        GRANT SELECT, INSERT, UPDATE, DELETE ON balsave.net_worth_overlap_decisions, balsave.net_worth_card_debts TO balsave_app;
    """)


def downgrade() -> None:
    op.execute("DROP TABLE balsave.net_worth_card_debts, balsave.net_worth_overlap_decisions")
