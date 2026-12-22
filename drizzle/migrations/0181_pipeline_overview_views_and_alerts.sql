-- Pipeline › Overview: what each view opened, who (by kind only), from where and for how long.
ALTER TABLE public.listing_views
  ADD COLUMN surface text NOT NULL DEFAULT 'teaser' CHECK (surface IN ('teaser','listing','financial')),
  ADD COLUMN viewer_type text,
  ADD COLUMN country text,
  ADD COLUMN seconds integer NOT NULL DEFAULT 0 CHECK (seconds >= 0),
  ADD COLUMN created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.listing_views DROP CONSTRAINT listing_views_pkey;
ALTER TABLE public.listing_views ADD PRIMARY KEY (hidden_profile_id, user_id, day, surface);

ALTER TABLE public.investor_profile_views
  ADD COLUMN surface text NOT NULL DEFAULT 'profile' CHECK (surface IN ('profile','verification')),
  ADD COLUMN viewer_sector text,
  ADD COLUMN country text,
  ADD COLUMN seconds integer NOT NULL DEFAULT 0 CHECK (seconds >= 0),
  ADD COLUMN created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.investor_profile_views DROP CONSTRAINT investor_profile_views_pkey;
ALTER TABLE public.investor_profile_views ADD PRIMARY KEY (investor_id, user_id, day, surface);

COMMENT ON COLUMN public.listing_views.viewer_type IS 'The viewer''s investor type when they opened it; never shown with who they are.';
COMMENT ON COLUMN public.investor_profile_views.viewer_sector IS 'The viewer''s company sector when they opened it; never shown with who they are.';

-- Each person's own "Remove from Alert" choices on Pipeline › Overview.
CREATE TABLE public.pipeline_alert_dismissals (
  user_id uuid NOT NULL,
  side text NOT NULL CHECK (side IN ('seller','buyer')),
  item_key text NOT NULL CHECK (char_length(item_key) BETWEEN 5 AND 80),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, side, item_key)
);
GRANT SELECT, INSERT, DELETE ON public.pipeline_alert_dismissals TO authenticated;
GRANT ALL ON public.pipeline_alert_dismissals TO service_role;
ALTER TABLE public.pipeline_alert_dismissals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own alert removals: read" ON public.pipeline_alert_dismissals FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "Own alert removals: add" ON public.pipeline_alert_dismissals FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "Own alert removals: delete" ON public.pipeline_alert_dismissals FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));
COMMENT ON TABLE public.pipeline_alert_dismissals IS 'Pipeline › Overview: items a person removed from Alert (they stay under their own chip). Own rows only.';