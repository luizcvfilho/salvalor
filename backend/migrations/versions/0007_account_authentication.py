"""Add account credentials, revocable sessions, and shared rate limits."""

from alembic import op

revision = "0007"
down_revision = "0006"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
        CREATE TABLE salvalor.auth_credentials (
            user_id uuid PRIMARY KEY REFERENCES salvalor.users (id) ON DELETE CASCADE,
            username text NOT NULL UNIQUE CHECK (username ~ '^[a-z0-9][a-z0-9._-]{2,31}$'),
            password_hash text NOT NULL
        );

        CREATE TABLE salvalor.auth_sessions (
            token_hash bytea PRIMARY KEY CHECK (octet_length(token_hash) = 32),
            user_id uuid NOT NULL REFERENCES salvalor.auth_credentials (user_id) ON DELETE CASCADE,
            expires_at timestamptz NOT NULL
        );
        CREATE INDEX auth_sessions_user_idx ON salvalor.auth_sessions (user_id);
        CREATE INDEX auth_sessions_expiration_idx ON salvalor.auth_sessions (expires_at);

        CREATE TABLE salvalor.auth_rate_limits (
            key_hash bytea PRIMARY KEY CHECK (octet_length(key_hash) = 32),
            attempts integer NOT NULL CHECK (attempts > 0),
            expires_at timestamptz NOT NULL
        );
        CREATE INDEX auth_rate_limits_expiration_idx ON salvalor.auth_rate_limits (expires_at);

        GRANT SELECT, INSERT ON salvalor.auth_credentials TO salvalor_app;
        GRANT SELECT, INSERT, DELETE ON salvalor.auth_sessions TO salvalor_app;
        GRANT SELECT, INSERT, UPDATE, DELETE ON salvalor.auth_rate_limits TO salvalor_app;
        REVOKE SELECT, UPDATE (singleton) ON salvalor.preview_owner FROM salvalor_app;
    """)


def downgrade() -> None:
    op.execute("""
        DROP TABLE salvalor.auth_rate_limits;
        DROP TABLE salvalor.auth_sessions;
        DROP TABLE salvalor.auth_credentials;
        GRANT SELECT, UPDATE (singleton) ON salvalor.preview_owner TO salvalor_app;
    """)
