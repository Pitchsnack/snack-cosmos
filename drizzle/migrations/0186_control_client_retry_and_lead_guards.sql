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
 IF src->>'client_profile_id'=_id::text AND src->>'client_profile_kind'=_kind AND NOT _new AND NOT(_target_kind=_kind AND _target_id=_id) THEN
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
 IF _new THEN _target_kind:=_kind; _target_id:=_id; at:=coalesce((src->>'client_started_at')::timestamptz,now());
 ELSIF _target_id IS NOT NULL THEN
 dst:=control_profile_json(_target_kind,_target_id);
 IF dst->>'client_profile_kind'<>_target_kind OR dst->>'client_profile_id'<>_target_id::text OR dst->>'client_profile_id' IS NULL THEN RAISE EXCEPTION 'Choose a client profile'; END IF;
 ELSE _target_kind:=NULL; END IF;
 EXECUTE format('UPDATE %I SET client_profile_kind=$1,client_profile_id=$2,client_started_at=$3 WHERE id=$4',t) USING _target_kind,_target_id,at,_id;
 INSERT INTO audit_logs(tenant_id,entity_type,entity_id,action,performed_by,old_value,new_value) VALUES(tenant,'client_profile',_id,CASE WHEN _new THEN 'CLIENT_CREATED' WHEN src->>'client_profile_id' IS NULL THEN 'CLIENT_ASSIGNED' ELSE 'CLIENT_MOVED' END,auth.uid(),jsonb_build_object('kind',src->>'client_profile_kind','id',src->>'client_profile_id'),jsonb_build_object('kind',_target_kind,'id',_target_id));
END $$;
CREATE OR REPLACE FUNCTION public.control_group_lead(_kind text,_id uuid,_member uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE root jsonb; oldj jsonb;
BEGIN
 IF NOT coalesce(public.is_control(auth.uid()),false) OR public.account_role_of(auth.uid())<>'admin' THEN RAISE EXCEPTION 'Forbidden'; END IF;
 root:=control_profile_json(_kind,_id);
 IF root->>'client_profile_id'<>_id::text OR root->>'client_profile_kind'<>_kind OR root->>'client_profile_id' IS NULL THEN RAISE EXCEPTION 'Choose a client profile'; END IF;
 IF _member IS NOT NULL AND NOT EXISTS(SELECT 1 FROM team_members WHERE id=_member AND workspace_key='control' AND removed_at IS NULL AND role IN ('firm_admin','deal_lead')) THEN RAISE EXCEPTION 'Choose an active lead'; END IF;
 SELECT to_jsonb(l) INTO oldj FROM team_client_leads l WHERE workspace_key='control' AND client_kind=_kind AND client_id=_id FOR UPDATE;
 IF oldj IS NOT NULL AND oldj->>'member_id' IS NOT DISTINCT FROM _member::text THEN RETURN; END IF;
 INSERT INTO team_client_leads(workspace_key,client_kind,client_id,member_id,set_by) VALUES('control',_kind,_id,_member,auth.uid()) ON CONFLICT(workspace_key,client_kind,client_id) DO UPDATE SET member_id=excluded.member_id,set_by=excluded.set_by,updated_at=now();
 END $$;
CREATE FUNCTION public.control_lead_root_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE root jsonb;
BEGIN
 IF NEW.workspace_key='control' THEN root:=control_profile_json(NEW.client_kind,NEW.client_id);
 IF root->>'client_profile_kind'<>NEW.client_kind OR root->>'client_profile_id'<>NEW.client_id::text OR root->>'client_profile_id' IS NULL THEN RAISE EXCEPTION 'Choose a client profile'; END IF; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER control_lead_root_guard BEFORE INSERT OR UPDATE ON public.team_client_leads FOR EACH ROW EXECUTE FUNCTION public.control_lead_root_guard();
CREATE FUNCTION public.control_lead_audit() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE beforej jsonb; afterj jsonb; r jsonb; actor uuid;
BEGIN
 IF TG_OP<>'INSERT' THEN beforej:=to_jsonb(OLD); END IF;
 IF TG_OP<>'DELETE' THEN afterj:=to_jsonb(NEW); END IF;
 r:=coalesce(afterj,beforej);
 IF r->>'workspace_key'='control' AND (TG_OP<>'UPDATE' OR (afterj->>'member_id',afterj->>'client_kind',afterj->>'client_id') IS DISTINCT FROM (beforej->>'member_id',beforej->>'client_kind',beforej->>'client_id')) THEN
 actor:=coalesce(auth.uid(),nullif(r->>'set_by','')::uuid);
 INSERT INTO audit_logs(entity_type,entity_id,action,performed_by,old_value,new_value) VALUES('client',(r->>'client_id')::uuid,'CLIENT_LEAD_CHANGED',actor,beforej,afterj);
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END $$;
CREATE TRIGGER control_lead_audit AFTER INSERT OR UPDATE OR DELETE ON public.team_client_leads FOR EACH ROW EXECUTE FUNCTION public.control_lead_audit();
CREATE FUNCTION public.control_root_lead_cleanup() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE k text;
BEGIN
 k:=CASE TG_TABLE_NAME WHEN 'startups' THEN 'seller' WHEN 'investors' THEN 'buyer' ELSE 'advisor' END;
 IF OLD.client_profile_kind=k AND OLD.client_profile_id=OLD.id AND (TG_OP='DELETE' OR NEW.client_profile_kind IS DISTINCT FROM k OR NEW.client_profile_id IS DISTINCT FROM OLD.id) THEN
 DELETE FROM team_client_leads WHERE workspace_key='control' AND client_kind=k AND client_id=OLD.id;
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END $$;
CREATE TRIGGER control_root_lead_cleanup AFTER UPDATE OR DELETE ON public.startups FOR EACH ROW EXECUTE FUNCTION public.control_root_lead_cleanup();
CREATE TRIGGER control_root_lead_cleanup AFTER UPDATE OR DELETE ON public.investors FOR EACH ROW EXECUTE FUNCTION public.control_root_lead_cleanup();
CREATE TRIGGER control_root_lead_cleanup AFTER UPDATE OR DELETE ON public.advisor_firms FOR EACH ROW EXECUTE FUNCTION public.control_root_lead_cleanup();
