CREATE UNIQUE INDEX IF NOT EXISTS deal_pipelines_listing_buyer_investor_key ON public.deal_pipelines (hidden_profile_id, buyer_user_id, investor_id) NULLS NOT DISTINCT;
ALTER TABLE public.deal_pipelines DROP CONSTRAINT IF EXISTS deal_pipelines_hidden_profile_id_buyer_user_id_key;

CREATE OR REPLACE FUNCTION public.acts_for_investor(_uid uuid, _investor uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.buyer_profiles WHERE user_id=_uid AND investor_id=_investor)
      OR EXISTS (SELECT 1 FROM public.investor_ownership o JOIN public.investors i ON i.id=o.investor_id
                 WHERE o.owning_agent_user_id=_uid AND o.investor_id=_investor AND i.wizard->>'admin_profile'='true')
$$;
REVOKE EXECUTE ON FUNCTION public.acts_for_investor(uuid, uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.acts_for_investor(uuid, uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.nda_request_commit(_listing uuid, _startup uuid, _actor uuid, _invitation uuid, _message text DEFAULT NULL::text, _investor uuid DEFAULT NULL::uuid)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE i public.listing_invitations; p public.deal_pipelines; ts timestamptz := now(); changed boolean := false; inv uuid := _investor;
BEGIN
 IF inv IS NULL THEN SELECT investor_id INTO inv FROM public.buyer_profiles WHERE user_id=_actor; END IF;
 IF _investor IS NOT NULL AND NOT public.acts_for_investor(_actor,_investor) THEN RAISE EXCEPTION 'You cannot act for this buyer profile'; END IF;
 IF _invitation IS NOT NULL THEN
  SELECT * INTO i FROM public.listing_invitations WHERE id=_invitation FOR UPDATE;
  IF NOT FOUND OR i.hidden_profile_id<>_listing OR i.withdrawn_at IS NOT NULL OR i.closed_at IS NOT NULL THEN RAISE EXCEPTION 'This NDA has changed. The list is up to date.'; END IF;
  IF i.investor_id IS NOT NULL THEN
   IF NOT public.acts_for_investor(_actor,i.investor_id) THEN RAISE EXCEPTION 'This NDA has changed. The list is up to date.'; END IF;
   inv := i.investor_id;
  END IF;
 END IF;
 INSERT INTO public.deal_pipelines(hidden_profile_id,startup_id,buyer_user_id,investor_id,buyer_message,status) VALUES(_listing,_startup,_actor,inv,_message,'active') ON CONFLICT(hidden_profile_id,buyer_user_id,investor_id) DO NOTHING RETURNING * INTO p;
 IF FOUND THEN changed:=true;
 ELSE
  SELECT * INTO p FROM public.deal_pipelines WHERE hidden_profile_id=_listing AND buyer_user_id=_actor AND investor_id IS NOT DISTINCT FROM inv FOR UPDATE;
  IF p.status IN ('withdrawn','declined') THEN UPDATE public.deal_pipelines SET status='active',nda_requested_at=ts,nda_approved_at=NULL,buyer_message=_message WHERE id=p.id; changed:=true; END IF;
 END IF;
 IF _invitation IS NOT NULL AND p.nda_approved_at IS NULL AND p.status NOT IN ('ended','revoked') THEN UPDATE public.listing_invitations SET pipeline_id=p.id,buyer_choice='open',viewed_at=coalesce(viewed_at,ts) WHERE id=_invitation; END IF;
 RETURN jsonb_build_object('id',p.id,'changed',changed);
END $function$;
REVOKE EXECUTE ON FUNCTION public.nda_request_commit(uuid,uuid,uuid,uuid,text,uuid) FROM public, anon, authenticated;
DROP FUNCTION IF EXISTS public.nda_request_commit(uuid,uuid,uuid,uuid,text);