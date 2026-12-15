BEGIN;
ALTER TABLE public.profiles ADD COLUMN chat_seen_at timestamptz;
CREATE INDEX messages_cursor_idx ON public.messages(conversation_id, created_at DESC, id DESC);

-- Broadcast only an invalidation signal. Clients still have to authenticate to read messages.
CREATE FUNCTION hani_internal.chat_changed(student_topic text, admin_topic text)
RETURNS void LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
 IF to_regprocedure('realtime.send(jsonb,text,text,boolean)') IS NOT NULL THEN
   PERFORM realtime.send('{}'::jsonb,'refresh',student_topic,false);
   PERFORM realtime.send('{}'::jsonb,'refresh',admin_topic,false);
 END IF;
END $$;
REVOKE ALL ON FUNCTION hani_internal.chat_changed(text,text) FROM PUBLIC,anon,authenticated;
COMMIT;
