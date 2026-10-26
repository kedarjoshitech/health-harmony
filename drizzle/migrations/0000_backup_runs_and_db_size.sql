CREATE TABLE public.backup_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  run_month text NOT NULL,
  status text NOT NULL DEFAULT 'success',
  destination text NOT NULL DEFAULT 'github',
  repo text,
  file_path text,
  commit_sha text,
  total_records integer NOT NULL DEFAULT 0,
  counts jsonb NOT NULL DEFAULT '{}'::jsonb,
  db_size_bytes bigint,
  purged_records integer NOT NULL DEFAULT 0,
  error text,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.backup_runs TO authenticated;
GRANT ALL ON public.backup_runs TO service_role;

ALTER TABLE public.backup_runs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own backup runs"
ON public.backup_runs FOR SELECT TO authenticated
USING (auth.uid() = user_id);

CREATE INDEX backup_runs_user_created_idx ON public.backup_runs (user_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.get_database_size_bytes()
RETURNS bigint
LANGUAGE sql
STABLE
SET search_path = public
AS $$ SELECT pg_database_size(current_database()) $$;

REVOKE ALL ON FUNCTION public.get_database_size_bytes() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_database_size_bytes() TO service_role;