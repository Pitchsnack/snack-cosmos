ALTER TABLE public.contact_enquiries ADD COLUMN admin_note text;
ALTER TABLE public.contact_enquiries DROP CONSTRAINT contact_enquiries_status_check;
ALTER TABLE public.contact_enquiries ADD CONSTRAINT contact_enquiries_status_check CHECK (status IN ('new','contacted','done','replied','closed'));
CREATE TABLE public.contact_enquiry_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 enquiry_id uuid NOT NULL REFERENCES public.contact_enquiries(id) ON DELETE CASCADE,
 admin_user_id uuid NOT NULL,
 kind text NOT NULL CHECK (kind IN ('status','note')),
 from_status text,
 to_status text,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.contact_enquiry_events TO authenticated;
GRANT ALL ON public.contact_enquiry_events TO service_role;
ALTER TABLE public.contact_enquiry_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY contact_enquiry_events_admin_read ON public.contact_enquiry_events FOR SELECT TO authenticated USING (public.is_control(auth.uid()) AND public.account_role_of(auth.uid()) = 'admin');
CREATE INDEX contact_enquiry_events_enquiry_date ON public.contact_enquiry_events(enquiry_id,created_at);
CREATE OR REPLACE FUNCTION public.admin_contact_enquiry_save(_id uuid, _kind text, _status text DEFAULT NULL, _note text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE old_status text; normalized text;
BEGIN
 IF auth.uid() IS NULL OR NOT public.is_control(auth.uid()) OR public.account_role_of(auth.uid()) IS DISTINCT FROM 'admin' THEN RAISE EXCEPTION 'Admin only'; END IF;
 SELECT status INTO old_status FROM public.contact_enquiries WHERE id = _id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Request not found'; END IF;
 normalized := CASE old_status WHEN 'replied' THEN 'contacted' WHEN 'closed' THEN 'done' ELSE old_status END;
 IF _kind = 'status' THEN
  IF NOT ((normalized = 'new' AND _status IN ('contacted','done')) OR (normalized = 'contacted' AND _status = 'done') OR (normalized = 'done' AND _status = 'new')) THEN RAISE EXCEPTION 'Invalid status change'; END IF;
  UPDATE public.contact_enquiries SET status = _status WHERE id = _id;
  INSERT INTO public.contact_enquiry_events(enquiry_id,admin_user_id,kind,from_status,to_status) VALUES (_id,auth.uid(),'status',old_status,_status);
 ELSIF _kind = 'note' THEN
  IF char_length(coalesce(_note,'')) > 10000 THEN RAISE EXCEPTION 'Note is too long'; END IF;
  UPDATE public.contact_enquiries SET admin_note = coalesce(_note,'') WHERE id = _id;
  INSERT INTO public.contact_enquiry_events(enquiry_id,admin_user_id,kind) VALUES (_id,auth.uid(),'note');
 ELSE RAISE EXCEPTION 'Invalid action'; END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_contact_enquiry_save(uuid,text,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_contact_enquiry_save(uuid,text,text,text) TO authenticated;
