BEGIN;
CREATE TABLE hani_internal.answer_pdfs (
 task_id uuid NOT NULL REFERENCES public.submissions(task_id) ON DELETE CASCADE,
 position integer NOT NULL CHECK(position BETWEEN 1 AND 8),
 content bytea NOT NULL CHECK(octet_length(content) BETWEEN 1 AND 3145728),
 PRIMARY KEY(task_id,position)
);
ALTER TABLE hani_internal.answer_pdfs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON hani_internal.answer_pdfs FROM PUBLIC,anon,authenticated;
COMMIT;
