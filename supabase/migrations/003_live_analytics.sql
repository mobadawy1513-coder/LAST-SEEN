-- ============================================================================
-- LAST SEEN — Migration 003: Real-Time Online Presence & Peak Usage Analytics
-- Zero-Knowledge: Tracks live counts, peaks, visits, and hourly activity ONLY.
-- ============================================================================

-- 1. Global site analytics singleton table
CREATE TABLE IF NOT EXISTS public.site_analytics (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  peak_online INTEGER NOT NULL DEFAULT 0,
  peak_online_at TIMESTAMPTZ,
  today_date DATE NOT NULL DEFAULT CURRENT_DATE,
  today_peak_online INTEGER NOT NULL DEFAULT 0,
  total_visits BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.site_analytics (id, peak_online, today_date, today_peak_online, total_visits)
VALUES (1, 0, CURRENT_DATE, 0, 0)
ON CONFLICT (id) DO NOTHING;

-- 2. Hourly usage stats table (for 24h chart & busiest hour)
CREATE TABLE IF NOT EXISTS public.usage_hourly_stats (
  hour_bucket TIMESTAMPTZ PRIMARY KEY,
  peak_online INTEGER NOT NULL DEFAULT 0,
  visits INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_usage_hourly_bucket ON public.usage_hourly_stats(hour_bucket DESC);

ALTER TABLE public.site_analytics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usage_hourly_stats ENABLE ROW LEVEL SECURITY;

-- Only admins can read analytics tables directly (updates happen via SECURITY DEFINER RPCs)
DROP POLICY IF EXISTS "site_analytics_admin_select" ON public.site_analytics;
CREATE POLICY "site_analytics_admin_select"
  ON public.site_analytics FOR SELECT
  USING (public.is_admin());

DROP POLICY IF EXISTS "usage_hourly_admin_select" ON public.usage_hourly_stats;
CREATE POLICY "usage_hourly_admin_select"
  ON public.usage_hourly_stats FOR SELECT
  USING (public.is_admin());

GRANT SELECT ON public.site_analytics TO authenticated;
GRANT SELECT ON public.usage_hourly_stats TO authenticated;

-- 3. Record a new visitor session (called once per browser/app session)
CREATE OR REPLACE FUNCTION public.record_site_visit()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_hour TIMESTAMPTZ := date_trunc('hour', NOW());
BEGIN
  UPDATE public.site_analytics
  SET
    total_visits = total_visits + 1,
    today_peak_online = CASE WHEN today_date = CURRENT_DATE THEN today_peak_online ELSE 0 END,
    today_date = CURRENT_DATE,
    updated_at = NOW()
  WHERE id = 1;

  INSERT INTO public.usage_hourly_stats (hour_bucket, peak_online, visits, updated_at)
  VALUES (v_hour, 1, 1, NOW())
  ON CONFLICT (hour_bucket) DO UPDATE
  SET
    visits = public.usage_hourly_stats.visits + 1,
    updated_at = NOW();
END;
$$;

-- 4. Record observed online presence count and update all-time / daily / hourly peaks atomically
CREATE OR REPLACE FUNCTION public.record_presence_peak(p_online_count INTEGER)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_safe_count INTEGER := GREATEST(0, LEAST(COALESCE(p_online_count, 0), 1000000));
  v_hour TIMESTAMPTZ := date_trunc('hour', NOW());
BEGIN
  IF v_safe_count <= 0 THEN
    RETURN;
  END IF;

  UPDATE public.site_analytics
  SET
    peak_online_at = CASE WHEN v_safe_count > peak_online THEN NOW() ELSE peak_online_at END,
    peak_online = GREATEST(peak_online, v_safe_count),
    today_peak_online = CASE
      WHEN today_date = CURRENT_DATE THEN GREATEST(today_peak_online, v_safe_count)
      ELSE v_safe_count
    END,
    today_date = CURRENT_DATE,
    updated_at = NOW()
  WHERE id = 1;

  INSERT INTO public.usage_hourly_stats (hour_bucket, peak_online, visits, updated_at)
  VALUES (v_hour, v_safe_count, 0, NOW())
  ON CONFLICT (hour_bucket) DO UPDATE
  SET
    peak_online = GREATEST(public.usage_hourly_stats.peak_online, v_safe_count),
    updated_at = NOW();
END;
$$;

-- 5. Owner/Admin Live Analytics Dashboard RPC (Zero-Knowledge: aggregate counts & top users metadata only)
CREATE OR REPLACE FUNCTION public.get_live_analytics_dashboard()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_site public.site_analytics%ROWTYPE;
  v_hourly JSONB;
  v_top_users JSONB;
  v_busiest_hour JSONB;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized: Admin access required';
  END IF;

  SELECT * INTO v_site FROM public.site_analytics WHERE id = 1;

  -- Last 24 hours buckets
  SELECT COALESCE(jsonb_agg(row_to_json(t) ORDER BY t.hour_bucket ASC), '[]'::jsonb)
  INTO v_hourly
  FROM (
    SELECT hour_bucket, peak_online, visits
    FROM public.usage_hourly_stats
    WHERE hour_bucket >= NOW() - INTERVAL '24 hours'
    ORDER BY hour_bucket DESC
    LIMIT 24
  ) t;

  -- All-time busiest hour
  SELECT row_to_json(t)::jsonb
  INTO v_busiest_hour
  FROM (
    SELECT hour_bucket, peak_online, visits
    FROM public.usage_hourly_stats
    ORDER BY peak_online DESC, visits DESC
    LIMIT 1
  ) t;

  -- Top active users by created letters count (metadata only, NO message contents!)
  SELECT COALESCE(jsonb_agg(row_to_json(t)), '[]'::jsonb)
  INTO v_top_users
  FROM (
    SELECT
      p.id,
      p.display_name,
      p.email,
      COUNT(l.id)::INTEGER AS letters_count,
      COALESCE(SUM(l.current_views), 0)::INTEGER AS total_views_received
    FROM public.profiles p
    LEFT JOIN public.letters l ON l.author_id = p.id
    GROUP BY p.id, p.display_name, p.email
    HAVING COUNT(l.id) > 0
    ORDER BY letters_count DESC, total_views_received DESC
    LIMIT 10
  ) t;

  RETURN jsonb_build_object(
    'peak_online', COALESCE(v_site.peak_online, 0),
    'peak_online_at', v_site.peak_online_at,
    'today_peak_online', CASE WHEN v_site.today_date = CURRENT_DATE THEN COALESCE(v_site.today_peak_online, 0) ELSE 0 END,
    'total_visits', COALESCE(v_site.total_visits, 0),
    'total_users', (SELECT COUNT(*) FROM public.profiles),
    'total_letters', (SELECT COUNT(*) FROM public.letters),
    'active_letters', (SELECT COUNT(*) FROM public.letters WHERE status = 'active'),
    'letters_24h', (SELECT COUNT(*) FROM public.letters WHERE created_at >= NOW() - INTERVAL '24 hours'),
    'opens_24h', (SELECT COUNT(*) FROM public.letter_access WHERE success = TRUE AND accessed_at >= NOW() - INTERVAL '24 hours'),
    'busiest_hour', v_busiest_hour,
    'hourly_24h', v_hourly,
    'top_users', v_top_users
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.record_site_visit() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_presence_peak(INTEGER) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_live_analytics_dashboard() TO authenticated;

-- Auto-promote owner email if already registered
UPDATE public.profiles
SET role = 'admin', updated_at = NOW()
WHERE lower(email) = 'mobadawy1513@gmail.com';
