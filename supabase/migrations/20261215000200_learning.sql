BEGIN;

CREATE TABLE public.tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id),
  course_name varchar(200) NOT NULL CHECK (btrim(course_name) <> ''),
  topic text NOT NULL,
  study_description text NOT NULL,
  material_urls jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(material_urls) = 'array'),
  difficulty varchar(20) NOT NULL CHECK (difficulty IN ('EASY','MEDIUM','HARD','MIXED')),
  question_count integer NOT NULL CHECK (question_count IN (5,10,15,20)),
  status varchar(32) NOT NULL DEFAULT 'NOT_STARTED'
    CHECK (status IN ('GENERATING','GENERATION_FAILED','NOT_STARTED','IN_PROGRESS',
                      'PENDING_GRADING','GRADING_FAILED','NEEDS_REVIEW','GRADED')),
  started_at timestamptz,
  deadline_at timestamptz,
  submitted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, user_id),
  CHECK ((started_at IS NULL) = (deadline_at IS NULL)),
  CHECK (deadline_at = started_at + interval '120 minutes'),
  CHECK (submitted_at IS NULL OR (started_at IS NOT NULL AND submitted_at >= started_at))
);
CREATE INDEX tasks_user_date_idx ON public.tasks(user_id, created_at DESC);
CREATE INDEX tasks_status_deadline_idx ON public.tasks(status, deadline_at);

CREATE TABLE public.questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES public.tasks(id),
  position integer NOT NULL CHECK (position BETWEEN 1 AND 20),
  question_text text NOT NULL,
  question_type varchar(40) NOT NULL,
  options jsonb,
  correct_answer jsonb NOT NULL,
  rubric jsonb,
  points numeric NOT NULL CHECK (points > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (task_id, position)
);

CREATE TABLE public.submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL UNIQUE,
  user_id uuid NOT NULL,
  answers jsonb NOT NULL DEFAULT '{}',
  evidence_urls jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(evidence_urls) = 'array'),
  status varchar(32) NOT NULL DEFAULT 'DRAFT'
    CHECK (status IN ('DRAFT','PENDING_GRADING','GRADING_FAILED','NEEDS_REVIEW','GRADED')),
  submitted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (task_id,user_id) REFERENCES public.tasks(id,user_id),
  CHECK ((status = 'DRAFT') = (submitted_at IS NULL))
);
CREATE INDEX submissions_user_date_idx ON public.submissions(user_id, submitted_at DESC);

CREATE TABLE public.evaluations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id uuid NOT NULL REFERENCES public.submissions(id),
  final_score numeric(5,2) CHECK (final_score BETWEEN 0 AND 100),
  question_scores jsonb,
  feedback jsonb,
  grading_status varchar(32) NOT NULL DEFAULT 'PENDING_GRADING'
    CHECK (grading_status IN ('PENDING_GRADING','GRADING_FAILED','NEEDS_REVIEW','GRADED')),
  graded_at timestamptz,
  model_version varchar(160),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (grading_status <> 'GRADED' OR (final_score IS NOT NULL AND graded_at IS NOT NULL))
);
CREATE INDEX evaluations_submission_idx ON public.evaluations(submission_id,created_at DESC);
CREATE INDEX evaluations_queue_idx ON public.evaluations(grading_status,created_at);

CREATE TABLE public.conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id),
  sender_id uuid NOT NULL REFERENCES public.profiles(id),
  content text,
  attachment_url text,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (coalesce(btrim(content),'') <> '' OR coalesce(btrim(attachment_url),'') <> '')
);
CREATE INDEX messages_chat_idx ON public.messages(conversation_id,created_at DESC,id);
CREATE INDEX messages_unread_idx ON public.messages(conversation_id,sender_id) WHERE read_at IS NULL;
CREATE INDEX messages_sender_idx ON public.messages(sender_id);

CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id),
  type varchar(64) NOT NULL,
  title varchar(200) NOT NULL,
  message text NOT NULL,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notifications_user_idx ON public.notifications(user_id,is_read,created_at DESC);

CREATE TABLE public.activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id),
  activity_type varchar(64) NOT NULL,
  description text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX activity_user_idx ON public.activity_logs(user_id,created_at DESC);
CREATE INDEX activity_date_idx ON public.activity_logs(created_at DESC);

CREATE TABLE public.grading_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id uuid NOT NULL REFERENCES public.submissions(id),
  evaluator_id uuid NOT NULL REFERENCES public.profiles(id),
  previous_score numeric(5,2) CHECK (previous_score BETWEEN 0 AND 100),
  new_score numeric(5,2) NOT NULL CHECK (new_score BETWEEN 0 AND 100),
  reason text NOT NULL CHECK (btrim(reason) <> ''),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX grading_audit_submission_idx ON public.grading_audit_logs(submission_id,created_at DESC);
CREATE INDEX grading_audit_evaluator_idx ON public.grading_audit_logs(evaluator_id);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['tasks','questions','submissions','evaluations','conversations',
                           'messages','notifications','activity_logs','grading_audit_logs']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC, anon, authenticated', t);
  END LOOP;
END $$;
COMMIT;
