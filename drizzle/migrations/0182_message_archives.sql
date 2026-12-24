-- Messages › Archive: a person hides a chat for themselves only. Nothing is deleted and the other party sees no change.
CREATE TABLE public.message_archives (
  user_id uuid NOT NULL,
  thread_key text NOT NULL CHECK (thread_key ~ '^((p|e):[0-9a-f-]{36}|c:[0-9a-f-]{36}:(seller|buyer))$'),
  archived_at timestamptz NOT NULL DEFAULT now(),
  reason text NOT NULL DEFAULT 'user' CHECK (reason IN ('user','deal_ended','deal_withdrawn','deal_paid','inactive_90d')),
  PRIMARY KEY (user_id, thread_key)
);
CREATE INDEX message_archives_thread_key_idx ON public.message_archives (thread_key);
GRANT SELECT, INSERT, DELETE ON public.message_archives TO authenticated;
GRANT ALL ON public.message_archives TO service_role;
ALTER TABLE public.message_archives ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own archived chats: read" ON public.message_archives FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "Own archived chats: add" ON public.message_archives FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()) AND reason = 'user');
CREATE POLICY "Own archived chats: remove" ON public.message_archives FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));
COMMENT ON TABLE public.message_archives IS 'Messages: chats a person archived (or that were archived for them automatically). Own rows only; Help desk chats are never archived.';

-- A person who takes a chat back out of an automatic archive is not archived again for the same reason.
CREATE TABLE public.message_archive_skips (
  user_id uuid NOT NULL,
  thread_key text NOT NULL,
  reason text NOT NULL CHECK (reason IN ('deal_ended','deal_withdrawn','deal_paid','inactive_90d')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, thread_key, reason)
);
CREATE INDEX message_archive_skips_thread_key_idx ON public.message_archive_skips (thread_key);
GRANT ALL ON public.message_archive_skips TO service_role;
ALTER TABLE public.message_archive_skips ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.message_archive_skips IS 'Messages: automatic archive reasons a person has undone. Server-only; no client policies.';

-- A new message, from either side, brings the chat back for everyone who archived it.
CREATE FUNCTION public.unarchive_thread_on_message() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  DELETE FROM public.message_archives WHERE thread_key = NEW.thread_key;
  DELETE FROM public.message_archive_skips WHERE thread_key = NEW.thread_key AND reason = 'inactive_90d';
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.unarchive_thread_on_message() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER trg_unarchive_thread_on_message AFTER INSERT ON public.marketplace_messages
  FOR EACH ROW EXECUTE FUNCTION public.unarchive_thread_on_message();