ALTER TABLE public.deal_pipelines ADD COLUMN IF NOT EXISTS investor_id uuid REFERENCES public.investors(id);
UPDATE public.deal_pipelines d SET investor_id = b.investor_id FROM public.buyer_profiles b WHERE b.user_id = d.buyer_user_id AND d.investor_id IS NULL AND b.investor_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS deal_pipelines_investor_id_idx ON public.deal_pipelines (investor_id);

CREATE OR REPLACE FUNCTION public.deal_pipeline_fill_investor() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.investor_id IS NULL THEN
    SELECT investor_id INTO NEW.investor_id FROM public.buyer_profiles WHERE user_id = NEW.buyer_user_id;
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.deal_pipeline_fill_investor() FROM public, anon, authenticated;
DROP TRIGGER IF EXISTS tg_deal_pipeline_fill_investor ON public.deal_pipelines;
CREATE TRIGGER tg_deal_pipeline_fill_investor BEFORE INSERT ON public.deal_pipelines FOR EACH ROW EXECUTE FUNCTION public.deal_pipeline_fill_investor();

INSERT INTO public.investor_ownership (tenant_id, investor_id, owning_agent_user_id)
SELECT i.tenant_id, i.id, i.created_by FROM public.investors i
WHERE i.wizard->>'admin_profile' = 'true' AND i.created_by IS NOT NULL AND i.tenant_id IS NOT NULL
  AND EXISTS (SELECT 1 FROM public.users u WHERE u.id = i.created_by)
ON CONFLICT (investor_id) DO NOTHING;