CREATE TABLE public.company_report_runs (
 registration_number text PRIMARY KEY CHECK (registration_number ~ '^\d{13}$'),
 run_id uuid NOT NULL DEFAULT gen_random_uuid(), status text NOT NULL CHECK (status IN ('queued','running','complete','failed')),
 outcomes jsonb NOT NULL DEFAULT '{}', error_message text, actor_id uuid,
 started_at timestamptz NOT NULL DEFAULT now(), finished_at timestamptz
);
GRANT ALL ON public.company_report_runs TO service_role;
REVOKE ALL ON public.company_report_runs FROM anon, authenticated;
ALTER TABLE public.company_report_runs ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.company_report_run_start(_reg text, _actor uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE token uuid := gen_random_uuid(); BEGIN
 INSERT INTO public.company_report_runs(registration_number,run_id,status,actor_id) VALUES(_reg,token,'running',_actor)
 ON CONFLICT(registration_number) DO UPDATE SET run_id=token,status='running',outcomes='{}',error_message=NULL,actor_id=_actor,started_at=now(),finished_at=NULL;
 RETURN token; END $$;
CREATE FUNCTION public.company_report_run_finish(_reg text,_run uuid,_outcomes jsonb,_error text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN UPDATE public.company_report_runs SET status=CASE WHEN _error IS NULL THEN 'complete' ELSE 'failed' END,outcomes=_outcomes,error_message=_error,finished_at=now() WHERE registration_number=_reg AND run_id=_run; RETURN FOUND; END $$;
CREATE FUNCTION public.company_report_run_queued() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN IF NEW.status='complete' AND OLD.status IS DISTINCT FROM 'complete' THEN
 INSERT INTO public.company_report_runs(registration_number,status,actor_id) VALUES(NEW.registration_number,'queued',NEW.started_by)
 ON CONFLICT(registration_number) DO UPDATE SET run_id=gen_random_uuid(),status='queued',outcomes='{}',error_message=NULL,actor_id=NEW.started_by,started_at=now(),finished_at=NULL;
 END IF; RETURN NEW; END $$;
CREATE TRIGGER company_report_run_after_extract AFTER UPDATE OF status ON public.dbd_extraction_jobs FOR EACH ROW EXECUTE FUNCTION public.company_report_run_queued();
CREATE FUNCTION public.report_deliver_auto(_order uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE o public.report_orders; keys text[]; at timestamptz:=now(); k text; BEGIN
 SELECT * INTO o FROM public.report_orders WHERE id=_order FOR UPDATE;
 IF o.id IS NULL OR o.status NOT IN ('paid','generated') THEN RETURN NULL; END IF;
 keys:=CASE o.kind WHEN 'financials' THEN ARRAY['statements'] WHEN 'bundle' THEN ARRAY['statements','valuation'] WHEN 'pnl' THEN ARRAY['pnl'] WHEN 'risk' THEN ARRAY['risk'] WHEN 'valuation' THEN ARRAY['valuation'] ELSE ARRAY[]::text[] END;
 IF cardinality(keys)=0 THEN RETURN NULL; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.startups s JOIN public.dbd_company_records d ON d.registration_number=public.dbd_norm_reg(s.registered_number) WHERE s.id=o.startup_id) THEN RETURN NULL; END IF;
 FOREACH k IN ARRAY keys LOOP
 IF NOT EXISTS(SELECT 1 FROM public.company_report_records r WHERE r.company_id=o.startup_id AND r.report_key=k AND r.generated_at IS NOT NULL AND r.status IN ('generated','ready')) THEN RETURN NULL; END IF;
 END LOOP;
 UPDATE public.report_orders SET status='delivered',generated_at=coalesce(generated_at,at),delivered_at=at,delivered_by=NULL WHERE id=o.id RETURNING * INTO o;
 UPDATE public.company_report_records SET status='ready',authorised_at=at WHERE company_id=o.startup_id AND report_key=ANY(keys);
 IF 'statements'=ANY(keys) THEN UPDATE public.financial_statements SET verified_status='verified' WHERE startup_id=o.startup_id; END IF;
 INSERT INTO public.report_order_events(order_id,event,actor_id,note) VALUES(o.id,'published',NULL,'Delivered automatically');
 RETURN to_jsonb(o); END $$;
REVOKE ALL ON FUNCTION public.company_report_run_start(text,uuid), public.company_report_run_finish(text,uuid,jsonb,text),public.company_report_run_queued(),public.report_deliver_auto(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.company_report_run_start(text,uuid),public.company_report_run_finish(text,uuid,jsonb,text),public.report_deliver_auto(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.create_report_order(_uid uuid, _company uuid, _kind text, _due timestamp with time zone)
 RETURNS report_orders
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE o public.report_orders; k text; q jsonb; ctl boolean; corp boolean;
BEGIN
 IF _kind = 'shareholders' THEN RAISE EXCEPTION 'Not available'; END IF;
 IF auth.uid() IS NOT NULL AND auth.uid() <> _uid AND auth.role() <> 'service_role' THEN RAISE EXCEPTION 'Not your account'; END IF;
 ctl := public.report_control_account(_uid);
 corp := EXISTS (SELECT 1 FROM public.report_corporate_plan(_uid));
 IF NOT public.verification_owner(_uid, _company) OR (coalesce(public.account_role_of(_uid), '') NOT IN ('seller','admin') AND NOT corp) THEN RAISE EXCEPTION 'Not your company'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.startups WHERE id=_company AND public.dbd_norm_reg(registered_number) ~ '^\d{13}$') THEN RAISE EXCEPTION 'No Thai company registration number'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('report:' || _uid::text, 0));
 IF ctl THEN PERFORM pg_advisory_xact_lock(hashtextextended('report:control', 0)); END IF;
 SELECT * INTO o FROM public.report_orders WHERE startup_id = _company AND kind = _kind AND status IN ('paid','generated') ORDER BY paid_at DESC LIMIT 1;
 IF FOUND THEN RETURN o; END IF;
 k := CASE WHEN _kind = 'financials' THEN 'statements' ELSE _kind END;
 IF _kind = 'bundle' THEN q := jsonb_build_object('amount', 22000, 'method', 'Manual', 'group', CASE WHEN ctl THEN 'control' ELSE 'plan' END);
 ELSE q := public.report_quote(_uid, k, 'seller'); END IF;
 IF q->>'method' = 'Quote' THEN RAISE EXCEPTION 'Ask PitchSnack for a quote'; END IF;
 IF q->>'method' = 'Plan' AND q->>'group' = 'corporate' THEN
  INSERT INTO public.plan_usage(user_id, kind, ref, term_start) VALUES (_uid, 'report:seller:' || k, _company::text, (q->>'quarterStart')::timestamptz);
 ELSIF q->>'method' = 'Plan' AND q->>'group' = 'plan' THEN
  INSERT INTO public.plan_usage(user_id, kind, ref, term_start) VALUES (_uid, 'report:' || k, _company::text, (q->>'quarterStart')::timestamptz);
 END IF;
 INSERT INTO public.report_orders(startup_id, kind, amount, currency, status, paid_at, due_at, method, payment_ref, ordered_by, via)
 VALUES (_company, _kind, (q->>'amount')::numeric, 'THB', 'paid', now(), _due, q->>'method', 'MAN-' || substr(gen_random_uuid()::text, 1, 8), _uid, CASE WHEN ctl THEN 'control' END) RETURNING * INTO o;
 RETURN o;
END $function$;

CREATE OR REPLACE FUNCTION public.buyer_company_open(_uid uuid, _pipeline uuid, _company uuid, _report text, _pay boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE d public.deal_pipelines; q jsonb; ctl boolean; corp boolean; k text; o public.report_orders; oid uuid; via_text text; okreg boolean;
BEGIN
 IF auth.uid() IS NOT NULL AND auth.uid() <> _uid AND auth.role() <> 'service_role' THEN RAISE EXCEPTION 'Not your account'; END IF;
 IF _report = 'shareholders' THEN RAISE EXCEPTION 'Not available'; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.report_prices WHERE report_key = _report) THEN RAISE EXCEPTION 'Invalid report'; END IF;
 SELECT * INTO d FROM public.deal_pipelines WHERE id = _pipeline FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Deal unavailable'; END IF;
 ctl := public.report_control_account(_uid);
 corp := EXISTS (SELECT 1 FROM public.report_corporate_plan(_uid));
 IF NOT public.verification_owner(_uid, d.startup_id) OR (coalesce(public.account_role_of(_uid), '') NOT IN ('seller','admin') AND NOT corp AND NOT ctl) OR NOT public.reports_pipeline_nda(_pipeline, d.buyer_user_id) THEN RAISE EXCEPTION 'An approved active NDA is required'; END IF;
 SELECT EXISTS (SELECT 1 FROM public.startups s JOIN public.investors iv ON public.dbd_norm_reg(iv.registration_no) = s.buyer_company_reg JOIN public.buyer_profiles bp ON bp.investor_id = iv.id WHERE s.id = _company AND bp.user_id = d.buyer_user_id) INTO okreg;
 IF NOT okreg THEN RAISE EXCEPTION 'Not this deal''s buyer company'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.startups WHERE id=_company AND public.dbd_norm_reg(registered_number) ~ '^\d{13}$') THEN RAISE EXCEPTION 'No Thai company registration number'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('report:' || _uid::text, 0));
 IF ctl THEN PERFORM pg_advisory_xact_lock(hashtextextended('report:control', 0)); END IF;
 IF EXISTS (SELECT 1 FROM public.buyer_report_access WHERE company_id = _company AND buyer_id = _uid AND report_key = _report) THEN RETURN jsonb_build_object('reopened', true); END IF;
 q := public.report_quote(_uid, _report, 'seller');
 IF q->>'method' = 'Quote' THEN RAISE EXCEPTION 'Ask PitchSnack for a quote'; END IF;
 IF q->>'method' NOT IN ('Plan','Free period') AND NOT _pay THEN RAISE EXCEPTION 'No free reports left this quarter'; END IF;
 IF q->>'method' = 'Plan' THEN
  INSERT INTO public.plan_usage(user_id, kind, ref, term_start)
  SELECT _uid, CASE WHEN q->>'group' = 'corporate' THEN 'report:seller:' ELSE 'report:' END || _report, _company::text, (q->>'quarterStart')::timestamptz
  WHERE q->>'group' IN ('plan','corporate') AND NOT EXISTS (SELECT 1 FROM public.plan_usage WHERE user_id = _uid AND kind = CASE WHEN q->>'group' = 'corporate' THEN 'report:seller:' ELSE 'report:' END || _report AND ref = _company::text AND term_start = (q->>'quarterStart')::timestamptz);
 END IF;
 IF _report <> 'verification' THEN
  k := CASE WHEN _report = 'statements' THEN 'financials' ELSE _report END;
  SELECT * INTO o FROM public.report_orders WHERE startup_id = _company AND kind = k AND status NOT IN ('cancelled','refunded') ORDER BY paid_at DESC LIMIT 1;
  IF FOUND THEN oid := o.id;
  ELSE
   INSERT INTO public.report_orders(startup_id, kind, amount, currency, status, paid_at, due_at, method, payment_ref, ordered_by, via)
   VALUES (_company, k, coalesce((q->>'amount')::numeric, 0), 'THB', CASE WHEN EXISTS (SELECT 1 FROM public.company_report_records WHERE company_id = _company AND report_key = _report AND generated_at IS NOT NULL) THEN 'generated' ELSE 'paid' END, now(), public.verification_business_due(now(), 1), q->>'method', 'MAN-' || substr(gen_random_uuid()::text, 1, 8), _uid, CASE WHEN ctl THEN 'control' END)
   RETURNING id INTO oid;
  END IF;
 END IF;
 via_text := CASE WHEN ctl THEN 'control' WHEN q->>'method' = 'Free period' THEN 'free_period' WHEN q->>'method' = 'Plan' THEN 'plan' ELSE 'paid' END;
 INSERT INTO public.buyer_report_access(company_id, buyer_id, pipeline_id, report_key, via, method, order_id) VALUES (_company, _uid, _pipeline, _report, via_text, q->>'method', oid);
 RETURN jsonb_build_object('reopened', false, 'method', q->>'method', 'group', q->>'group');
