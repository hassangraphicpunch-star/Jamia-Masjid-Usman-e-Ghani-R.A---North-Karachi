-- ============================================================================
-- Jamia Masjid Usman-e-Ghani R.A.
-- PostgreSQL / Supabase Migration: Analytics, PWA Push & Emergency Alerts
-- ============================================================================

-- 1. Visitor Sessions Table (Privacy-preserving: never stores raw IPs)
CREATE TABLE IF NOT EXISTS public.visitor_sessions (
  session_id TEXT PRIMARY KEY,
  visitor_id TEXT NOT NULL,
  first_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_activity_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_path TEXT NOT NULL DEFAULT '/',
  last_page_title TEXT NOT NULL DEFAULT 'Home',
  pageview_count INTEGER NOT NULL DEFAULT 1,
  is_returning BOOLEAN NOT NULL DEFAULT FALSE,
  is_admin_excluded BOOLEAN NOT NULL DEFAULT FALSE,
  device_type TEXT NOT NULL DEFAULT 'desktop',
  os TEXT NOT NULL DEFAULT 'Unknown',
  browser TEXT NOT NULL DEFAULT 'Unknown',
  country TEXT NOT NULL DEFAULT 'Unknown',
  city TEXT NOT NULL DEFAULT 'Unknown'
);

CREATE INDEX IF NOT EXISTS idx_visitor_sessions_last_activity
  ON public.visitor_sessions (last_activity_at DESC);
CREATE INDEX IF NOT EXISTS idx_visitor_sessions_visitor_id
  ON public.visitor_sessions (visitor_id);

-- 2. Visitor Events Table (Page views & PWA install funnel events)
CREATE TABLE IF NOT EXISTS public.visitor_events (
  id BIGSERIAL PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES public.visitor_sessions(session_id) ON DELETE CASCADE,
  visitor_id TEXT NOT NULL,
  event_type TEXT NOT NULL DEFAULT 'pageview', -- 'pageview' | 'pwa_prompt_shown' | 'pwa_installed' | 'pwa_dismissed'
  path TEXT NOT NULL DEFAULT '/',
  page_title TEXT NOT NULL DEFAULT 'Home',
  referrer TEXT,
  device_type TEXT NOT NULL DEFAULT 'desktop',
  os TEXT NOT NULL DEFAULT 'Unknown',
  browser TEXT NOT NULL DEFAULT 'Unknown',
  country TEXT NOT NULL DEFAULT 'Unknown',
  city TEXT NOT NULL DEFAULT 'Unknown',
  is_admin_excluded BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_visitor_events_created_at
  ON public.visitor_events (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_visitor_events_type_path
  ON public.visitor_events (event_type, path);
CREATE INDEX IF NOT EXISTS idx_visitor_events_session
  ON public.visitor_events (session_id, created_at DESC);

-- 3. Web Push Subscriptions Table
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id BIGSERIAL PRIMARY KEY,
  endpoint TEXT UNIQUE NOT NULL,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  user_agent TEXT,
  device_type TEXT DEFAULT 'unknown',
  browser TEXT DEFAULT 'unknown',
  language TEXT DEFAULT 'ur',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_used_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_active
  ON public.push_subscriptions (active) WHERE active = TRUE;

-- 4. Emergency Announcements Table
CREATE TABLE IF NOT EXISTS public.emergency_announcements (
  id BIGSERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Important Masjid Notice',
  priority TEXT NOT NULL DEFAULT 'High' CHECK (priority IN ('Critical', 'High', 'Normal')),
  language TEXT NOT NULL DEFAULT 'both' CHECK (language IN ('ur', 'en', 'both')),
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'scheduled', 'published', 'expired', 'deactivated')),
  send_push BOOLEAN NOT NULL DEFAULT TRUE,
  banner_only BOOLEAN NOT NULL DEFAULT FALSE,
  starts_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ,
  push_dispatched_at TIMESTAMPTZ,
  push_sent_count INTEGER NOT NULL DEFAULT 0,
  push_failed_count INTEGER NOT NULL DEFAULT 0,
  created_by TEXT NOT NULL DEFAULT 'Masjid Administration',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_emergency_status_dates
  ON public.emergency_announcements (status, starts_at, expires_at);

-- 5. Notification Delivery Logs Table
CREATE TABLE IF NOT EXISTS public.notification_logs (
  id BIGSERIAL PRIMARY KEY,
  announcement_id BIGINT NOT NULL REFERENCES public.emergency_announcements(id) ON DELETE CASCADE,
  trigger_type TEXT NOT NULL DEFAULT 'publish', -- 'publish' | 'scheduled' | 'resend'
  total_subscribers INTEGER NOT NULL DEFAULT 0,
  delivered_count INTEGER NOT NULL DEFAULT 0,
  failed_count INTEGER NOT NULL DEFAULT 0,
  expired_removed_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'completed', -- 'completed' | 'skipped_unconfigured' | 'partial_failure'
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notification_logs_announcement
  ON public.notification_logs (announcement_id, created_at DESC);

-- 6. Analytics & Privacy Settings Singleton Table
CREATE TABLE IF NOT EXISTS public.analytics_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  tracking_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  consent_banner_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  exclude_admin_traffic BOOLEAN NOT NULL DEFAULT TRUE,
  retention_days INTEGER NOT NULL DEFAULT 180,
  offline_cache_prayer_times BOOLEAN NOT NULL DEFAULT TRUE,
  offline_cache_announcements BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.analytics_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- 7. Row Level Security (RLS) Policies
ALTER TABLE public.visitor_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visitor_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.emergency_announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analytics_settings ENABLE ROW LEVEL SECURITY;

-- Public read access ONLY for active emergency announcements
DROP POLICY IF EXISTS "Public read active emergency announcements" ON public.emergency_announcements;
CREATE POLICY "Public read active emergency announcements"
  ON public.emergency_announcements
  FOR SELECT
  USING (
    status = 'published'
    AND starts_at <= NOW()
    AND (expires_at IS NULL OR expires_at > NOW())
  );

-- Service role (server backend) bypasses RLS automatically in Supabase.
-- Restrict anonymous direct client writes on sensitive tables; route all writes through authenticated server APIs.

-- 8. Data Retention Helper Function
CREATE OR REPLACE FUNCTION public.prune_old_visitor_analytics()
RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  v_days INTEGER;
BEGIN
  SELECT retention_days INTO v_days FROM public.analytics_settings WHERE id = 1;
  IF v_days IS NULL THEN v_days := 180; END IF;
  DELETE FROM public.visitor_events WHERE created_at < NOW() - (v_days || ' days')::INTERVAL;
  DELETE FROM public.visitor_sessions WHERE last_activity_at < NOW() - (v_days || ' days')::INTERVAL;
END;
$$;
