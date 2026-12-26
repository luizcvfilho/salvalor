"""Persist provider taxonomy and owner-scoped category preferences."""

from alembic import op

revision = "0005"
down_revision = "0004"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
        ALTER TABLE salvalor.categories
            ADD COLUMN code text,
            ADD COLUMN archived_at timestamptz,
            ADD CONSTRAINT categories_code_key UNIQUE (user_id, code);

        CREATE TABLE salvalor.pluggy_category_catalog (
            id text PRIMARY KEY,
            description text NOT NULL,
            description_translated text,
            parent_id text,
            parent_description text
        );
        CREATE TABLE salvalor.pluggy_category_catalog_state (
            singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
            refreshed_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE salvalor.transaction_category_assignments (
            user_id uuid NOT NULL REFERENCES salvalor.users (id),
            entry_id text NOT NULL CHECK (
                entry_id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
            ),
            category_id uuid NOT NULL,
            updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (user_id, entry_id),
            FOREIGN KEY (user_id, category_id) REFERENCES salvalor.categories (user_id, id)
        );
        CREATE INDEX transaction_category_assignments_category_idx
            ON salvalor.transaction_category_assignments (user_id, category_id);

        GRANT SELECT, INSERT, UPDATE, DELETE ON
            salvalor.pluggy_category_catalog, salvalor.transaction_category_assignments TO salvalor_app;
        GRANT SELECT, INSERT, UPDATE ON salvalor.pluggy_category_catalog_state TO salvalor_app;
    """)


def downgrade() -> None:
    op.execute("""
        DROP TABLE salvalor.transaction_category_assignments;
        DROP TABLE salvalor.pluggy_category_catalog_state;
        DROP TABLE salvalor.pluggy_category_catalog;
        ALTER TABLE salvalor.categories DROP CONSTRAINT categories_code_key,
            DROP COLUMN archived_at, DROP COLUMN code;
    """)
