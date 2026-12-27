CREATE FUNCTION public.control_client_withdrawal_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE k text; ident uuid; root jsonb; retiring boolean; linked boolean;
BEGIN
 IF TG_TABLE_NAME='hidden_profiles' THEN k:='seller';ident:=NEW.startup_id;retiring:=OLD.live IS NOT NULL AND NEW.live IS NULL;
 ELSIF TG_TABLE_NAME='buyer_profiles' THEN k:='buyer';ident:=NEW.investor_id;retiring:=OLD.status='live' AND NEW.status<>'live';
 ELSE k:='advisor';ident:=NEW.id;retiring:=OLD.status='live' AND NEW.status<>'live'; END IF;
 IF NOT retiring OR ident IS NULL THEN RETURN NEW; END IF;
 root:=control_profile_json(k,ident);
 IF root->>'client_profile_kind'=k AND root->>'client_profile_id'=ident::text THEN
 SELECT EXISTS(SELECT 1 FROM startups WHERE client_profile_kind=k AND client_profile_id=ident AND (k<>'seller' OR id<>ident) UNION ALL SELECT 1 FROM investors WHERE client_profile_kind=k AND client_profile_id=ident AND (k<>'buyer' OR id<>ident) UNION ALL SELECT 1 FROM advisor_firms WHERE client_profile_kind=k AND client_profile_id=ident AND (k<>'advisor' OR id<>ident)) INTO linked;
 IF linked THEN RAISE EXCEPTION 'Choose the new client profile before withdrawing this profile'; END IF; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER control_client_withdrawal_guard BEFORE UPDATE ON public.hidden_profiles FOR EACH ROW EXECUTE FUNCTION public.control_client_withdrawal_guard();
CREATE TRIGGER control_client_withdrawal_guard BEFORE UPDATE ON public.buyer_profiles FOR EACH ROW EXECUTE FUNCTION public.control_client_withdrawal_guard();
CREATE TRIGGER control_client_withdrawal_guard BEFORE UPDATE ON public.advisor_firms FOR EACH ROW EXECUTE FUNCTION public.control_client_withdrawal_guard();
