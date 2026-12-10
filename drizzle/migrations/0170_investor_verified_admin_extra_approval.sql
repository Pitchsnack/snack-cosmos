CREATE OR REPLACE FUNCTION public.investor_is_verified(_ids uuid[])
RETURNS TABLE(investor_id uuid, verified boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT v.investor_id, v.status = 'verified'
  FROM public.investor_profile_verifications v
  JOIN public.investors i ON i.id = v.investor_id
  LEFT JOIN public.buyer_profiles bp ON bp.investor_id = v.investor_id
  WHERE v.investor_id = ANY(_ids)
    AND (
      bp.approval_status = 'approved'
      OR (
        bp.investor_id IS NULL
        AND i.wizard->>'admin_profile' = 'true'
        AND i.wizard->'bp'->>'approval_status' = 'approved'
      )
    )
$$;
REVOKE EXECUTE ON FUNCTION public.investor_is_verified(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.investor_is_verified(uuid[]) TO authenticated, service_role;