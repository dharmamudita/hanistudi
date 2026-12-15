BEGIN;
CREATE TYPE public.account_role AS ENUM ('ADMIN', 'USER');

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  npm varchar(32) UNIQUE,
  full_name varchar(160) NOT NULL CHECK (btrim(full_name) <> ''),
  role public.account_role NOT NULL DEFAULT 'USER',
  avatar_url text,
  study_program varchar(160),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT valid_npm CHECK (npm IS NULL OR npm ~ '^[0-9]+$'),
  CONSTRAINT student_identifier CHECK (role <> 'USER' OR npm IS NOT NULL)
);

CREATE INDEX profiles_role_active_idx ON public.profiles (role, is_active);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.profiles FROM PUBLIC, anon, authenticated;
COMMIT;
