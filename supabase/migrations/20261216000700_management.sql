BEGIN;
ALTER TABLE public.profiles ADD COLUMN preferences jsonb NOT NULL
 DEFAULT '{"difficulty":"MIXED","count":5,"target":3,"tasks":true,"grades":true,"messages":true}';
ALTER TABLE public.tasks ADD COLUMN admin_note text;
CREATE TABLE hani_internal.study_config(
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 max_questions integer NOT NULL DEFAULT 20 CHECK(max_questions IN (5,10,15,20)),
 courses jsonb NOT NULL DEFAULT '[]',
 instructions text NOT NULL DEFAULT '',
 generation_enabled boolean NOT NULL DEFAULT true
);
ALTER TABLE hani_internal.study_config ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON hani_internal.study_config FROM PUBLIC,anon,authenticated;
INSERT INTO hani_internal.study_config DEFAULT VALUES;
CREATE FUNCTION hani_internal.task_notice() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog AS $$
DECLARE kind text;
BEGIN
 IF TG_OP='INSERT' THEN kind='tasks';
 ELSIF NEW.status='GRADED' AND OLD.status IS DISTINCT FROM NEW.status THEN kind='grades';
 ELSE RETURN NEW;
 END IF;
 INSERT INTO public.notifications(user_id,type,title,message)
 SELECT NEW.user_id,kind,CASE WHEN kind='tasks' THEN 'Latihan baru' ELSE 'Nilai sudah tersedia' END,
 NEW.course_name || ' · ' || NEW.topic FROM public.profiles WHERE id=NEW.user_id AND preferences->>kind='true';
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION hani_internal.task_notice() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER task_notice AFTER INSERT OR UPDATE OF status ON public.tasks
 FOR EACH ROW EXECUTE FUNCTION hani_internal.task_notice();
COMMIT;
