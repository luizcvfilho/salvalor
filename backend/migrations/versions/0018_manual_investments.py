"""Store owner-scoped manual investment activity and dated prices."""
from alembic import op

revision = "0018"
down_revision = "0017"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
        CREATE TABLE balsave.investment_assets (
            id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES balsave.users(id),
            name text NOT NULL, category text NOT NULL,
            UNIQUE (user_id, id)
        );
        CREATE TABLE balsave.investment_movements (
            id uuid PRIMARY KEY, user_id uuid NOT NULL, asset_id uuid NOT NULL,
            kind text NOT NULL CHECK (kind IN ('contribution', 'redemption')),
            quantity numeric(24, 8) NOT NULL CHECK (quantity > 0),
            amount_cents bigint NOT NULL CHECK (amount_cents > 0), occurred_on date NOT NULL,
            cash_transaction_id uuid,
            FOREIGN KEY (user_id, asset_id) REFERENCES balsave.investment_assets(user_id, id),
            FOREIGN KEY (user_id, cash_transaction_id) REFERENCES balsave.transactions(user_id, id)
        );
        CREATE TABLE balsave.investment_prices (
            id uuid PRIMARY KEY, user_id uuid NOT NULL, asset_id uuid NOT NULL,
            price numeric(24, 8) NOT NULL CHECK (price >= 0), priced_on date NOT NULL,
            estimated boolean NOT NULL,
            FOREIGN KEY (user_id, asset_id) REFERENCES balsave.investment_assets(user_id, id)
        );
        CREATE INDEX investment_movements_owner_asset_idx ON balsave.investment_movements(user_id, asset_id, occurred_on);
        CREATE INDEX investment_prices_owner_asset_idx ON balsave.investment_prices(user_id, asset_id, priced_on);
        GRANT SELECT, INSERT, UPDATE, DELETE ON balsave.investment_assets, balsave.investment_movements, balsave.investment_prices TO balsave_app;
    """)


def downgrade() -> None:
    op.execute("DROP TABLE balsave.investment_prices, balsave.investment_movements, balsave.investment_assets")
