"""Store Pluggy item references for the local preview owner."""

from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
        CREATE TABLE salvalor.preview_owner (
            singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
            user_id uuid NOT NULL REFERENCES salvalor.users (id)
        );

        WITH owner AS (
            INSERT INTO salvalor.users DEFAULT VALUES RETURNING id
        )
        INSERT INTO salvalor.preview_owner (user_id) SELECT id FROM owner;

        CREATE TABLE salvalor.pluggy_connections (
            item_id uuid PRIMARY KEY,
            user_id uuid NOT NULL REFERENCES salvalor.users (id),
            created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
        );

        GRANT SELECT ON salvalor.preview_owner TO salvalor_app;
        GRANT SELECT, INSERT ON salvalor.pluggy_connections TO salvalor_app;
    """)


def downgrade() -> None:
    op.execute("""
        DROP TABLE salvalor.pluggy_connections;
        WITH owner AS (
            DELETE FROM salvalor.preview_owner RETURNING user_id
        )
        DELETE FROM salvalor.users WHERE id IN (SELECT user_id FROM owner);
        DROP TABLE salvalor.preview_owner;
    """)
