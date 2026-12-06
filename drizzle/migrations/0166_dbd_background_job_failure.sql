CREATE FUNCTION public.dbd_fail_job(_job uuid,_claim uuid,_error text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE j public.dbd_extraction_jobs;BEGIN
 PERFORM pg_advisory_xact_lock(61065001);SELECT * INTO j FROM public.dbd_extraction_jobs WHERE id=_job FOR UPDATE;
 IF j.id IS NULL OR j.status<>'running' OR j.claim_id IS DISTINCT FROM _claim THEN RETURN false;END IF;
 UPDATE public.dbd_call_logs SET error_text=_error,duration_ms=(extract(epoch FROM clock_timestamp()-started_at)*1000)::integer WHERE claim_id=_claim;
 UPDATE public.dbd_extraction_jobs SET status='failed',result='failed',error_message=_error,state_data=NULL,claim_id=NULL,claimed_at=NULL,finished_at=clock_timestamp(),updated_at=clock_timestamp(),duration_ms=(extract(epoch FROM clock_timestamp()-j.started_at)*1000)::integer WHERE id=j.id;
 INSERT INTO public.dbd_fetch_logs(registration_number,action,result,actor_id,error,duration_ms,call_count,source_screen) VALUES(j.registration_number,j.action,'failed',j.started_by,_error,(extract(epoch FROM clock_timestamp()-j.started_at)*1000)::integer,j.total_calls,j.source_screen);
 PERFORM public.dbd_job_monitor();RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.dbd_fail_job(uuid,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.dbd_fail_job(uuid,uuid,text) TO service_role;