END $function$;

CREATE OR REPLACE FUNCTION public.reports_open_plan(_buyer uuid, _pipeline uuid, _report text, _plan_key text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE d public.deal_pipelines; q jsonb; a public.buyer_report_access; via_text text; ctl boolean; corp boolean; oid uuid;
BEGIN
 IF _report = 'shareholders' THEN RAISE EXCEPTION 'Not available'; END IF;
 IF auth.uid() IS NOT NULL AND auth.uid() <> _buyer AND auth.role() <> 'service_role' THEN RAISE EXCEPTION 'Not your account'; END IF;
 ctl := public.report_control_account(_buyer);
 corp := EXISTS (SELECT 1 FROM public.report_corporate_plan(_buyer));
 IF (coalesce(public.account_role_of(_buyer), '') <> 'buyer' AND NOT ctl AND NOT corp) OR NOT public.reports_pipeline_nda(_pipeline, _buyer) THEN RAISE EXCEPTION 'An approved active NDA is required'; END IF;
 SELECT * INTO d FROM public.deal_pipelines WHERE id = _pipeline FOR SHARE;
 IF NOT EXISTS(SELECT 1 FROM public.startups WHERE id=d.startup_id AND public.dbd_norm_reg(registered_number) ~ '^\d{13}$') THEN RAISE EXCEPTION 'No Thai company registration number'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('report:' || _buyer::text, 0));
 IF ctl THEN PERFORM pg_advisory_xact_lock(hashtextextended('report:control', 0)); END IF;
 IF NOT EXISTS (SELECT 1 FROM public.report_prices WHERE report_key = _report) THEN RAISE EXCEPTION 'Invalid report'; END IF;
 SELECT * INTO a FROM public.buyer_report_access WHERE company_id = d.startup_id AND buyer_id = _buyer AND report_key = _report;
 IF FOUND THEN RETURN jsonb_build_object('reopened', true); END IF;
 IF EXISTS (SELECT 1 FROM public.report_shares WHERE pipeline_id = _pipeline AND buyer_id = _buyer AND revoked_at IS NULL AND (_report = ANY(report_keys) OR (_report = 'statements' AND financials) OR (_report = 'valuation' AND valuation))) THEN RETURN jsonb_build_object('shared', true); END IF;
 q := public.report_quote(_buyer, _report, 'buyer');
 IF q->>'method' NOT IN ('Plan','Free period') THEN RAISE EXCEPTION 'No free reports left this quarter'; END IF;
 IF q->>'method' = 'Plan' AND q->>'group' = 'corporate' THEN
  INSERT INTO public.plan_usage(user_id, kind, ref, term_start) SELECT _buyer, 'report:buyer:' || _report, d.startup_id::text, (q->>'quarterStart')::timestamptz
  WHERE NOT EXISTS (SELECT 1 FROM public.plan_usage WHERE user_id = _buyer AND kind = 'report:buyer:' || _report AND ref = d.startup_id::text AND term_start = (q->>'quarterStart')::timestamptz);
 ELSIF q->>'method' = 'Plan' AND q->>'group' = 'plan' THEN
  INSERT INTO public.plan_usage(user_id, kind, ref, term_start) SELECT _buyer, 'report:' || _report, d.startup_id::text, (q->>'quarterStart')::timestamptz
  WHERE NOT EXISTS (SELECT 1 FROM public.plan_usage WHERE user_id = _buyer AND kind = 'report:' || _report AND ref = d.startup_id::text AND term_start = (q->>'quarterStart')::timestamptz);
 END IF;
 via_text := CASE WHEN ctl THEN 'control' WHEN q->>'method' = 'Free period' THEN 'free_period' ELSE 'plan' END;
 IF _report NOT IN ('verification','credit','shareholders') THEN
 INSERT INTO public.report_orders(startup_id,kind,amount,currency,status,paid_at,due_at,method,payment_ref,ordered_by,via)
 VALUES(d.startup_id,CASE WHEN _report='statements' THEN 'financials' ELSE _report END,coalesce((q->>'amount')::numeric,0),'THB','paid',now(),public.verification_business_due(now(),1),q->>'method','MAN-'||substr(gen_random_uuid()::text,1,8),_buyer,CASE WHEN ctl THEN 'control' END) RETURNING id INTO oid;
 INSERT INTO public.report_order_events(order_id,event,actor_id,note) VALUES(oid,'paid',_buyer,q->>'method');
 END IF;
 INSERT INTO public.buyer_report_access(company_id,buyer_id,pipeline_id,report_key,via,method,order_id) VALUES(d.startup_id,_buyer,_pipeline,_report,via_text,q->>'method',oid);
 IF _report = 'verification' THEN
  INSERT INTO public.company_verifications(company_id, status, requested_by, started_at, ready_by) VALUES (d.startup_id, 'checking', _buyer, now(), public.verification_business_due(now(), 1))
  ON CONFLICT (company_id) DO UPDATE SET status = CASE WHEN company_verifications.status IN ('not_ordered','waiting_payment') THEN 'checking' ELSE company_verifications.status END;
 ELSE
  INSERT INTO public.company_report_records(company_id, report_key, status, ready_by) VALUES (d.startup_id, _report, 'in_progress', public.verification_business_due(now(), 1)) ON CONFLICT (company_id, report_key) DO NOTHING;
 END IF;
 RETURN jsonb_build_object('reopened', false, 'method', q->>'method', 'group', q->>'group');
END $function$;
