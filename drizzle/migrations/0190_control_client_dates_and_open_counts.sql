CREATE OR REPLACE FUNCTION public.control_group_assign(_kind text,_id uuid,_target_kind text DEFAULT NULL,_target_id uuid DEFAULT NULL,_new boolean DEFAULT false,_replacement_kind text DEFAULT NULL,_replacement_id uuid DEFAULT NULL) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE src jsonb; dst jsonb; rep jsonb; t text; tbl text; k text; n int; total int:=0; at timestamptz; tenant uuid;
BEGIN
 IF NOT coalesce(public.is_control(auth.uid()),false) THEN RAISE EXCEPTION 'Forbidden'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('control-client-groups'));
 src:=control_profile_json(_kind,_id); t:=control_profile_table(_kind);
 tenant:=nullif(src->>'tenant_id','')::uuid;
 IF (_kind='seller' AND NOT public.can_manage_startup(auth.uid(),tenant)) OR (_kind='buyer' AND NOT public.can_manage_investor(auth.uid(),tenant)) OR (_kind='advisor' AND NOT public.can_manage_advisor_firm(_id)) THEN RAISE EXCEPTION 'Forbidden'; END IF;
 IF (_new AND src->>'client_profile_kind'=_kind AND src->>'client_profile_id'=_id::text) OR (NOT _new AND src->>'client_profile_kind' IS NOT DISTINCT FROM _target_kind AND src->>'client_profile_id' IS NOT DISTINCT FROM _target_id::text) THEN RETURN; END IF;
 PERFORM set_config('app.control_group_write','on',true);
 IF src->>'client_profile_id'=_id::text AND src->>'client_profile_kind'=_kind AND NOT _new AND (_target_kind IS DISTINCT FROM _kind OR _target_id IS DISTINCT FROM _id) THEN
 FOREACH tbl IN ARRAY ARRAY['startups','investors','advisor_firms'] LOOP
 EXECUTE format('SELECT count(*) FROM %I WHERE client_profile_kind=$1 AND client_profile_id=$2 AND NOT (id=$2 AND $3=$1)',tbl) INTO n USING _kind,_id,CASE tbl WHEN 'startups' THEN 'seller' WHEN 'investors' THEN 'buyer' ELSE 'advisor' END; total:=total+n; END LOOP;
 IF total>0 THEN
 IF _replacement_id IS NULL THEN RAISE EXCEPTION 'Choose the new client profile'; END IF;
 rep:=control_profile_json(_replacement_kind,_replacement_id);
 IF rep->>'client_profile_kind'<>_kind OR rep->>'client_profile_id'<>_id::text OR _replacement_id=_id THEN RAISE EXCEPTION 'Choose a remaining member'; END IF;
 at:=(src->>'client_started_at')::timestamptz;
 EXECUTE format('UPDATE %I SET client_profile_kind=$1,client_profile_id=$2,client_started_at=$3 WHERE id=$2',control_profile_table(_replacement_kind)) USING _replacement_kind,_replacement_id,at;
 FOREACH tbl IN ARRAY ARRAY['startups','investors','advisor_firms'] LOOP
 EXECUTE format('UPDATE %I SET client_profile_kind=$1,client_profile_id=$2,client_started_at=NULL WHERE client_profile_kind=$3 AND client_profile_id=$4 AND id<>$4',tbl) USING _replacement_kind,_replacement_id,_kind,_id; END LOOP;
 UPDATE team_client_leads SET client_kind=_replacement_kind,client_id=_replacement_id,updated_at=now() WHERE workspace_key='control' AND client_kind=_kind AND client_id=_id;
 INSERT INTO audit_logs(tenant_id,entity_type,entity_id,action,performed_by,old_value,new_value) VALUES(tenant,'client',_id,'CLIENT_ROOT_REPLACED',auth.uid(),jsonb_build_object('kind',_kind,'id',_id),jsonb_build_object('kind',_replacement_kind,'id',_replacement_id));
 END IF; END IF;
 IF _new THEN _target_kind:=_kind; _target_id:=_id; at:=now();
 ELSIF _target_id IS NOT NULL THEN
 dst:=control_profile_json(_target_kind,_target_id);
 IF dst->>'client_profile_kind'<>_target_kind OR dst->>'client_profile_id'<>_target_id::text OR dst->>'client_profile_id' IS NULL THEN RAISE EXCEPTION 'Choose a client profile'; END IF;
 ELSE _target_kind:=NULL; END IF;
 IF NOT _new THEN at:=NULL; END IF;
 EXECUTE format('UPDATE %I SET client_profile_kind=$1,client_profile_id=$2,client_started_at=$3 WHERE id=$4',t) USING _target_kind,_target_id,at,_id;
 INSERT INTO audit_logs(tenant_id,entity_type,entity_id,action,performed_by,old_value,new_value) VALUES(tenant,'client_profile',_id,CASE WHEN _new THEN 'CLIENT_CREATED' WHEN src->>'client_profile_id' IS NULL THEN 'CLIENT_ASSIGNED' ELSE 'CLIENT_MOVED' END,auth.uid(),jsonb_build_object('kind',src->>'client_profile_kind','id',src->>'client_profile_id'),jsonb_build_object('kind',_target_kind,'id',_target_id));
