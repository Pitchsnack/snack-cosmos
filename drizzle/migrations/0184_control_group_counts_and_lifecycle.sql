CREATE FUNCTION public.control_group_counts(_sellers uuid[],_buyers uuid[],_advisors uuid[]) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE outj jsonb;
BEGIN
 IF NOT coalesce(public.is_control(auth.uid()),false) THEN RAISE EXCEPTION 'Forbidden'; END IF;
 WITH roots AS (
 SELECT 'seller'::text kind,id,client_profile_kind rk,client_profile_id ri FROM startups WHERE id=ANY(_sellers) AND run_by='pitchsnack' AND buyer_company_reg IS NULL AND buyer_company_ref IS NULL
 UNION ALL SELECT 'buyer',id,client_profile_kind,client_profile_id FROM investors WHERE id=ANY(_buyers) AND run_by='pitchsnack'
 UNION ALL SELECT 'advisor',id,client_profile_kind,client_profile_id FROM advisor_firms WHERE id=ANY(_advisors) AND run_by='pitchsnack'
 ), matched AS (
 SELECT DISTINCT r.rk||':'||r.ri::text key,p.id,p.status,p.nda_approved_at,p.nda_expires_at FROM roots r JOIN deal_pipelines p ON (r.kind='seller' AND p.startup_id=r.id) OR (r.kind='buyer' AND p.investor_id=r.id) OR (r.kind='advisor' AND EXISTS(SELECT 1 FROM deal_advisors a WHERE a.deal_id=p.id AND a.firm_profile_id=r.id)) WHERE r.ri IS NOT NULL
 ), result AS (
 SELECT m.key,count(DISTINCT m.id) FILTER(WHERE m.nda_approved_at IS NOT NULL AND m.status NOT IN ('ended','withdrawn','declined','revoked','expired') AND (m.nda_expires_at IS NULL OR m.nda_expires_at>now())) deals,
 (SELECT count(*) FROM marketplace_messages msg JOIN matched mm ON mm.id::text=substring(msg.thread_key from 3) AND mm.key=m.key LEFT JOIN marketplace_message_reads rr ON rr.thread_key=msg.thread_key AND rr.user_id=auth.uid() WHERE msg.thread_key LIKE 'p:%' AND msg.sender_id<>auth.uid() AND (rr.read_at IS NULL OR msg.created_at>rr.read_at) AND public.can_read_message_thread(auth.uid(),msg.thread_key)) unread FROM matched m GROUP BY m.key)
 SELECT coalesce(jsonb_object_agg(key,jsonb_build_object('deals',deals,'unread',unread)),'{}'::jsonb) INTO outj FROM result;
 RETURN outj;
END $$;
REVOKE ALL ON FUNCTION public.control_group_counts(uuid[],uuid[],uuid[]) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.control_group_counts(uuid[],uuid[],uuid[]) TO authenticated,service_role;
CREATE FUNCTION public.control_root_change_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE k text; changed boolean; linked boolean;
BEGIN
 k:=CASE TG_TABLE_NAME WHEN 'startups' THEN 'seller' WHEN 'investors' THEN 'buyer' ELSE 'advisor' END;
 changed:=TG_OP='DELETE';
 IF TG_OP='UPDATE' THEN changed:=NEW.client_profile_kind IS DISTINCT FROM OLD.client_profile_kind OR NEW.client_profile_id IS DISTINCT FROM OLD.client_profile_id OR NEW.run_by IS DISTINCT FROM OLD.run_by; END IF;
 IF changed AND OLD.client_profile_kind=k AND OLD.client_profile_id=OLD.id THEN
 SELECT EXISTS(SELECT 1 FROM startups WHERE client_profile_kind=k AND client_profile_id=OLD.id AND (k<>'seller' OR id<>OLD.id) UNION ALL SELECT 1 FROM investors WHERE client_profile_kind=k AND client_profile_id=OLD.id AND (k<>'buyer' OR id<>OLD.id) UNION ALL SELECT 1 FROM advisor_firms WHERE client_profile_kind=k AND client_profile_id=OLD.id AND (k<>'advisor' OR id<>OLD.id)) INTO linked;
 IF linked THEN RAISE EXCEPTION 'Choose the new client profile before this action'; END IF;
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END $$;
CREATE TRIGGER control_root_change_guard BEFORE UPDATE OR DELETE ON public.startups FOR EACH ROW EXECUTE FUNCTION public.control_root_change_guard();
CREATE TRIGGER control_root_change_guard BEFORE UPDATE OR DELETE ON public.investors FOR EACH ROW EXECUTE FUNCTION public.control_root_change_guard();
CREATE TRIGGER control_root_change_guard BEFORE UPDATE OR DELETE ON public.advisor_firms FOR EACH ROW EXECUTE FUNCTION public.control_root_change_guard();