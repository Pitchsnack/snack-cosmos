ALTER TABLE public.startups ADD COLUMN client_profile_kind text, ADD COLUMN client_profile_id uuid, ADD COLUMN client_started_at timestamptz;
ALTER TABLE public.investors ADD COLUMN client_profile_kind text, ADD COLUMN client_profile_id uuid, ADD COLUMN client_started_at timestamptz;
ALTER TABLE public.advisor_firms ADD COLUMN client_profile_kind text, ADD COLUMN client_profile_id uuid, ADD COLUMN client_started_at timestamptz;
CREATE INDEX startups_client_profile_idx ON public.startups(client_profile_kind,client_profile_id);
CREATE INDEX investors_client_profile_idx ON public.investors(client_profile_kind,client_profile_id);
CREATE INDEX advisor_firms_client_profile_idx ON public.advisor_firms(client_profile_kind,client_profile_id);
ALTER TABLE public.team_client_leads DROP CONSTRAINT team_client_leads_client_kind_check;
ALTER TABLE public.team_client_leads ADD CONSTRAINT team_client_leads_client_kind_check CHECK(client_kind IN ('seller','buyer','advisor'));
CREATE TABLE public.control_workspace_preferences (
 user_id uuid PRIMARY KEY, workspace_id uuid, client_mode text NOT NULL DEFAULT 'all', client_kind text, client_id uuid,
 member_id uuid REFERENCES public.team_members(id), member_mode text NOT NULL DEFAULT 'everyone', initialized boolean NOT NULL DEFAULT false,
 creation_mode text NOT NULL DEFAULT 'join', pending_origins jsonb NOT NULL DEFAULT '{}', updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX control_workspace_preferences_member_idx ON public.control_workspace_preferences(member_id);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.control_workspace_preferences TO authenticated;
GRANT ALL ON public.control_workspace_preferences TO service_role;
ALTER TABLE public.control_workspace_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY control_preferences_own ON public.control_workspace_preferences FOR ALL TO authenticated
 USING(user_id=(select auth.uid()) AND (select public.is_control((select auth.uid()))))
 WITH CHECK(user_id=(select auth.uid()) AND (select public.is_control((select auth.uid()))));
CREATE FUNCTION public.control_profile_table(_kind text) RETURNS text LANGUAGE plpgsql IMMUTABLE AS $$
BEGIN RETURN CASE _kind WHEN 'seller' THEN 'startups' WHEN 'buyer' THEN 'investors' WHEN 'advisor' THEN 'advisor_firms' ELSE NULL END; END $$;
REVOKE ALL ON FUNCTION public.control_profile_table(text) FROM public,anon,authenticated;
CREATE FUNCTION public.control_profile_json(_kind text,_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE t text; r jsonb;
BEGIN t:=control_profile_table(_kind); IF t IS NULL THEN RAISE EXCEPTION 'Invalid profile kind'; END IF;
EXECUTE format('SELECT to_jsonb(p) FROM public.%I p WHERE id=$1',t) INTO r USING _id;
IF r IS NULL OR r->>'run_by'<>'pitchsnack' OR (_kind='seller' AND (r->>'buyer_company_reg' IS NOT NULL OR r->>'buyer_company_ref' IS NOT NULL)) THEN RAISE EXCEPTION 'Not a managed profile'; END IF;
RETURN r; END $$;
REVOKE ALL ON FUNCTION public.control_profile_json(text,uuid) FROM public,anon,authenticated;
CREATE FUNCTION public.control_group_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE oldj jsonb; newj jsonb; k text; root jsonb; linked boolean;
BEGIN
 k:=CASE TG_TABLE_NAME WHEN 'startups' THEN 'seller' WHEN 'investors' THEN 'buyer' ELSE 'advisor' END;
 IF TG_OP<>'INSERT' THEN oldj:=to_jsonb(OLD); END IF;
 IF TG_OP<>'DELETE' THEN newj:=to_jsonb(NEW); END IF;
 IF oldj->>'client_profile_id'=oldj->>'id' AND (TG_OP='DELETE' OR newj->>'run_by' IS DISTINCT FROM 'pitchsnack') THEN
 SELECT EXISTS(SELECT 1 FROM startups WHERE client_profile_kind=k AND client_profile_id=OLD.id AND (k<>'seller' OR id<>OLD.id)
 UNION ALL SELECT 1 FROM investors WHERE client_profile_kind=k AND client_profile_id=OLD.id AND (k<>'buyer' OR id<>OLD.id)
 UNION ALL SELECT 1 FROM advisor_firms WHERE client_profile_kind=k AND client_profile_id=OLD.id AND (k<>'advisor' OR id<>OLD.id)) INTO linked;
 IF linked THEN RAISE EXCEPTION 'Choose a new client profile before this action'; END IF;
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 IF (newj->>'client_profile_kind' IS NULL)<>(newj->>'client_profile_id' IS NULL) THEN RAISE EXCEPTION 'Client kind and id must be set together'; END IF;
 IF (newj->>'client_profile_kind',newj->>'client_profile_id',newj->>'client_started_at') IS DISTINCT FROM (oldj->>'client_profile_kind',oldj->>'client_profile_id',oldj->>'client_started_at') THEN
 IF coalesce(current_setting('app.control_group_write',true),'')<>'on' OR NOT coalesce(public.is_control(auth.uid()),false) THEN RAISE EXCEPTION 'Grouping changes require Control'; END IF;
 IF newj->>'client_profile_id' IS NOT NULL THEN
 IF newj->>'run_by'<>'pitchsnack' OR (k='seller' AND (newj->>'buyer_company_reg' IS NOT NULL OR newj->>'buyer_company_ref' IS NOT NULL)) THEN RAISE EXCEPTION 'Not a managed profile'; END IF;
 IF NOT(newj->>'client_profile_kind'=k AND newj->>'client_profile_id'=newj->>'id') THEN
 root:=control_profile_json(newj->>'client_profile_kind',(newj->>'client_profile_id')::uuid);
 IF root->>'client_profile_kind'<>newj->>'client_profile_kind' OR root->>'client_profile_id'<>newj->>'client_profile_id' OR root->>'client_profile_id' IS NULL THEN RAISE EXCEPTION 'Choose a client profile, not a member'; END IF;
 END IF; END IF; END IF;
 RETURN NEW; END $$;
CREATE TRIGGER control_group_guard BEFORE INSERT OR UPDATE OR DELETE ON public.startups FOR EACH ROW EXECUTE FUNCTION public.control_group_guard();
CREATE TRIGGER control_group_guard BEFORE INSERT OR UPDATE OR DELETE ON public.investors FOR EACH ROW EXECUTE FUNCTION public.control_group_guard();
CREATE TRIGGER control_group_guard BEFORE INSERT OR UPDATE OR DELETE ON public.advisor_firms FOR EACH ROW EXECUTE FUNCTION public.control_group_guard();
CREATE FUNCTION public.control_group_assign(_kind text,_id uuid,_target_kind text DEFAULT NULL,_target_id uuid DEFAULT NULL,_new boolean DEFAULT false,_replacement_kind text DEFAULT NULL,_replacement_id uuid DEFAULT NULL) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE src jsonb; dst jsonb; rep jsonb; t text; tbl text; k text; n int; total int:=0; at timestamptz; tenant uuid;
BEGIN
 IF NOT coalesce(public.is_control(auth.uid()),false) THEN RAISE EXCEPTION 'Forbidden'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('control-client-groups'));
 src:=control_profile_json(_kind,_id); t:=control_profile_table(_kind);
 tenant:=nullif(src->>'tenant_id','')::uuid;
 IF (_kind='seller' AND NOT public.can_manage_startup(auth.uid(),tenant)) OR (_kind='buyer' AND NOT public.can_manage_investor(auth.uid(),tenant)) OR (_kind='advisor' AND NOT public.can_manage_advisor_firm(_id)) THEN RAISE EXCEPTION 'Forbidden'; END IF;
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
REVOKE ALL ON FUNCTION public.control_group_assign(text,uuid,text,uuid,boolean,text,uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.control_group_assign(text,uuid,text,uuid,boolean,text,uuid) TO authenticated,service_role;
CREATE FUNCTION public.control_group_lead(_kind text,_id uuid,_member uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE root jsonb; oldj jsonb;
BEGIN
 IF NOT coalesce(public.is_control(auth.uid()),false) OR public.account_role_of(auth.uid())<>'admin' THEN RAISE EXCEPTION 'Forbidden'; END IF;
 root:=control_profile_json(_kind,_id);
 IF root->>'client_profile_id'<>_id::text OR root->>'client_profile_kind'<>_kind OR root->>'client_profile_id' IS NULL THEN RAISE EXCEPTION 'Choose a client profile'; END IF;
 IF _member IS NOT NULL AND NOT EXISTS(SELECT 1 FROM team_members WHERE id=_member AND workspace_key='control' AND removed_at IS NULL AND role IN ('firm_admin','deal_lead')) THEN RAISE EXCEPTION 'Choose an active lead'; END IF;
 SELECT to_jsonb(l) INTO oldj FROM team_client_leads l WHERE workspace_key='control' AND client_kind=_kind AND client_id=_id FOR UPDATE;
 INSERT INTO team_client_leads(workspace_key,client_kind,client_id,member_id,set_by) VALUES('control',_kind,_id,_member,auth.uid()) ON CONFLICT(workspace_key,client_kind,client_id) DO UPDATE SET member_id=excluded.member_id,set_by=excluded.set_by,updated_at=now();
 INSERT INTO audit_logs(tenant_id,entity_type,entity_id,action,performed_by,old_value,new_value) VALUES(nullif(root->>'tenant_id','')::uuid,'client',_id,'CLIENT_LEAD_CHANGED',auth.uid(),oldj,jsonb_build_object('member_id',_member)); END $$;
REVOKE ALL ON FUNCTION public.control_group_lead(text,uuid,uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.control_group_lead(text,uuid,uuid) TO authenticated,service_role;
DO $$ DECLARE t text; cols text; an boolean;
BEGIN FOREACH t IN ARRAY ARRAY['startups','investors','advisor_firms'] LOOP
 an:=has_table_privilege('anon','public.'||t,'SELECT');
 SELECT string_agg(quote_ident(column_name),',' ORDER BY ordinal_position) INTO cols FROM information_schema.columns WHERE table_schema='public' AND table_name=t AND column_name NOT IN ('client_profile_kind','client_profile_id','client_started_at');
 EXECUTE format('REVOKE SELECT ON public.%I FROM authenticated,anon',t);
 EXECUTE format('GRANT SELECT(%s) ON public.%I TO authenticated',cols,t);
 IF an THEN EXECUTE format('GRANT SELECT(%s) ON public.%I TO anon',cols,t); END IF;
 END LOOP; END $$;
