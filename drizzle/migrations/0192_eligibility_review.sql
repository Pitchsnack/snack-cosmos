ALTER TABLE public.startups ADD COLUMN eligibility_review_enabled boolean NOT NULL DEFAULT false, ADD COLUMN eligibility_review_updated_at timestamptz, ADD COLUMN eligibility_review_updated_by uuid;

CREATE FUNCTION public.eligibility_review_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE managed boolean;
BEGIN
 managed := NEW.run_by::text = 'pitchsnack' AND NEW.buyer_company_reg IS NULL AND NEW.buyer_company_ref IS NULL;
 IF TG_OP='INSERT' THEN
  IF NEW.eligibility_review_enabled THEN RAISE EXCEPTION 'Eligibility review changes require Control'; END IF;
  RETURN NEW;
 END IF;
 -- A business that stops being Managed by PitchSnack loses the review by itself.
 IF OLD.eligibility_review_enabled AND NEW.eligibility_review_enabled AND NOT managed THEN
  NEW.eligibility_review_enabled := false; NEW.eligibility_review_updated_at := now(); NEW.eligibility_review_updated_by := auth.uid();
  RETURN NEW;
 END IF;
 IF NEW.eligibility_review_enabled IS DISTINCT FROM OLD.eligibility_review_enabled THEN
  IF coalesce(current_setting('app.eligibility_review_write',true),'')<>'on' OR NOT coalesce(public.is_control(auth.uid()),false) THEN RAISE EXCEPTION 'Eligibility review changes require Control'; END IF;
  IF NOT managed THEN RAISE EXCEPTION 'Eligibility review is only for businesses Managed by PitchSnack'; END IF;
  NEW.eligibility_review_updated_at := now(); NEW.eligibility_review_updated_by := auth.uid();
 ELSIF (NEW.eligibility_review_updated_at, NEW.eligibility_review_updated_by) IS DISTINCT FROM (OLD.eligibility_review_updated_at, OLD.eligibility_review_updated_by) THEN
  NEW.eligibility_review_updated_at := OLD.eligibility_review_updated_at; NEW.eligibility_review_updated_by := OLD.eligibility_review_updated_by;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.eligibility_review_guard() FROM public, anon, authenticated;
CREATE TRIGGER eligibility_review_guard BEFORE INSERT OR UPDATE ON public.startups FOR EACH ROW EXECUTE FUNCTION public.eligibility_review_guard();

