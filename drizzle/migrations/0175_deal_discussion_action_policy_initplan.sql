DROP POLICY own_deal_discussion_actions_read ON public.deal_discussion_actions;
CREATE POLICY own_deal_discussion_actions_read ON public.deal_discussion_actions
  FOR SELECT TO authenticated
  USING (
    user_id = (select auth.uid())
    AND public.can_read_message_thread((select auth.uid()), 'p:' || deal_id::text)
  );
DROP POLICY own_deal_discussion_actions_insert ON public.deal_discussion_actions;
CREATE POLICY own_deal_discussion_actions_insert ON public.deal_discussion_actions
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (select auth.uid())
    AND public.can_read_message_thread((select auth.uid()), 'p:' || deal_id::text)
    AND EXISTS (
      SELECT 1 FROM public.deal_pipelines p
      WHERE p.id = deal_id
        AND p.nda_approved_at IS NOT NULL
        AND p.status NOT IN ('ended','declined','withdrawn','revoked')
        AND coalesce(p.nda_expires_at, p.nda_approved_at + interval '730 days') > now()
    )
  );