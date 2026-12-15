BEGIN;
ALTER TABLE public.submissions ADD COLUMN grading_started_at timestamptz;
CREATE INDEX submissions_waiting_idx ON public.submissions(submitted_at)
 WHERE status = 'PENDING_GRADING';
COMMIT;
