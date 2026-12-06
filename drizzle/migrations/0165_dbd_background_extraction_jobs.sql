CREATE TABLE public.dbd_extraction_jobs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), registration_number text NOT NULL CHECK (registration_number ~ '^\d{13}$'), action text NOT NULL CHECK(action IN ('extract','refresh')),
 source_screen text NOT NULL CHECK(source_screen IN ('approvals','change_registration','reports_hub','financials','paid_reports','paid_reports_bulk','advisor_registry')),
 status text NOT NULL DEFAULT 'queued' CHECK(status IN ('queued','running','complete','incomplete','failed')), current_step text NOT NULL DEFAULT 'info' CHECK(current_step IN ('info','position','income','ratios')),
 attempt integer NOT NULL DEFAULT 1 CHECK(attempt IN (1,2)), replace_manual boolean NOT NULL DEFAULT false, started_by uuid NOT NULL, actor_name text NOT NULL DEFAULT 'Admin',
 total_calls integer NOT NULL DEFAULT 0 CHECK(total_calls BETWEEN 0 AND 8), duration_ms integer, result text, missing_parts text[], error_message text, state_data jsonb,
 claim_id uuid, claimed_at timestamptz, next_attempt_at timestamptz NOT NULL DEFAULT now(), started_at timestamptz, finished_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),expected_retrieved_at timestamptz,registration_target jsonb,report_error text
);
GRANT SELECT ON public.dbd_extraction_jobs TO authenticated;
GRANT ALL ON public.dbd_extraction_jobs TO service_role;
ALTER TABLE public.dbd_extraction_jobs ENABLE ROW LEVEL SECURITY;
CREATE POLICY admin_read_jobs ON public.dbd_extraction_jobs FOR SELECT TO authenticated USING(public.is_control(auth.uid()) OR public.role_is(auth.uid(),'admin'));
CREATE UNIQUE INDEX dbd_one_active_registration ON public.dbd_extraction_jobs(registration_number) WHERE status IN ('queued','running');
CREATE UNIQUE INDEX dbd_one_running_company ON public.dbd_extraction_jobs((true)) WHERE status='running';
CREATE TABLE public.dbd_call_logs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),job_id uuid REFERENCES public.dbd_extraction_jobs(id) ON DELETE CASCADE,registration_number text,
 page text CHECK(page IN ('info','position','income','ratios')),attempt integer CHECK(attempt IN (1,2)),claim_id uuid UNIQUE,
 started_at timestamptz NOT NULL DEFAULT now(),duration_ms integer,status_code integer,error_text text,is_retry boolean NOT NULL DEFAULT false,created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(job_id,page,attempt)
);
GRANT SELECT ON public.dbd_call_logs TO authenticated;
GRANT ALL ON public.dbd_call_logs TO service_role;
ALTER TABLE public.dbd_call_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY admin_read_calls ON public.dbd_call_logs FOR SELECT TO authenticated USING(public.is_control(auth.uid()) OR public.role_is(auth.uid(),'admin'));
ALTER TABLE public.dbd_fetch_logs ADD COLUMN duration_ms integer,ADD COLUMN call_count integer,ADD COLUMN missing_parts text[],ADD COLUMN source_screen text;
DO $$ DECLARE c record; BEGIN FOR c IN SELECT conname FROM pg_constraint WHERE conrelid='public.dbd_fetch_logs'::regclass AND contype='c' AND pg_get_constraintdef(oid) LIKE '%result%' LOOP EXECUTE format('ALTER TABLE public.dbd_fetch_logs DROP CONSTRAINT %I',c.conname); END LOOP; END $$;
ALTER TABLE public.dbd_fetch_logs ADD CONSTRAINT dbd_fetch_result_background CHECK(result IN ('ok','failed','not_found','incomplete'));
CREATE FUNCTION public.dbd_queue_wake() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN PERFORM cron.alter_job(7,active := true); END $$;
CREATE FUNCTION public.dbd_queue_enqueued() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN PERFORM public.dbd_queue_wake(); RETURN NEW; END $$;
CREATE TRIGGER dbd_queue_enqueue AFTER INSERT ON public.dbd_extraction_jobs FOR EACH ROW EXECUTE FUNCTION public.dbd_queue_enqueued();
CREATE FUNCTION public.dbd_enqueue(_actor uuid,_reg text,_action text,_screen text,_replace boolean DEFAULT false,_target jsonb DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE j public.dbd_extraction_jobs;r public.dbd_company_records; BEGIN
 PERFORM pg_advisory_xact_lock(61065001);
 IF NOT(public.is_control(_actor) OR public.role_is(_actor,'admin')) THEN RAISE EXCEPTION 'Admin only'; END IF;
 SELECT * INTO j FROM public.dbd_extraction_jobs WHERE registration_number=_reg AND status IN ('queued','running');
 IF FOUND THEN RETURN jsonb_build_object('ok',true,'jobId',j.id,'status',j.status,'queued',true); END IF;
 SELECT * INTO r FROM public.dbd_company_records WHERE registration_number=_reg;
 IF r.registration_number IS NOT NULL AND _action='extract' AND _target IS NULL THEN RETURN jsonb_build_object('ok',false,'error','Data is already stored. Use Refresh to fetch it again.'); END IF;
 IF r.source='manual' AND NOT _replace THEN RETURN jsonb_build_object('ok',false,'error','Confirm before replacing data entered by hand.'); END IF;
 INSERT INTO public.dbd_extraction_jobs(registration_number,action,source_screen,replace_manual,started_by,actor_name,expected_retrieved_at,registration_target) VALUES(_reg,_action,_screen,_replace,_actor,coalesce((SELECT nullif(trim(concat_ws(' ',first_name,last_name)),'') FROM public.users WHERE id=_actor),'Admin'),r.retrieved_at,_target) RETURNING * INTO j;
 RETURN jsonb_build_object('ok',true,'jobId',j.id,'status',j.status,'queued',true);
END $$;
CREATE FUNCTION public.dbd_job_monitor() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE j public.dbd_extraction_jobs;BEGIN
 PERFORM pg_advisory_xact_lock(61065001);
 FOR j IN SELECT * FROM public.dbd_extraction_jobs WHERE status='running' AND(started_at<=clock_timestamp()-interval '10 minutes' OR(claim_id IS NOT NULL AND claimed_at<=clock_timestamp()-interval '95 seconds')) FOR UPDATE LOOP
 UPDATE public.dbd_extraction_jobs SET status='failed',result='failed',error_message=CASE WHEN j.started_at<=clock_timestamp()-interval '10 minutes' THEN 'Timed out after 10 minutes. Nothing was saved.' ELSE 'The page call did not finish. Nothing was saved; previous data is kept.' END,state_data=NULL,claim_id=NULL,finished_at=clock_timestamp(),updated_at=clock_timestamp(),duration_ms=(extract(epoch FROM clock_timestamp()-j.started_at)*1000)::integer WHERE id=j.id;
 UPDATE public.dbd_call_logs SET error_text='Page call did not finish',duration_ms=(extract(epoch FROM clock_timestamp()-started_at)*1000)::integer WHERE claim_id=j.claim_id AND duration_ms IS NULL;
 INSERT INTO public.dbd_fetch_logs(registration_number,action,result,actor_id,error,duration_ms,call_count,source_screen) VALUES(j.registration_number,j.action,'failed',j.started_by,'Background extraction timed out; previous data kept',(extract(epoch FROM clock_timestamp()-j.started_at)*1000)::integer,j.total_calls,j.source_screen);
 END LOOP;
 IF NOT EXISTS(SELECT 1 FROM public.dbd_extraction_jobs WHERE status IN ('queued','running')) THEN PERFORM cron.alter_job(7,active := false); END IF;
END $$;
CREATE FUNCTION public.dbd_claim_page() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE j public.dbd_extraction_jobs;cid uuid;BEGIN
 PERFORM pg_advisory_xact_lock(61065001);PERFORM public.dbd_job_monitor();
 SELECT * INTO j FROM public.dbd_extraction_jobs WHERE status='running' FOR UPDATE;
 IF NOT FOUND THEN SELECT * INTO j FROM public.dbd_extraction_jobs WHERE status='queued' ORDER BY created_at,id LIMIT 1 FOR UPDATE;IF NOT FOUND THEN RETURN NULL;END IF;UPDATE public.dbd_extraction_jobs SET status='running',started_at=clock_timestamp() WHERE id=j.id RETURNING * INTO j;END IF;
 IF j.claim_id IS NOT NULL OR j.next_attempt_at>clock_timestamp() OR j.total_calls>=8 THEN RETURN NULL;END IF;
 IF EXISTS(SELECT 1 FROM public.dbd_call_logs WHERE job_id=j.id AND page=j.current_step AND attempt=j.attempt) THEN RETURN NULL;END IF;
 cid:=gen_random_uuid();INSERT INTO public.dbd_call_logs(job_id,registration_number,page,attempt,claim_id,is_retry) VALUES(j.id,j.registration_number,j.current_step,j.attempt,cid,j.attempt=2);
 UPDATE public.dbd_extraction_jobs SET claim_id=cid,claimed_at=clock_timestamp(),total_calls=total_calls+1,updated_at=clock_timestamp() WHERE id=j.id RETURNING * INTO j;RETURN to_jsonb(j);
END $$;
DO $$ DECLARE def text;BEGIN SELECT pg_get_functiondef('public.dbd_store_save(uuid,text,text,text,text,jsonb,jsonb,text)'::regprocedure) INTO def;def:=replace(def,'IF NOT public.is_control(_actor) THEN','IF NOT public.is_control(_actor) AND NOT (public.role_is(_actor, ''admin'') AND _action IN (''extract'',''refresh'') AND _source=''dbd'' AND current_setting(''app.dbd_queue_write'',true)=''on'') THEN');EXECUTE def;END $$;
CREATE FUNCTION public.dbd_finish_page(_job uuid,_claim uuid,_html text,_success boolean,_terminal text,_missing text[],_error text,_duration integer,_http integer,_data jsonb DEFAULT NULL,_raw jsonb DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE j public.dbd_extraction_jobs;res jsonb;next_step text;r public.dbd_company_records;target_old text;BEGIN
 PERFORM pg_advisory_xact_lock(61065001);SELECT * INTO j FROM public.dbd_extraction_jobs WHERE id=_job FOR UPDATE;
 IF j.id IS NULL OR j.status<>'running' OR j.claim_id IS DISTINCT FROM _claim OR j.started_at<=clock_timestamp()-interval '10 minutes' OR j.claimed_at<=clock_timestamp()-interval '95 seconds' THEN RETURN jsonb_build_object('accepted',false);END IF;
 UPDATE public.dbd_call_logs SET duration_ms=_duration,status_code=_http,error_text=_error WHERE claim_id=_claim;
 IF NOT _success AND j.attempt=1 AND coalesce(_terminal,'')<>'not_found' THEN UPDATE public.dbd_extraction_jobs SET attempt=2,next_attempt_at=clock_timestamp()+interval '30 seconds',claim_id=NULL,claimed_at=NULL,updated_at=clock_timestamp() WHERE id=j.id;RETURN jsonb_build_object('accepted',true,'retry',true);END IF;
 IF _success THEN
 UPDATE public.dbd_extraction_jobs SET state_data=coalesce(state_data,'{}')||jsonb_build_object(j.current_step,_html) WHERE id=j.id;
 IF _terminal IS NULL THEN next_step:=CASE j.current_step WHEN 'info' THEN 'position' WHEN 'position' THEN 'income' WHEN 'income' THEN 'ratios' END;IF next_step IS NULL THEN RAISE EXCEPTION 'Final page needs a verified outcome';END IF;
 UPDATE public.dbd_extraction_jobs SET current_step=next_step,attempt=1,claim_id=NULL,claimed_at=NULL,next_attempt_at=clock_timestamp(),updated_at=clock_timestamp() WHERE id=j.id;RETURN jsonb_build_object('accepted',true,'next',next_step);END IF;END IF;
 IF _success AND _terminal IN ('ok','no_financials') THEN
 IF NOT(public.is_control(j.started_by) OR public.role_is(j.started_by,'admin')) THEN RAISE EXCEPTION 'Admin access was removed';END IF;
 SELECT * INTO r FROM public.dbd_company_records WHERE registration_number=j.registration_number;
 IF r.retrieved_at IS DISTINCT FROM j.expected_retrieved_at THEN RAISE EXCEPTION 'Stored data changed during extraction; it was not replaced';END IF;
 IF r.source='manual' AND NOT j.replace_manual THEN RAISE EXCEPTION 'Manual replacement was not confirmed';END IF;
 IF _terminal='no_financials' AND r.registration_number IS NOT NULL THEN RAISE EXCEPTION 'The register shows no statements; previous stored data was not replaced';END IF;
 IF _data IS NULL OR _raw->'company'->>'registeredNumber' IS DISTINCT FROM j.registration_number THEN RAISE EXCEPTION 'Unverified company copy';END IF;
 IF j.current_step<>'ratios' AND _terminal<>'no_financials' THEN RAISE EXCEPTION 'Not all pages finished';END IF;
 PERFORM set_config('app.dbd_queue_write','on',true);
 IF j.registration_target IS NOT NULL THEN
 IF NOT((j.registration_target->>'table'='startups' AND j.registration_target->>'column'='registered_number') OR(j.registration_target->>'table' IN ('investors','advisor_firms') AND j.registration_target->>'column'='registration_no')) THEN RAISE EXCEPTION 'Invalid registration target';END IF;
 EXECUTE format('SELECT %I FROM public.%I WHERE id=$1 FOR UPDATE',j.registration_target->>'column',j.registration_target->>'table') INTO target_old USING(j.registration_target->>'id')::uuid;
 IF target_old IS DISTINCT FROM j.registration_target->>'old' THEN RAISE EXCEPTION 'Registration changed during extraction';END IF;
 EXECUTE format('UPDATE public.%I SET %I=$1,reg_locked_at=clock_timestamp() WHERE id=$2',j.registration_target->>'table',j.registration_target->>'column') USING j.registration_number,(j.registration_target->>'id')::uuid;
 INSERT INTO public.audit_logs(entity_type,entity_id,action,performed_by,old_value,new_value) VALUES(j.registration_target->>'table',(j.registration_target->>'id')::uuid,'registration_number_changed',j.started_by,jsonb_build_object('registration_number',target_old),jsonb_build_object('registration_number',j.registration_number));END IF;
 res:=public.dbd_store_save(j.started_by,j.registration_number,j.action,'dbd','Company register',_data,_raw,j.actor_name);
 UPDATE public.dbd_fetch_logs SET duration_ms=(extract(epoch FROM clock_timestamp()-j.started_at)*1000)::integer,call_count=j.total_calls,source_screen=j.source_screen WHERE registration_number=j.registration_number AND new_retrieved_at=(res->>'retrieved_at')::timestamptz AND action=j.action;
 ELSE INSERT INTO public.dbd_fetch_logs(registration_number,action,result,actor_id,error,note,duration_ms,call_count,missing_parts,source_screen) VALUES(j.registration_number,j.action,CASE WHEN _terminal='not_found' THEN 'not_found' WHEN _terminal='incomplete' THEN 'incomplete' ELSE 'failed' END,j.started_by,_error,'Nothing saved; previous stored data kept',(extract(epoch FROM clock_timestamp()-j.started_at)*1000)::integer,j.total_calls,_missing,j.source_screen);END IF;
 UPDATE public.dbd_extraction_jobs SET status=CASE WHEN _success THEN 'complete' WHEN _terminal='incomplete' THEN 'incomplete' ELSE 'failed' END,result=_terminal,error_message=_error,missing_parts=_missing,state_data=NULL,claim_id=NULL,claimed_at=NULL,finished_at=clock_timestamp(),updated_at=clock_timestamp(),duration_ms=(extract(epoch FROM clock_timestamp()-j.started_at)*1000)::integer WHERE id=j.id;
 PERFORM public.dbd_job_monitor();RETURN jsonb_build_object('accepted',true,'complete',_success,'saved',res);
END $$;
REVOKE ALL ON FUNCTION public.dbd_queue_wake(),public.dbd_queue_enqueued(),public.dbd_enqueue(uuid,text,text,text,boolean,jsonb),public.dbd_job_monitor(),public.dbd_claim_page(),public.dbd_finish_page(uuid,uuid,text,boolean,text,text[],text,integer,integer,jsonb,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.dbd_queue_wake(),public.dbd_enqueue(uuid,text,text,text,boolean,jsonb),public.dbd_job_monitor(),public.dbd_claim_page(),public.dbd_finish_page(uuid,uuid,text,boolean,text,text[],text,integer,integer,jsonb,jsonb) TO service_role;