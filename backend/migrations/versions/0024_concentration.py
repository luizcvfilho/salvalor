"""Store owner preferences for optional concentration insights."""
from alembic import op

revision = "0024"
down_revision = "0023"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""CREATE TABLE salvalor.concentration_preferences (
        user_id uuid PRIMARY KEY REFERENCES salvalor.users(id),
        enabled boolean NOT NULL DEFAULT false,
        threshold integer NOT NULL CHECK (threshold BETWEEN 1 AND 100),
        excluded jsonb NOT NULL DEFAULT '[]'::jsonb
    );
    GRANT SELECT, INSERT, UPDATE, DELETE ON salvalor.concentration_preferences TO salvalor_app;""")


def downgrade() -> None:
    op.execute("DROP TABLE salvalor.concentration_preferences")
