BEGIN;
ALTER TABLE public.submissions ADD COLUMN revision integer NOT NULL DEFAULT 0;

-- A deadline is authoritative even between scheduler runs.
CREATE FUNCTION hani_internal.finish_expired() RETURNS void
LANGUAGE sql SET search_path = pg_catalog AS $$
  WITH expired AS (
    UPDATE public.tasks SET status='PENDING_GRADING',submitted_at=deadline_at
    WHERE status='IN_PROGRESS' AND deadline_at<=now()
    RETURNING id,user_id,deadline_at
  )
  INSERT INTO public.submissions(task_id,user_id,status,submitted_at)
  SELECT id,user_id,'PENDING_GRADING',deadline_at FROM expired
  ON CONFLICT(task_id) DO UPDATE SET
    status='PENDING_GRADING',submitted_at=excluded.submitted_at,updated_at=now()
  WHERE submissions.status='DRAFT';
$$;
REVOKE ALL ON FUNCTION hani_internal.finish_expired() FROM PUBLIC,anon,authenticated;

-- PGlite and local PostgreSQL without pg_cron use the request-time fallback.
DO $$
BEGIN
 IF EXISTS(SELECT 1 FROM pg_available_extensions WHERE name='pg_cron') THEN
   CREATE EXTENSION IF NOT EXISTS pg_cron;
   PERFORM cron.schedule('hani-studi-submit-expired','* * * * *',
     'SELECT hani_internal.finish_expired()');
 END IF;
END $$;
COMMIT;
