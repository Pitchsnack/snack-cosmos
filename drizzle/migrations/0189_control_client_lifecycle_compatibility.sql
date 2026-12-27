CREATE OR REPLACE FUNCTION public.control_client_withdrawal_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE k text; ident uuid; root jsonb; retiring boolean; linked boolean;
BEGIN
 IF TG_TABLE_NAME='hidden_profiles' THEN k:='seller';ident:=NEW.startup_id;retiring:=OLD.live IS NOT NULL AND NEW.live IS NULL;
 ELSIF TG_TABLE_NAME='buyer_profiles' THEN k:='buyer';ident:=NEW.investor_id;retiring:=OLD.status='live' AND NEW.status<>'live';
 ELSE k:='advisor';ident:=NEW.id;retiring:=OLD.status='live' AND NEW.status<>'live'; END IF;
 IF NOT retiring OR ident IS NULL THEN RETURN NEW; END IF;
 EXECUTE format('SELECT jsonb_build_object(''client_profile_kind'',p.client_profile_kind,''client_profile_id'',p.client_profile_id,''run_by'',p.run_by) FROM public.%I p WHERE id=$1',control_profile_table(k)) INTO root USING ident;
 IF root IS NULL OR root->>'run_by' IS DISTINCT FROM 'pitchsnack' THEN RETURN NEW; END IF;
 IF root->>'client_profile_kind'=k AND root->>'client_profile_id'=ident::text THEN
 SELECT EXISTS(SELECT 1 FROM startups WHERE client_profile_kind=k AND client_profile_id=ident AND (k<>'seller' OR id<>ident) UNION ALL SELECT 1 FROM investors WHERE client_profile_kind=k AND client_profile_id=ident AND (k<>'buyer' OR id<>ident) UNION ALL SELECT 1 FROM advisor_firms WHERE client_profile_kind=k AND client_profile_id=ident AND (k<>'advisor' OR id<>ident)) INTO linked;
 IF linked THEN RAISE EXCEPTION 'Choose the new client profile before withdrawing this profile'; END IF; END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.control_root_lead_cleanup() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE k text; actor uuid;
BEGIN
 k:=CASE TG_TABLE_NAME WHEN 'startups' THEN 'seller' WHEN 'investors' THEN 'buyer' ELSE 'advisor' END;
 IF OLD.client_profile_kind=k AND OLD.client_profile_id=OLD.id AND (TG_OP='DELETE' OR NEW.client_profile_kind IS DISTINCT FROM k OR NEW.client_profile_id IS DISTINCT FROM OLD.id OR NEW.run_by IS DISTINCT FROM 'pitchsnack') THEN
 IF TG_OP='UPDATE' THEN actor:=coalesce(auth.uid(),nullif(to_jsonb(NEW)->>'updated_by','')::uuid); ELSE actor:=auth.uid(); END IF;
 IF actor IS NOT NULL THEN PERFORM set_config('app.control_actor',actor::text,true); END IF;
 DELETE FROM team_client_leads WHERE workspace_key='control' AND client_kind=k AND client_id=OLD.id;
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.control_lead_audit() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE beforej jsonb; afterj jsonb; r jsonb; actor uuid;
BEGIN
 IF TG_OP<>'INSERT' THEN beforej:=to_jsonb(OLD); END IF;
 IF TG_OP<>'DELETE' THEN afterj:=to_jsonb(NEW); END IF;
 r:=coalesce(afterj,beforej);
 IF r->>'workspace_key'='control' AND (TG_OP<>'UPDATE' OR (afterj->>'member_id',afterj->>'client_kind',afterj->>'client_id') IS DISTINCT FROM (beforej->>'member_id',beforej->>'client_kind',beforej->>'client_id')) THEN
 actor:=coalesce(auth.uid(),nullif(current_setting('app.control_actor',true),'')::uuid,nullif(r->>'set_by','')::uuid);
 INSERT INTO audit_logs(entity_type,entity_id,action,performed_by,old_value,new_value) VALUES('client',(r->>'client_id')::uuid,'CLIENT_LEAD_CHANGED',actor,beforej,afterj);
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END $$;
