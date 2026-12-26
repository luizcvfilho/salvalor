"""Persist owner-scoped reconciliation decisions and investment overlap links."""

from alembic import op

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
        CREATE TABLE salvalor.reconciliation_decisions (
            user_id uuid NOT NULL REFERENCES salvalor.users (id),
            entry_id text NOT NULL,
            counterpart_id text,
            fingerprint char(64) NOT NULL,
            PRIMARY KEY (user_id, entry_id),
            CHECK (counterpart_id IS NULL OR counterpart_id <> entry_id)
        );
        CREATE TABLE salvalor.investment_account_links (
            user_id uuid NOT NULL REFERENCES salvalor.users (id),
            investment_id uuid NOT NULL,
            account_id uuid,
            PRIMARY KEY (user_id, investment_id)
        );
        GRANT SELECT, INSERT, UPDATE, DELETE ON salvalor.reconciliation_decisions TO salvalor_app;
        GRANT SELECT, INSERT, UPDATE, DELETE ON salvalor.investment_account_links TO salvalor_app;
        GRANT UPDATE (singleton) ON salvalor.preview_owner TO salvalor_app;
    """)


def downgrade() -> None:
    op.execute("""
        REVOKE UPDATE (singleton) ON salvalor.preview_owner FROM salvalor_app;
        DROP TABLE salvalor.investment_account_links;
        DROP TABLE salvalor.reconciliation_decisions;
    """)
