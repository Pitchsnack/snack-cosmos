CREATE OR REPLACE FUNCTION public.keep_profile_setup_reached()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  keys text[];
  old_index integer;
  new_index integer;
BEGIN
  IF TG_TABLE_NAME = 'investors' THEN
    keys := ARRAY['role','type','name','sectors','web','aum','ticket','rev','deals','photos','desc','team','listing','review'];
  ELSIF TG_TABLE_NAME = 'startups' THEN
    keys := ARRAY['role','name','sector','web','founded','rev','lic','photos','deal','handover','price','founder','listing','review'];
  ELSE
    keys := ARRAY['type','name','web','services','deal','team','sectors','contact','logo','desc','review'];
  END IF;
  old_index := coalesce(array_position(keys, OLD.setup_reached), 0);
  new_index := coalesce(array_position(keys, NEW.setup_reached), 0);
  IF new_index = 0 OR new_index < old_index THEN
    NEW.setup_reached := OLD.setup_reached;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER startups_setup_reached_monotonic
BEFORE UPDATE OF setup_reached ON public.startups
FOR EACH ROW EXECUTE FUNCTION public.keep_profile_setup_reached();