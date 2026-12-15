BEGIN;
CREATE SCHEMA IF NOT EXISTS hani_internal;
REVOKE ALL ON SCHEMA hani_internal FROM PUBLIC, anon, authenticated;

CREATE TABLE hani_internal.credentials (
  profile_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  identifier varchar(64) NOT NULL UNIQUE,
  password_hash text NOT NULL CHECK (password_hash LIKE '$argon2id$%'),
  last_login timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE hani_internal.sessions (
  digest bytea PRIMARY KEY,
  profile_id uuid NOT NULL REFERENCES hani_internal.credentials(profile_id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sessions_expiry ON hani_internal.sessions(expires_at);
CREATE INDEX sessions_profile ON hani_internal.sessions(profile_id);

CREATE TABLE hani_internal.login_limits (
  bucket bytea PRIMARY KEY,
  attempts integer NOT NULL,
  reset_at timestamptz NOT NULL
);
CREATE INDEX limits_expiry ON hani_internal.login_limits(reset_at);
ALTER TABLE hani_internal.credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE hani_internal.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE hani_internal.login_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON hani_internal.credentials, hani_internal.sessions, hani_internal.login_limits
  FROM PUBLIC, anon, authenticated;
COMMIT;
