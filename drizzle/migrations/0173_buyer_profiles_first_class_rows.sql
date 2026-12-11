ALTER TABLE public.buyer_profiles
  ADD COLUMN id uuid DEFAULT gen_random_uuid(),
  ADD COLUMN is_primary boolean NOT NULL DEFAULT true;

UPDATE public.buyer_profiles SET id = gen_random_uuid() WHERE id IS NULL;
ALTER TABLE public.buyer_profiles ALTER COLUMN id SET NOT NULL;
ALTER TABLE public.buyer_profiles DROP CONSTRAINT buyer_profiles_pkey;
ALTER TABLE public.buyer_profiles ADD CONSTRAINT buyer_profiles_pkey PRIMARY KEY (id);

WITH source AS (
  SELECT i.id AS investor_id, i.created_by, i.wizard
  FROM public.investors i
  WHERE i.wizard->>'admin_profile' = 'true'
    AND NOT EXISTS (SELECT 1 FROM public.buyer_profiles bp WHERE bp.investor_id = i.id)
), inserted AS (
  INSERT INTO public.buyer_profiles
  SELECT (rec).*
  FROM source s
  CROSS JOIN LATERAL (
    SELECT jsonb_populate_record(
      null::public.buyer_profiles,
      jsonb_build_object(
        'ref_no', 'INV-' || nextval('public.buyer_profile_ref_seq')::text,
        'code_name', '',
        'show_name', false,
        'status', 'draft',
        'sectors', '[]'::jsonb,
        'stages', '[]'::jsonb,
        'deal_types', '[]'::jsonb,
        'people', '[]'::jsonb,
        'portfolio', '[]'::jsonb,
        'profile_views_month', 0,
        'created_at', now(),
        'updated_at', now(),
        'approval_status', 'draft',
        'decision_reasons', '[]'::jsonb
      ) || COALESCE(s.wizard->'bp', '{}'::jsonb) || jsonb_build_object(
        'id', gen_random_uuid(),
        'user_id', s.created_by,
        'investor_id', s.investor_id,
        'is_primary', false
      )
    ) AS rec
  ) p
  RETURNING id, investor_id, ref_no
)
SELECT count(*) AS migrated_profiles FROM inserted;

CREATE UNIQUE INDEX buyer_profiles_one_primary_per_user ON public.buyer_profiles (user_id) WHERE is_primary;

COMMENT ON COLUMN public.buyer_profiles.id IS 'Independent buyer profile record ID; user_id identifies the person and is not unique.';
COMMENT ON COLUMN public.buyer_profiles.is_primary IS 'Exactly one account-owned primary profile per user; Control-added profiles are false.';
COMMENT ON COLUMN public.investors.wizard IS 'Wizard state and translations. DEPRECATED: wizard.bp is a rollback copy only; buyer fields live in buyer_profiles.';

CREATE OR REPLACE FUNCTION public.investor_is_verified(_ids uuid[])
RETURNS TABLE(investor_id uuid, verified boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT v.investor_id, v.status = 'verified'
  FROM public.investor_profile_verifications v
  JOIN public.buyer_profiles bp ON bp.investor_id = v.investor_id
  WHERE v.investor_id = ANY(_ids)
    AND bp.approval_status = 'approved'
$$;
REVOKE EXECUTE ON FUNCTION public.investor_is_verified(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.investor_is_verified(uuid[]) TO authenticated, service_role;