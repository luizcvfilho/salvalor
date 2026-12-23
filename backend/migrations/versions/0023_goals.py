"""Store goals and allocations to manual accounts and investments."""
from alembic import op

revision = "0023"
down_revision = "0022"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
        CREATE TABLE balsave.goals (
            user_id uuid NOT NULL REFERENCES balsave.users(id), id uuid NOT NULL,
            name text NOT NULL CHECK (length(name) BETWEEN 1 AND 100),
            target_cents bigint NOT NULL CHECK (target_cents BETWEEN 1 AND 100000000000000),
            target_date date, emergency boolean NOT NULL DEFAULT false,
            PRIMARY KEY (user_id, id)
        );
        CREATE UNIQUE INDEX goals_one_emergency ON balsave.goals (user_id) WHERE emergency;
        CREATE TABLE balsave.goal_allocations (
            user_id uuid NOT NULL, goal_id uuid NOT NULL, resource_id text NOT NULL,
            amount_cents bigint NOT NULL CHECK (amount_cents BETWEEN 1 AND 100000000000000),
            liquidity_days integer CHECK (liquidity_days BETWEEN 0 AND 36500),
            PRIMARY KEY (user_id, goal_id, resource_id),
            FOREIGN KEY (user_id, goal_id) REFERENCES balsave.goals(user_id, id) ON DELETE CASCADE
        );
        GRANT SELECT, INSERT, UPDATE, DELETE ON balsave.goals, balsave.goal_allocations TO balsave_app;
    """)


def downgrade() -> None:
    op.execute("DROP TABLE balsave.goal_allocations, balsave.goals")
