CREATE OR REPLACE FUNCTION public.reports_open_plan(_buyer uuid, _pipeline uuid, _report text, _plan_key text, _pay boolean)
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
 IF q->>'method' NOT IN ('Plan','Free period') AND NOT _pay THEN RAISE EXCEPTION 'No free reports left this quarter'; END IF;
 IF q->>'method' = 'Plan' AND q->>'group' = 'corporate' THEN
  INSERT INTO public.plan_usage(user_id, kind, ref, term_start) SELECT _buyer, 'report:buyer:' || _report, d.startup_id::text, (q->>'quarterStart')::timestamptz
  WHERE NOT EXISTS (SELECT 1 FROM public.plan_usage WHERE user_id = _buyer AND kind = 'report:buyer:' || _report AND ref = d.startup_id::text AND term_start = (q->>'quarterStart')::timestamptz);
 ELSIF q->>'method' = 'Plan' AND q->>'group' = 'plan' THEN
  INSERT INTO public.plan_usage(user_id, kind, ref, term_start) SELECT _buyer, 'report:' || _report, d.startup_id::text, (q->>'quarterStart')::timestamptz
  WHERE NOT EXISTS (SELECT 1 FROM public.plan_usage WHERE user_id = _buyer AND kind = 'report:' || _report AND ref = d.startup_id::text AND term_start = (q->>'quarterStart')::timestamptz);
 END IF;
 via_text := CASE WHEN ctl THEN 'control' WHEN q->>'method' = 'Free period' THEN 'free_period' WHEN q->>'method'='Plan' THEN 'plan' ELSE 'paid' END;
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

REVOKE ALL ON FUNCTION public.reports_open_plan(uuid,uuid,text,text,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.reports_open_plan(uuid,uuid,text,text,boolean) TO service_role;
