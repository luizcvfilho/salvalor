"""Store Better Auth identities and sessions separately from financial data."""

from alembic import op

revision = "0008"
down_revision = "0007"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
        CREATE ROLE salvalor_identity NOLOGIN;
        GRANT CONNECT ON DATABASE salvalor TO salvalor_identity;
        CREATE SCHEMA salvalor_identity;

        CREATE TABLE salvalor_identity."user" (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            name text NOT NULL,
            email text NOT NULL UNIQUE CHECK (email = lower(email)),
            "emailVerified" boolean NOT NULL DEFAULT false,
            image text,
            "createdAt" timestamptz NOT NULL DEFAULT now(),
            "updatedAt" timestamptz NOT NULL DEFAULT now(),
            owner_id uuid NOT NULL UNIQUE DEFAULT '00000000-0000-0000-0000-000000000000'
                REFERENCES salvalor.users (id)
        );

        CREATE TABLE salvalor_identity.session (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            "userId" uuid NOT NULL REFERENCES salvalor_identity."user" (id) ON DELETE CASCADE,
            token text NOT NULL UNIQUE,
            "expiresAt" timestamptz NOT NULL,
            "createdAt" timestamptz NOT NULL DEFAULT now(),
            "updatedAt" timestamptz NOT NULL DEFAULT now(),
            "ipAddress" text,
            "userAgent" text
        );
        CREATE INDEX identity_session_user_idx ON salvalor_identity.session ("userId");
        CREATE INDEX identity_session_expiration_idx ON salvalor_identity.session ("expiresAt");

        CREATE TABLE salvalor_identity.account (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            "userId" uuid NOT NULL REFERENCES salvalor_identity."user" (id) ON DELETE CASCADE,
            "accountId" text NOT NULL,
            "providerId" text NOT NULL,
            "accessToken" text,
            "refreshToken" text,
            "idToken" text,
            "accessTokenExpiresAt" timestamptz,
            "refreshTokenExpiresAt" timestamptz,
            scope text,
            password text,
            "createdAt" timestamptz NOT NULL DEFAULT now(),
            "updatedAt" timestamptz NOT NULL DEFAULT now(),
            UNIQUE ("providerId", "accountId")
        );
        CREATE INDEX identity_account_user_idx ON salvalor_identity.account ("userId");

        CREATE TABLE salvalor_identity.verification (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            identifier text NOT NULL,
            value text NOT NULL,
            "expiresAt" timestamptz NOT NULL,
            "createdAt" timestamptz NOT NULL DEFAULT now(),
            "updatedAt" timestamptz NOT NULL DEFAULT now()
        );
        CREATE INDEX identity_verification_identifier_idx ON salvalor_identity.verification (identifier);

        -- Better Auth omits owner_id. The trigger replaces its sentinel default.
        CREATE FUNCTION salvalor_identity.assign_owner() RETURNS trigger
        LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
        BEGIN
            IF NEW.owner_id = '00000000-0000-0000-0000-000000000000' THEN
                INSERT INTO salvalor.users DEFAULT VALUES RETURNING id INTO NEW.owner_id;
            END IF;
            RETURN NEW;
        END;
        $$;
        REVOKE EXECUTE ON FUNCTION salvalor_identity.assign_owner() FROM PUBLIC;
        CREATE TRIGGER assign_owner BEFORE INSERT ON salvalor_identity."user"
            FOR EACH ROW EXECUTE FUNCTION salvalor_identity.assign_owner();

        CREATE FUNCTION salvalor_identity.prune_sessions() RETURNS trigger
        LANGUAGE plpgsql SET search_path = pg_catalog AS $$
        BEGIN
            DELETE FROM salvalor_identity.session AS session
            USING (
                SELECT id FROM salvalor_identity.session WHERE "expiresAt" <= now()
                ORDER BY "expiresAt" LIMIT 50 FOR UPDATE SKIP LOCKED
            ) AS expired
            WHERE session.id = expired.id;
            RETURN NULL;
        END;
        $$;
        REVOKE EXECUTE ON FUNCTION salvalor_identity.prune_sessions() FROM PUBLIC;
        CREATE TRIGGER prune_sessions BEFORE INSERT ON salvalor_identity.session
            FOR EACH STATEMENT EXECUTE FUNCTION salvalor_identity.prune_sessions();

        GRANT USAGE ON SCHEMA salvalor_identity TO salvalor_identity, salvalor_app;
        GRANT SELECT ON salvalor_identity."user" TO salvalor_identity;
        GRANT INSERT (id, name, email, "emailVerified", image, "createdAt", "updatedAt"),
              UPDATE (name, email, "emailVerified", image, "updatedAt")
            ON salvalor_identity."user" TO salvalor_identity;
        GRANT SELECT, INSERT, UPDATE, DELETE
            ON salvalor_identity.session, salvalor_identity.account, salvalor_identity.verification
            TO salvalor_identity;
        GRANT SELECT (id, owner_id) ON salvalor_identity."user" TO salvalor_app;
        GRANT SELECT (id, "userId", "expiresAt") ON salvalor_identity.session TO salvalor_app;
        REVOKE SELECT, INSERT ON salvalor.auth_credentials FROM salvalor_app;
        REVOKE SELECT, INSERT, DELETE ON salvalor.auth_sessions FROM salvalor_app;
    """)


def downgrade() -> None:
    op.execute("""
        DROP TABLE salvalor_identity.verification;
        DROP TABLE salvalor_identity.account;
        DROP TABLE salvalor_identity.session;
        DROP TABLE salvalor_identity."user";
        DROP FUNCTION salvalor_identity.assign_owner();
        DROP FUNCTION salvalor_identity.prune_sessions();
        DROP SCHEMA salvalor_identity;
        REVOKE CONNECT ON DATABASE salvalor FROM salvalor_identity;
        DROP ROLE salvalor_identity;

        GRANT SELECT, INSERT ON salvalor.auth_credentials TO salvalor_app;
        GRANT SELECT, INSERT, DELETE ON salvalor.auth_sessions TO salvalor_app;
    """)