END $$;

CREATE OR REPLACE FUNCTION public.control_group_counts(_sellers uuid[],_buyers uuid[],_advisors uuid[]) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE outj jsonb;
BEGIN
 IF NOT coalesce(public.is_control(auth.uid()),false) THEN RAISE EXCEPTION 'Forbidden'; END IF;
 WITH roots AS (
 SELECT 'seller'::text kind,id,client_profile_kind rk,client_profile_id ri FROM startups WHERE id=ANY(_sellers) AND run_by='pitchsnack' AND buyer_company_reg IS NULL AND buyer_company_ref IS NULL
 UNION ALL SELECT 'buyer',id,client_profile_kind,client_profile_id FROM investors WHERE id=ANY(_buyers) AND run_by='pitchsnack'
 UNION ALL SELECT 'advisor',id,client_profile_kind,client_profile_id FROM advisor_firms WHERE id=ANY(_advisors) AND run_by='pitchsnack'
 ), matched AS (
 SELECT DISTINCT r.rk||':'||r.ri::text key,p.id,p.status,p.nda_approved_at,p.nda_expires_at,p.paid_at FROM roots r JOIN deal_pipelines p ON (r.kind='seller' AND p.startup_id=r.id) OR (r.kind='buyer' AND p.investor_id=r.id) OR (r.kind='advisor' AND EXISTS(SELECT 1 FROM deal_advisors a WHERE a.deal_id=p.id AND a.firm_profile_id=r.id)) WHERE r.ri IS NOT NULL
 ), result AS (
 SELECT m.key,count(DISTINCT m.id) FILTER(WHERE m.nda_approved_at IS NOT NULL AND m.paid_at IS NULL AND m.status NOT IN ('ended','withdrawn','declined','revoked','expired') AND (m.nda_expires_at IS NULL OR m.nda_expires_at>now())) deals,
 (SELECT count(*) FROM marketplace_messages msg JOIN matched mm ON mm.id::text=substring(msg.thread_key from 3) AND mm.key=m.key LEFT JOIN marketplace_message_reads rr ON rr.thread_key=msg.thread_key AND rr.user_id=auth.uid() WHERE msg.thread_key LIKE 'p:%' AND msg.sender_id<>auth.uid() AND (rr.read_at IS NULL OR msg.created_at>rr.read_at) AND public.can_read_message_thread(auth.uid(),msg.thread_key)) unread FROM matched m GROUP BY m.key)
 SELECT coalesce(jsonb_object_agg(key,jsonb_build_object('deals',deals,'unread',unread)),'{}'::jsonb) INTO outj FROM result;
 RETURN outj;
END $$;
