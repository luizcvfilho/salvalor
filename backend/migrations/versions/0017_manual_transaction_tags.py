"""Allow owner-scoped tags on manual transaction references."""
from alembic import op

revision = "0017"
down_revision = "0016"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(r"""ALTER TABLE salvalor.transaction_tags DROP CONSTRAINT transaction_tags_entry_id_check;
        ALTER TABLE salvalor.transaction_tags ADD CONSTRAINT transaction_tags_entry_id_check
        CHECK (entry_id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(\.[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})?$');""")


def downgrade() -> None:
    op.execute(r"""DELETE FROM salvalor.transaction_tags WHERE entry_id !~ '\.';
        ALTER TABLE salvalor.transaction_tags DROP CONSTRAINT transaction_tags_entry_id_check;
        ALTER TABLE salvalor.transaction_tags ADD CONSTRAINT transaction_tags_entry_id_check
        CHECK (entry_id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$');""")
