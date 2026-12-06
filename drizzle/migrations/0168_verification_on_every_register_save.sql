DO $$
DECLARE def text; marker text := 'RETURN jsonb_build_object(''retrieved_at'', new_at, ''old_retrieved_at'', old_at, ''startup_ids'', to_jsonb(sids));';
BEGIN
  def := pg_get_functiondef('public.dbd_store_save(uuid,text,text,text,text,jsonb,jsonb,text)'::regprocedure);
  IF strpos(def, marker) = 0 THEN RAISE EXCEPTION 'Register save return marker not found'; END IF;
  def := replace(def, marker, E'-- Make verification after all stored facts and profile fields are saved.\n  FOR s IN SELECT unnest(sids) AS id LOOP\n    PERFORM public.make_register_verification(s.id);\n  END LOOP;\n  ' || marker);
  EXECUTE def;
END $$;