DO $$ DECLARE def text;BEGIN
 SELECT pg_get_functiondef('public.dbd_store_save(uuid,text,text,text,text,jsonb,jsonb,text)'::regprocedure) INTO def;
 def:=replace(def,'current_setting(''app.dbd_queue_write'',true)=''on''','coalesce(current_setting(''app.dbd_queue_write'',true),'''')=''on''');EXECUTE def;
 SELECT pg_get_functiondef('public.dbd_enqueue(uuid,text,text,text,boolean,jsonb)'::regprocedure) INTO def;
 def:=replace(def,'IF FOUND THEN RETURN jsonb_build_object(''ok'',true,','IF FOUND THEN IF _target IS NOT NULL AND _target IS DISTINCT FROM j.registration_target THEN RETURN jsonb_build_object(''ok'',false,''error'',''An extraction for this number is already running. Wait for it to finish, then change the registration number.''); END IF; RETURN jsonb_build_object(''ok'',true,');EXECUTE def;
END $$;