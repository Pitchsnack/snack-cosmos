CREATE OR REPLACE FUNCTION public.report_deliver_auto(_order uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE o public.report_orders; keys text[]; at timestamptz:=now(); k text; company_name text; deal_id uuid; BEGIN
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
 IF o.ordered_by IS NOT NULL THEN
 SELECT startup_name INTO company_name FROM public.startups WHERE id=o.startup_id; SELECT pipeline_id INTO deal_id FROM public.buyer_report_access WHERE order_id=o.id LIMIT 1;
 INSERT INTO public.notifications(user_id,notification_type,title,message,link_url) VALUES(o.ordered_by,'approval','Your report is ready','Your '||CASE o.kind WHEN 'financials' THEN 'Financial statements' WHEN 'bundle' THEN 'Financial statements' WHEN 'pnl' THEN 'P&L analysis' WHEN 'valuation' THEN 'Company valuation' ELSE 'Company risk' END||' for '||coalesce(company_name,'your company')||' is ready. View it and share it with buyers whose NDA you approved.',CASE WHEN deal_id IS NOT NULL THEN '/marketplace/pipeline/all-deals' ELSE '/my-reports?company='||o.startup_id::text||'&report='||CASE o.kind WHEN 'financials' THEN 'statements' WHEN 'bundle' THEN 'statements' ELSE o.kind END END);
 END IF;
 RETURN to_jsonb(o); END $$;