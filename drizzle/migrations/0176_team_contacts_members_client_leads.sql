CREATE TABLE public.team_workspaces (
  key text PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('control','advisor_firm')),
  firm_id uuid REFERENCES public.advisor_firms(id) ON DELETE CASCADE,
  team text NOT NULL,
  name text,
  position text,
  email text NOT NULL,
  phone text,
  address text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((kind = 'control' AND key = 'control' AND firm_id IS NULL) OR (kind = 'advisor_firm' AND key = 'firm:' || firm_id::text AND firm_id IS NOT NULL))
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.team_workspaces TO authenticated;
GRANT ALL ON public.team_workspaces TO service_role;

CREATE TABLE public.team_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_key text NOT NULL REFERENCES public.team_workspaces(key) ON DELETE CASCADE,
  name text NOT NULL,
  position text NOT NULL,
  work_email text NOT NULL,
  work_phone text,
  role text NOT NULL CHECK (role IN ('firm_admin','deal_lead','viewer')),
  removed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.team_members TO authenticated;
GRANT ALL ON public.team_members TO service_role;

CREATE TABLE public.team_client_leads (
  workspace_key text NOT NULL REFERENCES public.team_workspaces(key) ON DELETE CASCADE,
  client_kind text NOT NULL CHECK (client_kind IN ('seller','buyer')),
  client_id uuid NOT NULL,
  member_id uuid REFERENCES public.team_members(id) ON DELETE RESTRICT,
  set_by uuid NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_key, client_kind, client_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.team_client_leads TO authenticated;
GRANT ALL ON public.team_client_leads TO service_role;

CREATE INDEX team_members_workspace_active_idx ON public.team_members (workspace_key, created_at) WHERE removed_at IS NULL;
CREATE INDEX team_client_leads_member_idx ON public.team_client_leads (member_id) WHERE member_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.can_manage_team_workspace(_workspace_key text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN _workspace_key = 'control' THEN
      public.is_control((select auth.uid())) AND public.account_role_of((select auth.uid())) = 'admin'
    WHEN _workspace_key LIKE 'firm:%' THEN
      EXISTS (
        SELECT 1 FROM public.advisor_firms f
        WHERE f.id = substring(_workspace_key from 6)::uuid
          AND f.owner_user_id = (select auth.uid())
      )
    ELSE false
  END
$$;
REVOKE EXECUTE ON FUNCTION public.can_manage_team_workspace(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.can_manage_team_workspace(text) TO authenticated, service_role;

ALTER TABLE public.team_workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_client_leads ENABLE ROW LEVEL SECURITY;

CREATE POLICY team_workspace_manager_all ON public.team_workspaces
  FOR ALL TO authenticated
  USING (public.can_manage_team_workspace(key))
  WITH CHECK (public.can_manage_team_workspace(key));
CREATE POLICY team_member_manager_all ON public.team_members
  FOR ALL TO authenticated
  USING (public.can_manage_team_workspace(workspace_key))
  WITH CHECK (public.can_manage_team_workspace(workspace_key));
CREATE POLICY team_client_lead_manager_all ON public.team_client_leads
  FOR ALL TO authenticated
  USING (public.can_manage_team_workspace(workspace_key))
  WITH CHECK (public.can_manage_team_workspace(workspace_key));

CREATE OR REPLACE FUNCTION public.team_member_lead_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND (NEW.role = 'viewer' OR NEW.removed_at IS NOT NULL) AND EXISTS (
    SELECT 1 FROM public.team_client_leads l
    WHERE l.member_id = NEW.id
  ) THEN
    RAISE EXCEPTION 'Reassign this member''s clients first';
  END IF;
  RETURN NEW;
END
$$;
CREATE TRIGGER team_member_lead_guard_trigger
BEFORE UPDATE ON public.team_members
FOR EACH ROW EXECUTE FUNCTION public.team_member_lead_guard();

CREATE OR REPLACE FUNCTION public.team_client_lead_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.member_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.team_members m
    WHERE m.id = NEW.member_id
      AND m.workspace_key = NEW.workspace_key
      AND m.removed_at IS NULL
      AND m.role IN ('firm_admin','deal_lead')
  ) THEN
    RAISE EXCEPTION 'A client lead must be an active firm admin or deal lead in the same workspace';
  END IF;
  RETURN NEW;
END
$$;
CREATE TRIGGER team_client_lead_guard_trigger
BEFORE INSERT OR UPDATE ON public.team_client_leads
FOR EACH ROW EXECUTE FUNCTION public.team_client_lead_guard();

INSERT INTO public.team_workspaces (key, kind, team, email, address)
VALUES ('control', 'control', 'PitchSnack team', 'support@pitchsnack.com', 'Bangkok, Thailand');

ALTER TABLE public.deal_discussion_actions DROP CONSTRAINT deal_discussion_actions_action_check;
ALTER TABLE public.deal_discussion_actions ADD CONSTRAINT deal_discussion_actions_action_check CHECK (action IN ('call','visit','email'));
COMMENT ON TABLE public.deal_discussion_actions IS 'Private per-user Call, Email and Visit presses for the commercial-discussion dots; message and report completion use their existing records.';