CREATE FUNCTION public.control_group_delete_draft(_kind text,_id uuid,_replacement_kind text DEFAULT NULL,_replacement_id uuid DEFAULT NULL) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE src jsonb; tbl text;
BEGIN
 IF NOT coalesce(public.is_control(auth.uid()),false) THEN RAISE EXCEPTION 'Forbidden'; END IF;
 src:=public.control_profile_json(_kind,_id);tbl:=public.control_profile_table(_kind);
 IF src->>'client_profile_id'=_id::text AND _replacement_id IS NOT NULL THEN
 PERFORM public.control_group_assign(_kind,_id,_replacement_kind,_replacement_id,false,_replacement_kind,_replacement_id);
 END IF;
 EXECUTE format('DELETE FROM public.%I WHERE id=$1',tbl) USING _id;
END $$;
REVOKE ALL ON FUNCTION public.control_group_delete_draft(text,uuid,text,uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.control_group_delete_draft(text,uuid,text,uuid) TO authenticated,service_role;