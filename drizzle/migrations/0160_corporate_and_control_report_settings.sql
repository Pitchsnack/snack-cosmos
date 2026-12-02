ALTER TABLE public.plans DROP CONSTRAINT plans_role_check;
ALTER TABLE public.plans ADD CONSTRAINT plans_role_check CHECK (role = ANY (ARRAY['seller','buyer','advisor','corporate','control']));
INSERT INTO public.plans(role,key,name,status,sort,price_type,price_thb,term_months,badge_style,card_style)
VALUES ('corporate','corporate','Corporate','hidden',1,'on_request',NULL,12,'navy_gold','navy'),
       ('control','control','Control','hidden',1,'on_request',NULL,12,'navy_gold','navy')
ON CONFLICT (role,key) DO NOTHING;

ALTER TABLE public.report_prices ADD COLUMN free_for_corporate boolean NOT NULL DEFAULT false;
ALTER TABLE public.report_prices ADD COLUMN free_for_control boolean NOT NULL DEFAULT false;

ALTER TABLE public.plan_reports ADD COLUMN seller_free_per_quarter integer NOT NULL DEFAULT 0;
ALTER TABLE public.plan_reports ADD COLUMN seller_unlimited boolean NOT NULL DEFAULT false;
ALTER TABLE public.plan_reports ADD COLUMN buyer_free_per_quarter integer NOT NULL DEFAULT 0;
ALTER TABLE public.plan_reports ADD COLUMN buyer_unlimited boolean NOT NULL DEFAULT false;
ALTER TABLE public.plan_reports ADD CONSTRAINT plan_reports_side_numbers_check CHECK (seller_free_per_quarter >= 0 AND buyer_free_per_quarter >= 0);

ALTER TABLE public.buyer_report_access DROP CONSTRAINT buyer_report_access_via_check;
ALTER TABLE public.buyer_report_access ADD CONSTRAINT buyer_report_access_via_check CHECK (via = ANY (ARRAY['plan','paid','contract','free_period','control']));
ALTER TABLE public.buyer_report_access ADD COLUMN method text;
ALTER TABLE public.report_orders ADD COLUMN via text;
ALTER TABLE public.report_orders ADD CONSTRAINT report_orders_via_check CHECK (via IS NULL OR via = 'control');
ALTER TABLE public.verification_orders ADD COLUMN via text;
ALTER TABLE public.verification_orders ADD CONSTRAINT verification_orders_via_check CHECK (via IS NULL OR via = 'control');

CREATE POLICY "own corporate plan readable" ON public.plans FOR SELECT TO authenticated
 USING (role = 'corporate' AND EXISTS (SELECT 1 FROM public.subscriptions s WHERE s.plan_id = plans.id AND s.user_id = auth.uid()));
CREATE POLICY "own corporate plan reports readable" ON public.plan_reports FOR SELECT TO authenticated
 USING (EXISTS (SELECT 1 FROM public.subscriptions s JOIN public.plans p ON p.id = s.plan_id WHERE s.plan_id = plan_reports.plan_id AND s.user_id = auth.uid() AND p.role = 'corporate'));

