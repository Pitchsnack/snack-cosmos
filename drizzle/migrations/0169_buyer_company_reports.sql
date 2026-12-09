ALTER TABLE public.startups ADD COLUMN IF NOT EXISTS buyer_company_reg text, ADD COLUMN IF NOT EXISTS buyer_company_ref text;
COMMENT ON COLUMN public.startups.buyer_company_reg IS 'Set only on hidden buyer-company report subjects (one per 13-digit registration). Never listed, owned or approved.';
COMMENT ON COLUMN public.startups.buyer_company_ref IS 'INV ref of the investor profile a hidden buyer company was made for (display only).';
CREATE UNIQUE INDEX IF NOT EXISTS startups_buyer_company_reg_key ON public.startups(buyer_company_reg) WHERE buyer_company_reg IS NOT NULL;
CREATE POLICY startups_hide_buyer_companies ON public.startups AS RESTRICTIVE FOR ALL TO authenticated USING (buyer_company_reg IS NULL) WITH CHECK (buyer_company_reg IS NULL);

CREATE OR REPLACE FUNCTION public.buyer_company_ensure(_reg text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r text := public.dbd_norm_reg(_reg); i record; sid uuid; rec public.dbd_company_records;
BEGIN
 IF r IS NULL OR r !~ '^\d{13}$' THEN RETURN NULL; END IF;
 SELECT id INTO sid FROM public.startups WHERE buyer_company_reg = r;
 IF FOUND THEN RETURN jsonb_build_object('id', sid, 'created', false); END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('buyer-company:' || r, 0));
 SELECT id INTO sid FROM public.startups WHERE buyer_company_reg = r;
 IF FOUND THEN RETURN jsonb_build_object('id', sid, 'created', false); END IF;
 SELECT iv.tenant_id, coalesce(nullif(trim(iv.legal_name),''), iv.investor_name) AS name, bp.ref_no INTO i
   FROM public.investors iv LEFT JOIN public.buyer_profiles bp ON bp.investor_id = iv.id
   WHERE public.dbd_norm_reg(iv.registration_no) = r ORDER BY bp.ref_no NULLS LAST, iv.created_at LIMIT 1;
 IF NOT FOUND OR i.tenant_id IS NULL THEN RETURN NULL; END IF;
 PERFORM set_config('app.dbd_write', 'on', true);
 INSERT INTO public.startups(tenant_id, startup_name, registered_name, registered_number, buyer_company_reg, buyer_company_ref, run_by)
 VALUES (i.tenant_id, i.name, i.name, r, r, i.ref_no, 'pitchsnack') RETURNING id INTO sid;
 SELECT * INTO rec FROM public.dbd_company_records WHERE registration_number = r;
 IF FOUND AND rec.data IS NOT NULL THEN
  PERFORM public.dbd_materialize(sid, r, rec.data);
  PERFORM public.make_register_verification(sid);
 END IF;
 RETURN jsonb_build_object('id', sid, 'created', true, 'stored', rec.registration_number IS NOT NULL);
END $$;
REVOKE ALL ON FUNCTION public.buyer_company_ensure(text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.buyer_company_ensure(text) TO service_role;

CREATE OR REPLACE FUNCTION public.buyer_company_open(_uid uuid, _pipeline uuid, _company uuid, _report text, _pay boolean) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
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
END $$;
REVOKE ALL ON FUNCTION public.buyer_company_open(uuid,uuid,uuid,text,boolean) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.buyer_company_open(uuid,uuid,uuid,text,boolean) TO service_role;