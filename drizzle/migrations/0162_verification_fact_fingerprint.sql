-- Retrieval timestamps are not verification facts: refreshing identical facts
-- must retain checked_at and certification.
DO $$ DECLARE def text; BEGIN
 def:=pg_get_functiondef('public.make_register_verification(uuid)'::regprocedure);
 def:=replace(def,'jsonb_build_array(d,names,founders,calc)', 'jsonb_build_array((d->''info'') - ''retrieved_at'' - ''source_name'' - ''source_url'',d->''directors'',names,founders,calc)');
 EXECUTE def;
END $$;