-- The stored record's primary key is the authoritative registration number;
-- older extractor payloads omit its duplicate inside info. No rows are changed.
DO $$ DECLARE def text; BEGIN
 def:=pg_get_functiondef('public.make_register_verification(uuid)'::regprocedure);
 def:=replace(def,'SELECT data INTO d FROM public.dbd_company_records', 'SELECT jsonb_set(data,''{info,registration_number}'',to_jsonb(registration_number),true) INTO d FROM public.dbd_company_records');
 EXECUTE def;
END $$;