CREATE FUNCTION public.eligibility_review_set(_startup uuid, _on boolean) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s record;
BEGIN
 IF NOT coalesce(public.is_control(auth.uid()),false) THEN RAISE EXCEPTION 'Eligibility review changes require Control'; END IF;
 SELECT id, tenant_id, run_by::text AS rb, buyer_company_reg, buyer_company_ref, eligibility_review_enabled INTO s FROM public.startups WHERE id=_startup FOR UPDATE;
 IF NOT FOUND OR s.rb IS DISTINCT FROM 'pitchsnack' OR s.buyer_company_reg IS NOT NULL OR s.buyer_company_ref IS NOT NULL THEN RAISE EXCEPTION 'Eligibility review is only for businesses Managed by PitchSnack'; END IF;
 IF s.eligibility_review_enabled = _on THEN RETURN false; END IF;
 PERFORM set_config('app.eligibility_review_write','on',true);
 UPDATE public.startups SET eligibility_review_enabled=_on WHERE id=_startup;
 PERFORM set_config('app.eligibility_review_write','',true);
 INSERT INTO public.audit_logs(tenant_id,entity_type,entity_id,action,performed_by,old_value,new_value)
 VALUES(s.tenant_id,'startup',_startup,CASE WHEN _on THEN 'eligibility_review_on' ELSE 'eligibility_review_off' END,auth.uid(),jsonb_build_object('eligibility_review_enabled',NOT _on),jsonb_build_object('eligibility_review_enabled',_on));
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.eligibility_review_set(uuid,boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.eligibility_review_set(uuid,boolean) TO authenticated, service_role;

CREATE TABLE public.client_eligibility_criteria (
 client_kind text NOT NULL,
 client_id uuid NOT NULL,
 require_verified boolean NOT NULL DEFAULT true,
 buyer_types_enabled boolean NOT NULL DEFAULT false,
 buyer_types text[] NOT NULL DEFAULT '{}',
 min_ticket_enabled boolean NOT NULL DEFAULT false,
 min_ticket_band text,
 geography_enabled boolean NOT NULL DEFAULT false,
 geographies text[] NOT NULL DEFAULT '{}',
 exclude_enabled boolean NOT NULL DEFAULT false,
 exclude_terms text NOT NULL DEFAULT '',
 reviewer_member_id uuid REFERENCES public.team_members(id),
 answer_days integer NOT NULL DEFAULT 5 CHECK (answer_days IN (3,5)),
 updated_at timestamptz NOT NULL DEFAULT now(),
 updated_by uuid,
 PRIMARY KEY (client_kind, client_id)
);
CREATE INDEX client_eligibility_criteria_reviewer_idx ON public.client_eligibility_criteria(reviewer_member_id);
GRANT ALL ON public.client_eligibility_criteria TO service_role;
ALTER TABLE public.client_eligibility_criteria ENABLE ROW LEVEL SECURITY;

CREATE SEQUENCE public.eligibility_review_ref_seq START 1001;
CREATE TABLE public.eligibility_reviews (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 ref_no text NOT NULL UNIQUE DEFAULT ('EOI-' || nextval('public.eligibility_review_ref_seq')),
 hidden_profile_id uuid NOT NULL REFERENCES public.hidden_profiles(id) ON DELETE CASCADE,
 startup_id uuid NOT NULL REFERENCES public.startups(id) ON DELETE CASCADE,
 client_kind text,
 client_id uuid,
 buyer_user_id uuid NOT NULL,
 investor_id uuid REFERENCES public.investors(id),
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','more_info','passed','declined')),
 takeover text NOT NULL,
 funding text NOT NULL,
 alt_contact jsonb,
 auto_checks jsonb NOT NULL DEFAULT '[]',
 nda_consent text,
 client_note text,
 question_text text,
 reviewer_member_id uuid REFERENCES public.team_members(id),
 answer_days integer NOT NULL DEFAULT 5,
 due_at timestamptz NOT NULL,
 paused_at timestamptz,
 pipeline_id uuid REFERENCES public.deal_pipelines(id) ON DELETE SET NULL,
 submitted_at timestamptz NOT NULL DEFAULT now(),
 decided_at timestamptz,
 decided_by uuid,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX eligibility_reviews_one_open_idx ON public.eligibility_reviews(hidden_profile_id, buyer_user_id, coalesce(investor_id,'00000000-0000-0000-0000-000000000000'::uuid)) WHERE status IN ('pending','more_info');
CREATE INDEX eligibility_reviews_startup_idx ON public.eligibility_reviews(startup_id, status);
CREATE INDEX eligibility_reviews_buyer_idx ON public.eligibility_reviews(buyer_user_id, submitted_at DESC);
CREATE INDEX eligibility_reviews_investor_idx ON public.eligibility_reviews(investor_id);
CREATE INDEX eligibility_reviews_pipeline_idx ON public.eligibility_reviews(pipeline_id);
CREATE INDEX eligibility_reviews_reviewer_idx ON public.eligibility_reviews(reviewer_member_id);
GRANT ALL ON public.eligibility_reviews TO service_role;
GRANT USAGE ON SEQUENCE public.eligibility_review_ref_seq TO service_role;
ALTER TABLE public.eligibility_reviews ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_eligibility_reviews_updated BEFORE UPDATE ON public.eligibility_reviews FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE TABLE public.eligibility_review_messages (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 review_id uuid NOT NULL REFERENCES public.eligibility_reviews(id) ON DELETE CASCADE,
 sender_id uuid,
 from_team boolean NOT NULL DEFAULT false,
 kind text NOT NULL DEFAULT 'message' CHECK (kind IN ('message','decision')),
 body text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX eligibility_review_messages_review_idx ON public.eligibility_review_messages(review_id, created_at);
GRANT ALL ON public.eligibility_review_messages TO service_role;
ALTER TABLE public.eligibility_review_messages ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.eligibility_review_reads (
 review_id uuid NOT NULL REFERENCES public.eligibility_reviews(id) ON DELETE CASCADE,
 user_id uuid NOT NULL,
 read_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (review_id, user_id)
);
GRANT ALL ON public.eligibility_review_reads TO service_role;
ALTER TABLE public.eligibility_review_reads ENABLE ROW LEVEL SECURITY;

-- Control's decision, in one step. Passing creates the usual NDA request for the client.
CREATE FUNCTION public.eligibility_review_decide(_id uuid, _actor uuid, _action text, _note text DEFAULT NULL, _question text DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.eligibility_reviews; res jsonb; pid uuid;
BEGIN
 IF NOT coalesce(public.is_control(_actor),false) THEN RAISE EXCEPTION 'Only PitchSnack can review this'; END IF;
 IF _action NOT IN ('decline','pass','ask') THEN RAISE EXCEPTION 'Unknown decision'; END IF;
 SELECT * INTO r FROM public.eligibility_reviews WHERE id=_id FOR UPDATE;
 IF NOT FOUND OR r.status NOT IN ('pending','more_info') THEN RAISE EXCEPTION 'This review has changed. The list is up to date.'; END IF;
 IF _action='ask' THEN
  IF coalesce(btrim(_question),'')='' THEN RAISE EXCEPTION 'Write a question for the buyer'; END IF;
  UPDATE public.eligibility_reviews SET status='more_info', question_text=btrim(_question), paused_at=coalesce(paused_at,now()) WHERE id=_id;
 ELSIF _action='decline' THEN
  UPDATE public.eligibility_reviews SET status='declined', decided_at=now(), decided_by=_actor, paused_at=NULL WHERE id=_id;
 ELSE
  res := public.nda_request_commit(r.hidden_profile_id, r.startup_id, r.buyer_user_id, NULL, NULL, r.investor_id);
  pid := (res->>'id')::uuid;
  IF r.nda_consent IS NOT NULL THEN
   UPDATE public.deal_pipeline_events SET note=r.nda_consent WHERE pipeline_id=pid AND event='nda_requested' AND actor_id=r.buyer_user_id AND note IS NULL;
  END IF;
  UPDATE public.eligibility_reviews SET status='passed', client_note=nullif(btrim(coalesce(_note,'')),''), pipeline_id=pid, decided_at=now(), decided_by=_actor, paused_at=NULL WHERE id=_id;
 END IF;
 RETURN jsonb_build_object('id',_id,'action',_action,'pipeline',pid);
END $$;
REVOKE ALL ON FUNCTION public.eligibility_review_decide(uuid,uuid,text,text,text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.eligibility_review_decide(uuid,uuid,text,text,text) TO service_role;