CREATE OR REPLACE FUNCTION public.report_control_account(_uid uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT public.is_control(_uid) AND coalesce(public.account_role_of(_uid) = 'admin', false)
$$;
CREATE OR REPLACE FUNCTION public.report_corporate_plan(_uid uuid) RETURNS TABLE(plan_id uuid, term_start timestamptz) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT s.plan_id, s.term_start FROM public.subscriptions s JOIN public.plans p ON p.id = s.plan_id
 WHERE s.user_id = _uid AND p.role = 'corporate' AND s.status = 'active' AND s.term_start <= now() AND (s.term_end IS NULL OR s.term_end > now()) LIMIT 1
$$;
CREATE OR REPLACE FUNCTION public.report_calendar_quarter(_now timestamptz DEFAULT now()) RETURNS timestamptz LANGUAGE sql STABLE SET search_path=public AS $$
 SELECT date_trunc('quarter', _now AT TIME ZONE 'Asia/Bangkok') AT TIME ZONE 'Asia/Bangkok'
$$;

DROP FUNCTION public.report_quote(uuid, text);
CREATE FUNCTION public.report_quote(_uid uuid, _key text, _side text DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.report_prices; s public.subscriptions; pr public.plan_reports; r text; side text; grp text := 'plan'; q timestamptz; n int := 0; used int := 0; unl boolean := false; free boolean; open_free boolean; corp_plan uuid; corp_start timestamptz;
BEGIN
 IF auth.uid() IS NOT NULL AND auth.uid() <> _uid AND auth.role() <> 'service_role' THEN RAISE EXCEPTION 'Not your account'; END IF;
 SELECT * INTO p FROM public.report_prices WHERE report_key = _key; IF NOT FOUND THEN RAISE EXCEPTION 'Report unavailable'; END IF;
 r := public.account_role_of(_uid);
 side := coalesce(_side, CASE WHEN r = 'buyer' THEN 'buyer' ELSE 'seller' END);
 IF side NOT IN ('seller','buyer') THEN RAISE EXCEPTION 'Invalid side'; END IF;
 open_free := p.price_type = 'free' AND (p.free_until IS NULL OR p.free_until >= (now() AT TIME ZONE 'Asia/Bangkok')::date);
 IF public.report_control_account(_uid) THEN
  grp := 'control'; q := public.report_calendar_quarter();
  SELECT x.* INTO pr FROM public.plan_reports x JOIN public.plans pl ON pl.id = x.plan_id WHERE pl.role = 'control' AND pl.key = 'control' AND x.report_key = _key;
  IF side = 'seller' THEN
   n := coalesce(pr.seller_free_per_quarter, 0); unl := coalesce(pr.seller_unlimited, false);
   IF _key = 'verification' THEN SELECT count(*) INTO used FROM public.verification_orders WHERE via = 'control' AND method = 'Plan' AND created_at >= q;
   ELSE SELECT count(*) INTO used FROM public.report_orders WHERE via = 'control' AND method = 'Plan' AND kind = CASE WHEN _key = 'statements' THEN 'financials' ELSE _key END AND paid_at >= q AND status NOT IN ('cancelled','refunded'); END IF;
  ELSE
   n := coalesce(pr.buyer_free_per_quarter, 0); unl := coalesce(pr.buyer_unlimited, false);
   SELECT count(*) INTO used FROM public.buyer_report_access WHERE via = 'control' AND method = 'Plan' AND report_key = _key AND opened_at >= q;
  END IF;
  free := open_free AND p.free_for_control;
 ELSE
  SELECT c.plan_id, c.term_start INTO corp_plan, corp_start FROM public.report_corporate_plan(_uid) c;
  IF corp_plan IS NOT NULL THEN
   grp := 'corporate'; q := public.report_quarter_start(corp_start);
   SELECT * INTO pr FROM public.plan_reports WHERE plan_id = corp_plan AND report_key = _key;
   IF side = 'seller' THEN n := coalesce(pr.seller_free_per_quarter, 0); unl := coalesce(pr.seller_unlimited, false);
    SELECT count(*) INTO used FROM public.plan_usage WHERE user_id = _uid AND kind = 'report:seller:' || _key AND term_start = q;
   ELSE n := coalesce(pr.buyer_free_per_quarter, 0); unl := coalesce(pr.buyer_unlimited, false);
    SELECT count(DISTINCT ref) INTO used FROM public.plan_usage WHERE user_id = _uid AND kind = 'report:buyer:' || _key AND term_start = q;
   END IF;
   free := open_free AND p.free_for_corporate;
  ELSE
   SELECT * INTO s FROM public.subscriptions WHERE user_id = _uid AND status = 'active' AND term_start <= now() AND (term_end IS NULL OR term_end > now()) ORDER BY term_start DESC LIMIT 1;
   IF s.id IS NOT NULL THEN q := public.report_quarter_start(s.term_start);
    SELECT x.free_per_quarter INTO n FROM public.plan_reports x JOIN public.plans pl ON pl.id = x.plan_id WHERE x.plan_id = s.plan_id AND x.report_key = _key AND pl.role = r;
    IF r = 'buyer' THEN SELECT count(DISTINCT ref) INTO used FROM public.plan_usage WHERE user_id = _uid AND kind = 'report:' || _key AND term_start = q;
    ELSE SELECT count(*) INTO used FROM public.plan_usage WHERE user_id = _uid AND kind = 'report:' || _key AND term_start = q; END IF;
   END IF;
   n := coalesce(n, 0);
   free := open_free AND CASE r WHEN 'seller' THEN p.free_for_sellers WHEN 'admin' THEN p.free_for_sellers WHEN 'buyer' THEN p.free_for_buyers ELSE false END;
  END IF;
 END IF;
 RETURN jsonb_build_object('price', p.price_thb, 'priceType', p.price_type, 'freeUntil', p.free_until, 'freePeriod', free,
  'group', grp, 'side', side, 'unlimited', unl,
  'total', CASE WHEN unl THEN NULL ELSE n END, 'left', CASE WHEN unl THEN NULL ELSE greatest(0, n - used) END, 'quarterStart', q,
  'method', CASE WHEN free THEN 'Free period' WHEN unl OR n > used THEN 'Plan' WHEN p.price_type = 'on_request' THEN 'Quote' ELSE 'Manual' END,
  'amount', CASE WHEN free OR unl OR n > used THEN 0 WHEN p.price_type = 'on_request' THEN NULL ELSE round(p.price_thb * 1.07, 2) END);
END $$;
REVOKE ALL ON FUNCTION public.report_quote(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.report_quote(uuid, text, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.reports_open_plan(_buyer uuid, _pipeline uuid, _report text, _plan_key text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE d public.deal_pipelines; q jsonb; a public.buyer_report_access; via_text text; ctl boolean; corp boolean;
BEGIN
 IF auth.uid() IS NOT NULL AND auth.uid() <> _buyer AND auth.role() <> 'service_role' THEN RAISE EXCEPTION 'Not your account'; END IF;
 ctl := public.report_control_account(_buyer);
 corp := EXISTS (SELECT 1 FROM public.report_corporate_plan(_buyer));
 IF (coalesce(public.account_role_of(_buyer), '') <> 'buyer' AND NOT ctl AND NOT corp) OR NOT public.reports_pipeline_nda(_pipeline, _buyer) THEN RAISE EXCEPTION 'An approved active NDA is required'; END IF;
 SELECT * INTO d FROM public.deal_pipelines WHERE id = _pipeline FOR SHARE;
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
 INSERT INTO public.buyer_report_access(company_id, buyer_id, pipeline_id, report_key, via, method) VALUES (d.startup_id, _buyer, _pipeline, _report, via_text, q->>'method');
 IF _report = 'verification' THEN
  INSERT INTO public.company_verifications(company_id, status, requested_by, started_at, ready_by) VALUES (d.startup_id, 'checking', _buyer, now(), public.verification_business_due(now(), 1))
  ON CONFLICT (company_id) DO UPDATE SET status = CASE WHEN company_verifications.status IN ('not_ordered','waiting_payment') THEN 'checking' ELSE company_verifications.status END;
 ELSE
  INSERT INTO public.company_report_records(company_id, report_key, status, ready_by) VALUES (d.startup_id, _report, 'in_progress', public.verification_business_due(now(), 1)) ON CONFLICT (company_id, report_key) DO NOTHING;
 END IF;
 RETURN jsonb_build_object('reopened', false, 'method', q->>'method', 'group', q->>'group');
END $$;

CREATE OR REPLACE FUNCTION public.create_report_order(_uid uuid, _company uuid, _kind text, _due timestamptz) RETURNS public.report_orders LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE o public.report_orders; k text; q jsonb; ctl boolean; corp boolean;
BEGIN
 IF auth.uid() IS NOT NULL AND auth.uid() <> _uid AND auth.role() <> 'service_role' THEN RAISE EXCEPTION 'Not your account'; END IF;
 ctl := public.report_control_account(_uid);
 corp := EXISTS (SELECT 1 FROM public.report_corporate_plan(_uid));
 IF NOT public.verification_owner(_uid, _company) OR (coalesce(public.account_role_of(_uid), '') NOT IN ('seller','admin') AND NOT corp) THEN RAISE EXCEPTION 'Not your company'; END IF;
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
END $$;

CREATE OR REPLACE FUNCTION public.create_verification_report_order(_uid uuid, _company uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE q jsonb; o public.verification_orders; ctl boolean; corp boolean; free boolean;
BEGIN
 IF auth.uid() IS NOT NULL AND auth.uid() <> _uid AND auth.role() <> 'service_role' THEN RAISE EXCEPTION 'Not your account'; END IF;
 ctl := public.report_control_account(_uid);
 corp := EXISTS (SELECT 1 FROM public.report_corporate_plan(_uid));
 IF (coalesce(public.account_role_of(_uid), '') <> 'seller' AND NOT ctl AND NOT corp) OR NOT public.verification_owner(_uid, _company) THEN RAISE EXCEPTION 'Not your company'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('report:' || _uid::text, 0));
 IF ctl THEN PERFORM pg_advisory_xact_lock(hashtextextended('report:control', 0)); END IF;
 IF EXISTS (SELECT 1 FROM public.company_verifications WHERE company_id = _company AND status = 'checking') THEN RETURN jsonb_build_object('existing', true); END IF;
 q := public.report_quote(_uid, 'verification', 'seller');
 IF q->>'method' = 'Quote' THEN RAISE EXCEPTION 'Ask PitchSnack for a quote'; END IF;
 IF q->>'method' = 'Plan' AND q->>'group' = 'corporate' THEN
  INSERT INTO public.plan_usage(user_id, kind, ref, term_start) VALUES (_uid, 'report:seller:verification', _company::text, (q->>'quarterStart')::timestamptz);
 ELSIF q->>'method' = 'Plan' AND q->>'group' = 'plan' THEN
  INSERT INTO public.plan_usage(user_id, kind, ref, term_start) VALUES (_uid, 'report:verification', _company::text, (q->>'quarterStart')::timestamptz);
 END IF;
 free := q->>'method' IN ('Plan','Free period');
 INSERT INTO public.verification_orders(company_id, ordered_by, amount, vat, total, method, status, paid_at, via)
 VALUES (_company, _uid, CASE WHEN free THEN 0 ELSE (q->>'price')::numeric END, CASE WHEN free THEN 0 ELSE round((q->>'price')::numeric * .07, 2) END, (q->>'amount')::numeric, q->>'method', 'paid', now(), CASE WHEN ctl THEN 'control' END) RETURNING * INTO o;
 INSERT INTO public.company_verifications(company_id, status, included, requested_by, started_at, ready_by) VALUES (_company, 'checking', free, _uid, now(), public.verification_business_due(now(), 2))
 ON CONFLICT (company_id) DO UPDATE SET status = 'checking', included = excluded.included, requested_by = _uid, started_at = now(), ready_by = excluded.ready_by;
 RETURN to_jsonb(o);
END $$;

CREATE OR REPLACE FUNCTION public.apply_report_price_edit(_key text, _values jsonb, _by uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE old public.report_prices; n public.report_prices; a record; summary_text text; delta jsonb; sv int; bv int;
BEGIN
 IF NOT public.is_control(_by) OR NOT public.is_account_admin(_by) THEN RAISE EXCEPTION 'Control Admin only'; END IF;
 SELECT * INTO old FROM public.report_prices WHERE report_key = _key FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION 'Report unavailable'; END IF;
 SELECT * INTO n FROM jsonb_populate_record(old, _values - 'report_key' - 'updated_at' - 'updated_by' - 'allowances' - 'sides' - '_summary');
 IF n.price_type NOT IN ('paid','free','on_request') THEN RAISE EXCEPTION 'Invalid price type'; END IF;
 IF n.price_type <> 'on_request' AND coalesce(n.price_thb, 0) <= 0 THEN RAISE EXCEPTION 'Enter the price'; END IF;
 IF n.price_type = 'free' AND NOT (n.free_for_sellers OR n.free_for_buyers OR n.free_for_corporate OR n.free_for_control) THEN RAISE EXCEPTION 'Choose who gets it free'; END IF;
 IF n.price_type = 'free' AND n.free_until < (now() AT TIME ZONE 'Asia/Bangkok')::date THEN RAISE EXCEPTION 'Pick a day from today on'; END IF;
 delta := jsonb_build_object('old', to_jsonb(old), 'new', to_jsonb(n), 'allowances', _values->'allowances', 'sides', _values->'sides');
 UPDATE public.report_prices SET price_type = n.price_type, price_thb = n.price_thb, free_until = n.free_until, free_for_sellers = n.free_for_sellers, free_for_buyers = n.free_for_buyers,
  free_for_corporate = n.free_for_corporate, free_for_control = n.free_for_control, updated_at = now(), updated_by = _by WHERE report_key = _key;
 FOR a IN SELECT key, value FROM jsonb_each_text(coalesce(_values->'allowances', '{}')) LOOP
  IF a.value::int NOT BETWEEN 0 AND 20 OR NOT EXISTS (SELECT 1 FROM public.plans WHERE id = a.key::uuid AND role IN ('seller','buyer')) THEN RAISE EXCEPTION 'Invalid plan allowance'; END IF;
  INSERT INTO public.plan_reports(plan_id, report_key, mode, free_per_quarter) VALUES (a.key::uuid, _key, 'none', a.value::int) ON CONFLICT (plan_id, report_key) DO UPDATE SET free_per_quarter = excluded.free_per_quarter;
  UPDATE public.plans SET updated_at = now() WHERE id = a.key::uuid;
 END LOOP;
 FOR a IN SELECT key, value FROM jsonb_each(coalesce(_values->'sides', '{}')) LOOP
  IF NOT EXISTS (SELECT 1 FROM public.plans WHERE id = a.key::uuid AND role IN ('corporate','control')) THEN RAISE EXCEPTION 'Invalid plan allowance'; END IF;
  sv := coalesce((a.value->>'seller')::int, 0); bv := coalesce((a.value->>'buyer')::int, 0);
  IF sv < 0 OR bv < 0 THEN RAISE EXCEPTION 'Invalid plan allowance'; END IF;
  INSERT INTO public.plan_reports(plan_id, report_key, mode, free_per_quarter, seller_free_per_quarter, seller_unlimited, buyer_free_per_quarter, buyer_unlimited)
  VALUES (a.key::uuid, _key, 'none', 0, sv, coalesce((a.value->>'sellerUnlimited')::boolean, false), bv, coalesce((a.value->>'buyerUnlimited')::boolean, false))
  ON CONFLICT (plan_id, report_key) DO UPDATE SET seller_free_per_quarter = excluded.seller_free_per_quarter, seller_unlimited = excluded.seller_unlimited, buyer_free_per_quarter = excluded.buyer_free_per_quarter, buyer_unlimited = excluded.buyer_unlimited;
  UPDATE public.plans SET updated_at = now() WHERE id = a.key::uuid;
 END LOOP;
 summary_text := coalesce(_values->>'_summary', 'Report price updated');
 INSERT INTO public.report_price_history(report_key, by_user, summary, changes) VALUES (_key, _by, summary_text, delta);
 INSERT INTO public.security_events(user_id, event_type, details) VALUES (_by, 'ROLE_CHANGE', jsonb_build_object('action', 'report_price_published', 'report', _key, 'changes', delta));
END $$;

CREATE OR REPLACE FUNCTION public.tg_subscription_plan_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE new_role text; old_role text;
BEGIN
 IF TG_OP <> 'DELETE' THEN SELECT role INTO new_role FROM public.plans WHERE id = NEW.plan_id; END IF;
 IF TG_OP <> 'INSERT' THEN SELECT role INTO old_role FROM public.plans WHERE id = OLD.plan_id; END IF;
 IF new_role = 'control' THEN RAISE EXCEPTION 'No account can be put on the Control settings'; END IF;
 IF (coalesce(new_role, '') = 'corporate' OR coalesce(old_role, '') = 'corporate')
    AND (TG_OP <> 'UPDATE' OR NEW.plan_id IS DISTINCT FROM OLD.plan_id)
    AND coalesce(current_setting('app.corporate_assign', true), '') <> 'on' THEN
  RAISE EXCEPTION 'Only an Admin can put an account on a corporate plan or take it off';
 END IF;
 IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER subscriptions_plan_guard BEFORE INSERT OR UPDATE OR DELETE ON public.subscriptions FOR EACH ROW EXECUTE FUNCTION public.tg_subscription_plan_guard();

CREATE OR REPLACE FUNCTION public.admin_set_corporate_plan(_target uuid, _plan uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE me uuid := auth.uid(); pl public.plans;
BEGIN
 IF me IS NULL OR NOT public.report_control_account(me) THEN RAISE EXCEPTION 'Only an Admin can put an account on a corporate plan or take it off'; END IF;
 IF _plan IS NOT NULL THEN
  SELECT * INTO pl FROM public.plans WHERE id = _plan;
  IF NOT FOUND OR pl.role <> 'corporate' THEN RAISE EXCEPTION 'That is not a corporate plan'; END IF;
  IF public.report_control_account(_target) THEN RAISE EXCEPTION 'Control accounts use Control settings, not a corporate plan'; END IF;
  IF coalesce(public.account_role_of(_target), '') NOT IN ('seller','buyer') THEN RAISE EXCEPTION 'A corporate plan is for a seller or buyer account'; END IF;
 END IF;
 PERFORM set_config('app.corporate_assign', 'on', true);
 IF _plan IS NULL THEN
  DELETE FROM public.subscriptions WHERE user_id = _target AND plan_id IN (SELECT id FROM public.plans WHERE role = 'corporate');
 ELSE
  INSERT INTO public.subscriptions(user_id, plan_id, status, term_start, term_end, source, updated_at)
  VALUES (_target, _plan, 'active', now(), now() + make_interval(months => pl.term_months), NULL, now())
  ON CONFLICT (user_id) DO UPDATE SET plan_id = excluded.plan_id, status = 'active', source = NULL, updated_at = now(),
   term_start = CASE WHEN subscriptions.plan_id = excluded.plan_id AND subscriptions.status = 'active' THEN subscriptions.term_start ELSE excluded.term_start END,
   term_end = CASE WHEN subscriptions.plan_id = excluded.plan_id AND subscriptions.status = 'active' THEN subscriptions.term_end ELSE excluded.term_end END;
 END IF;
 PERFORM set_config('app.corporate_assign', 'off', true);
 INSERT INTO public.security_events(user_id, event_type, details) VALUES (me, 'ROLE_CHANGE', jsonb_build_object('action', CASE WHEN _plan IS NULL THEN 'corporate_plan_removed' ELSE 'corporate_plan_assigned' END, 'targetUserId', _target, 'planId', _plan));
END $$;
REVOKE ALL ON FUNCTION public.admin_set_corporate_plan(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_corporate_plan(uuid, uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.tg_subscription_plan_guard() FROM PUBLIC, anon, authenticated;