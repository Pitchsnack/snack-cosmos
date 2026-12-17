-- Who opened a listing in Browse listings (one row per person, listing and Bangkok day).
CREATE TABLE public.listing_views (
  hidden_profile_id uuid NOT NULL REFERENCES public.hidden_profiles(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  day date NOT NULL DEFAULT ((now() AT TIME ZONE 'Asia/Bangkok')::date),
  PRIMARY KEY (hidden_profile_id, user_id, day)
);
REVOKE ALL ON public.listing_views FROM anon, authenticated;
GRANT ALL ON public.listing_views TO service_role;
ALTER TABLE public.listing_views ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.listing_views IS 'Server only: no client policies. Each person counts once per listing on the Browse card pill; Admin is never recorded.';

-- Who opened an investor profile in Browse investors (one row per person, profile and Bangkok day).
CREATE TABLE public.investor_profile_views (
  investor_id uuid NOT NULL REFERENCES public.investors(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  day date NOT NULL DEFAULT ((now() AT TIME ZONE 'Asia/Bangkok')::date),
  PRIMARY KEY (investor_id, user_id, day)
);
REVOKE ALL ON public.investor_profile_views FROM anon, authenticated;
GRANT ALL ON public.investor_profile_views TO service_role;
ALTER TABLE public.investor_profile_views ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.investor_profile_views IS 'Server only: no client policies. Each person counts once per investor profile on the Browse card pill; Admin is never recorded.';