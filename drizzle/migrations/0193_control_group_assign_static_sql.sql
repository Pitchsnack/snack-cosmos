CREATE OR REPLACE FUNCTION public.control_group_assign(_kind text,_id uuid,_target_kind text DEFAULT NULL,_target_id uuid DEFAULT NULL,_new boolean DEFAULT false,_replacement_kind text DEFAULT NULL,_replacement_id uuid DEFAULT NULL)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE src jsonb; dst jsonb; rep jsonb; total int:=0; _at timestamptz; tenant uuid;
BEGIN
 IF NOT coalesce(public.is_control(auth.uid()),false) THEN RAISE EXCEPTION 'Forbidden'; END IF;
 IF _kind IS NULL OR _kind NOT IN ('seller','buyer','advisor') THEN RAISE EXCEPTION 'Unknown profile kind'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('control-client-groups'));
 src:=control_profile_json(_kind,_id);
 tenant:=nullif(src->>'tenant_id','')::uuid;
 IF (_kind='seller' AND NOT public.can_manage_startup(auth.uid(),tenant)) OR (_kind='buyer' AND NOT public.can_manage_investor(auth.uid(),tenant)) OR (_kind='advisor' AND NOT public.can_manage_advisor_firm(_id)) THEN RAISE EXCEPTION 'Forbidden'; END IF;
 IF (_new AND src->>'client_profile_kind'=_kind AND src->>'client_profile_id'=_id::text) OR (NOT _new AND src->>'client_profile_kind' IS NOT DISTINCT FROM _target_kind AND src->>'client_profile_id' IS NOT DISTINCT FROM _target_id::text) THEN RETURN; END IF;
 PERFORM set_config('app.control_group_write','on',true);
 IF src->>'client_profile_id'=_id::text AND src->>'client_profile_kind'=_kind AND NOT _new AND (_target_kind IS DISTINCT FROM _kind OR _target_id IS DISTINCT FROM _id) THEN
  SELECT
   (SELECT count(*) FROM public.startups s WHERE s.client_profile_kind=_kind AND s.client_profile_id=_id AND NOT (s.id=_id AND _kind='seller'))
   +(SELECT count(*) FROM public.investors i WHERE i.client_profile_kind=_kind AND i.client_profile_id=_id AND NOT (i.id=_id AND _kind='buyer'))
   +(SELECT count(*) FROM public.advisor_firms f WHERE f.client_profile_kind=_kind AND f.client_profile_id=_id AND NOT (f.id=_id AND _kind='advisor'))
  INTO total;
  IF total>0 THEN
   IF _replacement_id IS NULL THEN RAISE EXCEPTION 'Choose the new client profile'; END IF;
   rep:=control_profile_json(_replacement_kind,_replacement_id);
   IF rep->>'client_profile_kind'<>_kind OR rep->>'client_profile_id'<>_id::text OR _replacement_id=_id THEN RAISE EXCEPTION 'Choose a remaining member'; END IF;
   _at:=(src->>'client_started_at')::timestamptz;
   IF _replacement_kind='seller' THEN
    UPDATE public.startups SET client_profile_kind=_replacement_kind,client_profile_id=_replacement_id,client_started_at=_at WHERE id=_replacement_id;
   ELSIF _replacement_kind='buyer' THEN
    UPDATE public.investors SET client_profile_kind=_replacement_kind,client_profile_id=_replacement_id,client_started_at=_at WHERE id=_replacement_id;
   ELSIF _replacement_kind='advisor' THEN
    UPDATE public.advisor_firms SET client_profile_kind=_replacement_kind,client_profile_id=_replacement_id,client_started_at=_at WHERE id=_replacement_id;
   ELSE RAISE EXCEPTION 'Unknown profile kind'; END IF;
   UPDATE public.startups SET client_profile_kind=_replacement_kind,client_profile_id=_replacement_id,client_started_at=NULL WHERE client_profile_kind=_kind AND client_profile_id=_id AND id<>_id;
   UPDATE public.investors SET client_profile_kind=_replacement_kind,client_profile_id=_replacement_id,client_started_at=NULL WHERE client_profile_kind=_kind AND client_profile_id=_id AND id<>_id;
   UPDATE public.advisor_firms SET client_profile_kind=_replacement_kind,client_profile_id=_replacement_id,client_started_at=NULL WHERE client_profile_kind=_kind AND client_profile_id=_id AND id<>_id;
   UPDATE team_client_leads SET client_kind=_replacement_kind,client_id=_replacement_id,updated_at=now() WHERE workspace_key='control' AND client_kind=_kind AND client_id=_id;
   INSERT INTO audit_logs(tenant_id,entity_type,entity_id,action,performed_by,old_value,new_value) VALUES(tenant,'client',_id,'CLIENT_ROOT_REPLACED',auth.uid(),jsonb_build_object('kind',_kind,'id',_id),jsonb_build_object('kind',_replacement_kind,'id',_replacement_id));
  END IF;
 END IF;
 IF _new THEN _target_kind:=_kind; _target_id:=_id; _at:=now();
 ELSIF _target_id IS NOT NULL THEN
  dst:=control_profile_json(_target_kind,_target_id);
  IF dst->>'client_profile_kind'<>_target_kind OR dst->>'client_profile_id'<>_target_id::text OR dst->>'client_profile_id' IS NULL THEN RAISE EXCEPTION 'Choose a client profile'; END IF;
 ELSE _target_kind:=NULL; END IF;
 IF NOT _new THEN _at:=NULL; END IF;
 IF _kind='seller' THEN
  UPDATE public.startups SET client_profile_kind=_target_kind,client_profile_id=_target_id,client_started_at=_at WHERE id=_id;
 ELSIF _kind='buyer' THEN
  UPDATE public.investors SET client_profile_kind=_target_kind,client_profile_id=_target_id,client_started_at=_at WHERE id=_id;
 ELSE
  UPDATE public.advisor_firms SET client_profile_kind=_target_kind,client_profile_id=_target_id,client_started_at=_at WHERE id=_id;
 END IF;
 INSERT INTO audit_logs(tenant_id,entity_type,entity_id,action,performed_by,old_value,new_value) VALUES(tenant,'client_profile',_id,CASE WHEN _new THEN 'CLIENT_CREATED' WHEN src->>'client_profile_id' IS NULL THEN 'CLIENT_ASSIGNED' ELSE 'CLIENT_MOVED' END,auth.uid(),jsonb_build_object('kind',src->>'client_profile_kind','id',src->>'client_profile_id'),jsonb_build_object('kind',_target_kind,'id',_target_id));
END $function$;

REVOKE ALL ON FUNCTION public.control_group_assign(text,uuid,text,uuid,boolean,text,uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.control_group_assign(text,uuid,text,uuid,boolean,text,uuid) TO authenticated,service_role;