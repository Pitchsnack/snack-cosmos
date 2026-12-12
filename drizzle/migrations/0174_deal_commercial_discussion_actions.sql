CREATE TABLE public.deal_discussion_actions (
  deal_id uuid NOT NULL REFERENCES public.deal_pipelines(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  action text NOT NULL CHECK (action IN ('call','visit')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (deal_id, user_id, action)
);
GRANT SELECT, INSERT ON public.deal_discussion_actions TO authenticated;
GRANT ALL ON public.deal_discussion_actions TO service_role;
ALTER TABLE public.deal_discussion_actions ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_deal_discussion_actions_read ON public.deal_discussion_actions
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    AND public.can_read_message_thread(auth.uid(), 'p:' || deal_id::text)
  );
CREATE POLICY own_deal_discussion_actions_insert ON public.deal_discussion_actions
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND public.can_read_message_thread(auth.uid(), 'p:' || deal_id::text)
    AND EXISTS (
      SELECT 1 FROM public.deal_pipelines p
      WHERE p.id = deal_id
        AND p.nda_approved_at IS NOT NULL
        AND p.status NOT IN ('ended','declined','withdrawn','revoked')
        AND coalesce(p.nda_expires_at, p.nda_approved_at + interval '730 days') > now()
    )
  );
COMMENT ON TABLE public.deal_discussion_actions IS 'Private per-user Call and Visit presses for the commercial-discussion dots; message and report completion use their existing records.';