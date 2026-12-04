DO $$ DECLARE def text; old text; BEGIN
 def:=pg_get_functiondef('public.verification_calculate(text,jsonb,text[],text[],timestamptz)'::regprocedure);
 old:=def;
 def:=replace(def,' AND nullif(i->>''shares'','''') IS NOT NULL AND nullif(i->>''par_value'','''') IS NOT NULL','');
 IF def=old THEN RAISE EXCEPTION 'check 4 expression not found'; END IF;
 EXECUTE def;
 def:=pg_get_functiondef('public.make_register_verification(uuid)'::regprocedure);
 old:=def;
 def:=replace(def,'concat_ws('' · '',d->''info''->>''registered_capital_th_raw'',d->''info''->>''shares'',d->''info''->>''par_value'')','coalesce(d->''info''->>''registered_capital_th_raw'',d->''info''->>''registered_capital_thb'')');
 IF def=old THEN RAISE EXCEPTION 'check 4 detail not found'; END IF;
 EXECUTE def;
END $$;