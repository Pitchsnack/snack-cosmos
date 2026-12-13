CREATE OR REPLACE FUNCTION public.retire_team_member(
  _actor uuid,
  _member uuid,
  _reassign boolean,
  _replacement uuid,
  _make_viewer boolean
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _workspace text;
  _leads integer;
BEGIN
  IF NOT public.is_control(_actor) OR public.account_role_of(_actor) <> 'admin' THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;
  SELECT workspace_key INTO _workspace FROM public.team_members
    WHERE id = _member AND removed_at IS NULL
    FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Team member not found'; END IF;
  SELECT count(*) INTO _leads FROM public.team_client_leads WHERE member_id = _member;
  IF _leads > 0 AND NOT _reassign THEN RAISE EXCEPTION 'Reassign this member''s clients first'; END IF;
  IF _reassign AND _replacement IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.team_members
    WHERE id = _replacement AND workspace_key = _workspace AND removed_at IS NULL
      AND role IN ('firm_admin','deal_lead') AND id <> _member
  ) THEN RAISE EXCEPTION 'Choose an active firm admin or deal lead'; END IF;
  IF _reassign THEN
    UPDATE public.team_client_leads
      SET member_id = _replacement, set_by = _actor, updated_at = now()
      WHERE member_id = _member;
  END IF;
  IF _make_viewer THEN
    UPDATE public.team_members SET role = 'viewer', updated_at = now() WHERE id = _member;
  ELSE
    UPDATE public.team_members SET removed_at = now(), updated_at = now() WHERE id = _member;
  END IF;
END
$$;
REVOKE EXECUTE ON FUNCTION public.retire_team_member(uuid,uuid,boolean,uuid,boolean) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.retire_team_member(uuid,uuid,boolean,uuid,boolean) TO service_role;