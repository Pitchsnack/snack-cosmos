CREATE OR REPLACE FUNCTION public.can_read_message_thread(_uid uuid, _key text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE p record; c record;
BEGIN
  IF _uid IS NULL THEN RETURN false; END IF;
  IF _key LIKE 'a:%' THEN
    RETURN substring(_key from 3) = _uid::text OR public.is_control(_uid);
  END IF;
  IF _key LIKE 'p:%' THEN
    SELECT * INTO p FROM public.deal_pipelines WHERE id::text = substring(_key from 3);
    IF NOT FOUND OR p.nda_approved_at IS NULL THEN RETURN false; END IF;
    RETURN p.buyer_user_id = _uid
      OR EXISTS (SELECT 1 FROM public.startup_users su WHERE su.startup_id = p.startup_id AND su.user_id = _uid)
      OR EXISTS (SELECT 1 FROM public.startup_ownership o JOIN public.startups s ON s.id = o.startup_id
                 WHERE o.startup_id = p.startup_id AND o.owning_agent_user_id = _uid AND s.run_by = 'pitchsnack');
  END IF;
  IF _key LIKE 'e:%' THEN
    SELECT * INTO c FROM public.advisor_conversations WHERE id::text = substring(_key from 3);
    IF NOT FOUND THEN RETURN false; END IF;
    IF EXISTS (SELECT 1 FROM public.advisor_firms f WHERE f.id = c.firm_profile_id AND f.owner_user_id = _uid) THEN RETURN true; END IF;
    IF c.client_side = 'seller' THEN
      RETURN EXISTS (SELECT 1 FROM public.startup_ownership o WHERE o.startup_id = c.client_org_id AND o.owning_agent_user_id = _uid)
        OR EXISTS (SELECT 1 FROM public.startup_users su WHERE su.startup_id = c.client_org_id AND su.user_id = _uid);
    END IF;
    RETURN EXISTS (SELECT 1 FROM public.buyer_profiles b WHERE b.investor_id = c.client_org_id AND b.user_id = _uid);
  END IF;
  RETURN false;
END $function$;