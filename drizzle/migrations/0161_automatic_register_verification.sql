CREATE OR REPLACE FUNCTION public.verification_normal_name(_name text, _person boolean DEFAULT false)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path=public AS $$
 SELECT regexp_replace(CASE WHEN _person THEN regexp_replace(lower(coalesce(_name,'')), '^\s*(นางสาว|นาย|นาง|mr\.?\s|mrs\.?\s|ms\.?\s)', '', 'i') ELSE regexp_replace(regexp_replace(lower(coalesce(_name,'')), '^\s*บริษัท\s*', ''), '(co[., ]*ltd[. ]*|company[ ,]*limited[. ]*|limited[. ]*|ltd[. ]*|จำกัด)\s*$', '', 'i') END, '[[:space:][:punct:]]', '', 'g');
$$;
REVOKE ALL ON FUNCTION public.verification_normal_name(text,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.verification_normal_name(text,boolean) TO service_role;
CREATE OR REPLACE FUNCTION public.verification_calculate(_reg text, _data jsonb, _names text[], _founders text[], _now timestamptz DEFAULT now())
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=public AS $$
DECLARE i jsonb:=coalesce(_data->'info','{}'); ds jsonb:=coalesce(_data->'directors','[]'); m boolean[]; latest integer; expected integer:=extract(year from _now AT TIME ZONE 'Asia/Bangkok')::integer-1; n text; director text; name_match boolean:=false; founder_match boolean:=false;
BEGIN
 FOREACH n IN ARRAY coalesce(_names,ARRAY[]::text[]) LOOP
  IF public.verification_normal_name(n)<>'' AND public.verification_normal_name(n) IN (public.verification_normal_name(i->>'legal_name_th'),public.verification_normal_name(i->>'legal_name_en')) THEN name_match:=true; END IF;
 END LOOP;
 FOREACH n IN ARRAY coalesce(_founders,ARRAY[]::text[]) LOOP
  FOR director IN SELECT CASE WHEN jsonb_typeof(d)='string' THEN d#>>'{}' ELSE d->>'name_th' END FROM jsonb_array_elements(ds) d UNION ALL SELECT d->>'name_en' FROM jsonb_array_elements(ds) d WHERE jsonb_typeof(d)='object' LOOP
   IF public.verification_normal_name(n,true)<>'' AND public.verification_normal_name(n,true)=public.verification_normal_name(director,true) THEN founder_match:=true; END IF;
  END LOOP;
 END LOOP;
 SELECT max((s->>'fiscal_year')::integer) INTO latest FROM jsonb_array_elements(coalesce(_data->'statements','[]')) s WHERE s->>'fiscal_year' ~ '^\d{4}$';
 m:=ARRAY[coalesce(_reg ~ '^\d{13}$' AND i->>'registration_number'=_reg,false),name_match,coalesce(i->>'legal_entity_status_th' IN ('Active','active','ยังดำเนินกิจการอยู่','ยังดำเนินกิจการ','ดำเนินกิจการ') AND latest>=expected,false),coalesce(nullif(i->>'registered_capital_thb','') IS NOT NULL OR nullif(i->>'registered_capital_th_raw','') IS NOT NULL,false) AND nullif(i->>'shares','') IS NOT NULL AND nullif(i->>'par_value','') IS NOT NULL,jsonb_array_length(ds)>0 AND nullif(trim(i->>'authorized_signatory_th'),'') IS NOT NULL,founder_match];
 RETURN jsonb_build_object('matches',to_jsonb(m),'latest_filing',latest,'expected_filing',expected);
END; $$;
REVOKE ALL ON FUNCTION public.verification_calculate(text,jsonb,text[],text[],timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.verification_calculate(text,jsonb,text[],text[],timestamptz) TO service_role;
CREATE OR REPLACE FUNCTION public.make_register_verification(_company uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s public.startups; d jsonb; calc jsonb; names text[]; founders text[]; v public.company_verifications; fingerprint text; details jsonb; j integer; result text; ts timestamptz:=now();
BEGIN
 SELECT * INTO s FROM public.startups WHERE id=_company FOR UPDATE;
 IF NOT FOUND THEN RETURN; END IF;
 SELECT data INTO d FROM public.dbd_company_records WHERE registration_number=public.dbd_norm_reg(s.registered_number);
 IF d IS NULL AND NOT EXISTS(SELECT 1 FROM public.company_verifications WHERE company_id=_company AND record_details->>'automatic'='true') THEN RETURN; END IF;
 d:=coalesce(d,'{}');
 names:=ARRAY[coalesce(nullif(s.startup_name,''),s.registered_name),s.thai_name,s.english_name];
 SELECT coalesce(array_agg(full_name ORDER BY id),ARRAY[]::text[]) INTO founders FROM public.startup_founders WHERE startup_id=_company;
 calc:=public.verification_calculate(public.dbd_norm_reg(s.registered_number),d,names,founders);
 fingerprint:=md5(jsonb_build_array(d,names,founders,calc)::text);
 SELECT * INTO v FROM public.company_verifications WHERE company_id=_company;
 IF v.record_details->>'automatic_fingerprint'=fingerprint AND v.status IN ('certified','needs_fix') THEN RETURN; END IF;
 details:=coalesce(v.record_details,'{}') || jsonb_build_object('automatic_fingerprint',fingerprint,'automatic',true,'shares',d->'info'->>'shares','par_value',d->'info'->>'par_value','latest_filing',calc->>'latest_filing','directors',(SELECT coalesce(jsonb_agg(jsonb_build_object('name_th',name,'name_en',en,'is_seller',EXISTS(SELECT 1 FROM unnest(founders) f WHERE public.verification_normal_name(f,true)<>'' AND public.verification_normal_name(f,true) IN (public.verification_normal_name(name,true),public.verification_normal_name(en,true))))),'[]') FROM (SELECT CASE WHEN jsonb_typeof(x)='string' THEN x#>>'{}' ELSE x->>'name_th' END name,x->>'name_en' en FROM jsonb_array_elements(coalesce(d->'directors','[]')) x) directors));
 INSERT INTO public.company_verifications(company_id,status,started_at,record_details) VALUES (_company,'checking',ts,details) ON CONFLICT(company_id) DO UPDATE SET record_details=excluded.record_details,started_at=excluded.started_at RETURNING * INTO v;
 FOR j IN 1..6 LOOP
  result:=CASE WHEN (calc->'matches'->>(j-1))::boolean THEN 'match' ELSE 'mismatch' END;
  INSERT INTO public.company_verification_checks(verification_id,key,result,values,source_label) VALUES(v.id,j,result,jsonb_build_object('detail',CASE j WHEN 1 THEN d->'info'->>'registration_number' WHEN 2 THEN concat_ws(' · ',d->'info'->>'legal_name_th',d->'info'->>'legal_name_en') WHEN 3 THEN concat_ws(' · ',d->'info'->>'legal_entity_status_th',calc->>'latest_filing') WHEN 4 THEN concat_ws(' · ',d->'info'->>'registered_capital_th_raw',d->'info'->>'shares',d->'info'->>'par_value') WHEN 5 THEN d->'info'->>'authorized_signatory_th' WHEN 6 THEN array_to_string(founders,' · ') END),'Company register') ON CONFLICT(verification_id,key) DO UPDATE SET result=excluded.result,values=excluded.values,source_label=excluded.source_label;
 END LOOP;
 UPDATE public.company_verifications SET ready_by=NULL WHERE id=v.id;
END; $$;
REVOKE ALL ON FUNCTION public.make_register_verification(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.make_register_verification(uuid) TO service_role;
CREATE OR REPLACE FUNCTION public.verification_profile_changed() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE days integer;
BEGIN
 IF EXISTS(SELECT 1 FROM public.company_verifications WHERE company_id=NEW.id AND record_details->>'automatic'='true') THEN
  IF TG_OP='UPDATE' AND (NEW.registered_name IS DISTINCT FROM OLD.registered_name OR NEW.startup_name IS DISTINCT FROM OLD.startup_name OR NEW.thai_name IS DISTINCT FROM OLD.thai_name OR NEW.english_name IS DISTINCT FROM OLD.english_name OR NEW.registered_number IS DISTINCT FROM OLD.registered_number) THEN PERFORM public.make_register_verification(NEW.id); END IF;
  RETURN NEW;
 END IF;
 PERFORM public.verification_start_included(NEW.id);
 IF TG_OP='UPDATE' AND (NEW.registered_name IS DISTINCT FROM OLD.registered_name OR NEW.registered_number IS DISTINCT FROM OLD.registered_number) THEN
  SELECT verification_recheck_business_days INTO days FROM public.plans WHERE status='live' AND role='seller' ORDER BY sort LIMIT 1;
  UPDATE public.company_verifications SET status='checking',started_at=now(),ready_by=public.verification_business_due(now(),coalesce(days,1)),checked_at=NULL WHERE company_id=NEW.id AND status IN ('needs_fix','certified');
  IF FOUND THEN UPDATE public.startups SET registration_verified_at=NULL WHERE id=NEW.id AND registration_verified_at IS NOT NULL; END IF;
 END IF; RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS zzzz_verification_profile_changed ON public.startups;
CREATE TRIGGER zzzz_verification_profile_changed AFTER INSERT OR UPDATE OF registered_number,registered_name,startup_name,thai_name,english_name ON public.startups FOR EACH ROW EXECUTE FUNCTION public.verification_profile_changed();
CREATE OR REPLACE FUNCTION public.verification_founder_changed() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE cid uuid;
BEGIN
 cid:=CASE WHEN TG_OP='DELETE' THEN OLD.startup_id ELSE NEW.startup_id END;
 IF EXISTS(SELECT 1 FROM public.company_verifications WHERE company_id=cid AND record_details->>'automatic'='true') THEN PERFORM public.make_register_verification(cid); END IF;
 IF TG_OP='UPDATE' AND OLD.startup_id IS DISTINCT FROM NEW.startup_id AND EXISTS(SELECT 1 FROM public.company_verifications WHERE company_id=OLD.startup_id AND record_details->>'automatic'='true') THEN PERFORM public.make_register_verification(OLD.startup_id); END IF;
 RETURN coalesce(NEW,OLD);
END; $$;
CREATE TRIGGER verification_founder_changed AFTER INSERT OR UPDATE OF full_name,startup_id OR DELETE ON public.startup_founders FOR EACH ROW EXECUTE FUNCTION public.verification_founder_changed();
DO $$ DECLARE f record; def text; param text; BEGIN
 FOR f IN SELECT oid,proname FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN ('create_report_order','reports_open_plan') LOOP
  param:=CASE WHEN f.proname='create_report_order' THEN '_kind' ELSE '_report' END;
  def:=pg_get_functiondef(f.oid);
  def:=regexp_replace(def,'\mBEGIN\M', E'BEGIN\n IF '||param||E' = ''shareholders'' THEN RAISE EXCEPTION ''Not available''; END IF;','i');
  EXECUTE def;
 END LOOP;
END $$;
CREATE OR REPLACE FUNCTION public.report_shareholders_unavailable() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF TG_TABLE_NAME='report_orders' THEN IF NEW.kind='shareholders' THEN RAISE EXCEPTION 'Not available'; END IF;
 ELSE IF NEW.report_key='shareholders' THEN RAISE EXCEPTION 'Not available'; END IF; END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER shareholders_order_unavailable BEFORE INSERT ON public.report_orders FOR EACH ROW EXECUTE FUNCTION public.report_shareholders_unavailable();
CREATE TRIGGER shareholders_access_unavailable BEFORE INSERT ON public.buyer_report_access FOR EACH ROW EXECUTE FUNCTION public.report_shareholders_unavailable();