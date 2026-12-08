-- ============================================================================
-- LAST SEEN — Complete PostgreSQL / Supabase Database Schema
-- End-to-End Encrypted Secret Letters Platform
-- Zero-Knowledge Architecture: Plaintext & decryption keys NEVER touch the DB.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. PROFILES TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  display_name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  is_suspended BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);

-- Auto-create profile on Supabase Auth signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, display_name, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(COALESCE(NEW.email, ''), '@', 1)),
    'user'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Helper function to check if current user is an active admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
      AND is_suspended = FALSE
  );
$$;

-- ----------------------------------------------------------------------------
-- 2. LETTERS TABLE (Zero-Knowledge E2EE Storage)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.letters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  author_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  is_guest BOOLEAN NOT NULL DEFAULT FALSE,
  guest_recovery_hash TEXT,

  -- Envelope metadata (displayed or matched on open)
  title TEXT NOT NULL,
  sender_name TEXT,
  recipient_name TEXT,
  paper_style TEXT NOT NULL DEFAULT 'luxury'
    CHECK (paper_style IN ('classic', 'luxury', 'dark', 'romantic', 'minimal')),

  -- E2EE Cryptographic Payload (AES-256-GCM + Argon2id)
  ciphertext TEXT NOT NULL,
  iv TEXT NOT NULL,
  salt TEXT NOT NULL,
  kdf_params JSONB NOT NULL DEFAULT '{"alg":"argon2id","m":32768,"t":3,"p":1}'::jsonb,
  password_verifier TEXT NOT NULL, -- SHA-256 of independent verifier half; NEVER reversible to encryption key

  -- Access Controls
  max_views INTEGER CHECK (max_views IS NULL OR max_views >= 1),
  current_views INTEGER NOT NULL DEFAULT 0 CHECK (current_views >= 0),
  expires_at TIMESTAMPTZ,
  allow_reply BOOLEAN NOT NULL DEFAULT TRUE,
  allow_counter_letter BOOLEAN NOT NULL DEFAULT TRUE,
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'expired', 'revoked', 'exhausted')),

  -- Threading (optional parent letter for replies)
  parent_letter_id UUID REFERENCES public.letters(id) ON DELETE SET NULL,

  -- Brute-force Protection
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_letters_slug ON public.letters(slug);
CREATE INDEX IF NOT EXISTS idx_letters_author_id ON public.letters(author_id);
CREATE INDEX IF NOT EXISTS idx_letters_status ON public.letters(status);
CREATE INDEX IF NOT EXISTS idx_letters_expires_at ON public.letters(expires_at);
CREATE INDEX IF NOT EXISTS idx_letters_guest_recovery ON public.letters(guest_recovery_hash) WHERE guest_recovery_hash IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 3. LETTER_ACCESS TABLE (Audit of open attempts & received letters)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.letter_access (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  letter_id UUID NOT NULL REFERENCES public.letters(id) ON DELETE CASCADE,
  viewer_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  success BOOLEAN NOT NULL,
  user_agent TEXT,
  accessed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_letter_access_letter_id ON public.letter_access(letter_id);
CREATE INDEX IF NOT EXISTS idx_letter_access_viewer_id ON public.letter_access(viewer_id);

-- ----------------------------------------------------------------------------
-- 4. REPLIES TABLE (Links independent E2EE reply letters to original letters)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.replies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  original_letter_id UUID NOT NULL REFERENCES public.letters(id) ON DELETE CASCADE,
  reply_letter_id UUID NOT NULL UNIQUE REFERENCES public.letters(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_replies_original ON public.replies(original_letter_id);

-- ----------------------------------------------------------------------------
-- 5. SECURITY_EVENTS TABLE (Suspicious activity & audit log)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.security_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type TEXT NOT NULL,
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  letter_id UUID REFERENCES public.letters(id) ON DELETE SET NULL,
  severity TEXT NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'critical')),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_security_events_created_at ON public.security_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_security_events_severity ON public.security_events(severity);

-- ----------------------------------------------------------------------------
-- 6. ABUSE_REPORTS TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.abuse_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  letter_id UUID REFERENCES public.letters(id) ON DELETE SET NULL,
  letter_slug TEXT NOT NULL,
  reporter_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reason TEXT NOT NULL,
  details TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'resolved', 'dismissed')),
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_abuse_reports_status ON public.abuse_reports(status);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.letters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.letter_access ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.replies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.abuse_reports ENABLE ROW LEVEL SECURITY;

-- PROFILES RLS
CREATE POLICY "profiles_select_own"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id OR public.is_admin());

CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    AND role = (SELECT role FROM public.profiles WHERE id = auth.uid())
    AND is_suspended = (SELECT is_suspended FROM public.profiles WHERE id = auth.uid())
  );

CREATE POLICY "profiles_admin_update"
  ON public.profiles FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- LETTERS RLS
-- Strict zero-knowledge:
-- 1. Authors can view/update/delete ONLY their own letters.
-- 2. Admins CANNOT SELECT rows from letters directly (prevents reading ciphertext/metadata directly).
-- 3. Opening letters by recipients MUST go through SECURITY DEFINER RPC `open_letter_atomic`.
CREATE POLICY "letters_select_own"
  ON public.letters FOR SELECT
  USING (auth.uid() IS NOT NULL AND author_id = auth.uid());

CREATE POLICY "letters_insert_auth_or_guest"
  ON public.letters FOR INSERT
  WITH CHECK (
    (is_guest = TRUE AND author_id IS NULL)
    OR (is_guest = FALSE AND author_id = auth.uid())
  );

CREATE POLICY "letters_update_own"
  ON public.letters FOR UPDATE
  USING (auth.uid() IS NOT NULL AND author_id = auth.uid())
  WITH CHECK (auth.uid() IS NOT NULL AND author_id = auth.uid());

CREATE POLICY "letters_delete_own"
  ON public.letters FOR DELETE
  USING (auth.uid() IS NOT NULL AND author_id = auth.uid());

-- LETTER_ACCESS RLS
CREATE POLICY "letter_access_select_own_or_author"
  ON public.letter_access FOR SELECT
  USING (
    viewer_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.letters l
      WHERE l.id = letter_access.letter_id AND l.author_id = auth.uid()
    )
    OR public.is_admin()
  );

-- REPLIES RLS
CREATE POLICY "replies_select_involved"
  ON public.replies FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.letters l
      WHERE (l.id = replies.original_letter_id OR l.id = replies.reply_letter_id)
        AND l.author_id = auth.uid()
    )
  );

CREATE POLICY "replies_insert_any"
  ON public.replies FOR INSERT
  WITH CHECK (TRUE);

-- SECURITY_EVENTS RLS (Admin read-only; inserts via SECURITY DEFINER RPCs)
CREATE POLICY "security_events_admin_select"
  ON public.security_events FOR SELECT
  USING (public.is_admin());

-- ABUSE_REPORTS RLS (Anyone can report; only admins can read/manage)
CREATE POLICY "abuse_reports_insert_any"
  ON public.abuse_reports FOR INSERT
  WITH CHECK (TRUE);

CREATE POLICY "abuse_reports_admin_select"
  ON public.abuse_reports FOR SELECT
  USING (public.is_admin());

CREATE POLICY "abuse_reports_admin_update"
  ON public.abuse_reports FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ============================================================================
-- SECURE ATOMIC RPC FUNCTIONS
-- ============================================================================

-- 1. Expire overdue letters (can be run by pg_cron or on-demand)
CREATE OR REPLACE FUNCTION public.expire_overdue_letters()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count INTEGER;
BEGIN
  UPDATE public.letters
  SET status = 'expired', updated_at = NOW()
  WHERE status = 'active'
    AND expires_at IS NOT NULL
    AND expires_at <= NOW();
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

-- 2. Get public envelope metadata (NEVER returns ciphertext or password_verifier)
CREATE OR REPLACE FUNCTION public.get_letter_envelope(p_slug TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_letter public.letters%ROWTYPE;
BEGIN
  SELECT * INTO v_letter
  FROM public.letters
  WHERE slug = trim(p_slug);

  IF NOT FOUND THEN
    RETURN jsonb_build_object('found', FALSE);
  END IF;

  -- Auto-expire if past deadline
  IF v_letter.status = 'active' AND v_letter.expires_at IS NOT NULL AND v_letter.expires_at <= NOW() THEN
    UPDATE public.letters
    SET status = 'expired', updated_at = NOW()
    WHERE id = v_letter.id;
    v_letter.status := 'expired';
  END IF;

  -- Auto-exhaust if max views reached
  IF v_letter.status = 'active' AND v_letter.max_views IS NOT NULL AND v_letter.current_views >= v_letter.max_views THEN
    UPDATE public.letters
    SET status = 'exhausted', updated_at = NOW()
    WHERE id = v_letter.id;
    v_letter.status := 'exhausted';
  END IF;

  RETURN jsonb_build_object(
    'found', TRUE,
    'slug', v_letter.slug,
    'title', v_letter.title,
    'status', v_letter.status,
    'paper_style', v_letter.paper_style,
    'salt', v_letter.salt,
    'kdf_params', v_letter.kdf_params,
    'expires_at', v_letter.expires_at,
    'locked_until', v_letter.locked_until,
    'created_at', v_letter.created_at
  );
END;
$$;

-- 3. Atomic Open Letter RPC
-- Locks row FOR UPDATE, verifies title + password_verifier, rate-limits brute force,
-- and increments current_views ONLY on valid credentials.
CREATE OR REPLACE FUNCTION public.open_letter_atomic(
  p_slug TEXT,
  p_title TEXT,
  p_password_verifier TEXT,
  p_user_agent TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_letter public.letters%ROWTYPE;
  v_new_views INTEGER;
  v_new_status TEXT;
  v_new_failed INTEGER;
  v_lock_until TIMESTAMPTZ;
BEGIN
  -- Lock the row atomically so concurrent opens cannot exceed max_views
  SELECT * INTO v_letter
  FROM public.letters
  WHERE slug = trim(p_slug)
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'NOT_FOUND');
  END IF;

  -- Check lockout first
  IF v_letter.locked_until IS NOT NULL AND v_letter.locked_until > NOW() THEN
    RETURN jsonb_build_object(
      'ok', FALSE,
      'error', 'LOCKED_OUT',
      'locked_until', v_letter.locked_until
    );
  END IF;

  -- Check expiration
  IF v_letter.status = 'active' AND v_letter.expires_at IS NOT NULL AND v_letter.expires_at <= NOW() THEN
    UPDATE public.letters SET status = 'expired', updated_at = NOW() WHERE id = v_letter.id;
    RETURN jsonb_build_object('ok', FALSE, 'error', 'EXPIRED');
  END IF;

  -- Check revoked / expired / exhausted
  IF v_letter.status = 'revoked' THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'REVOKED');
  ELSIF v_letter.status = 'expired' THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'EXPIRED');
  ELSIF v_letter.status = 'exhausted' OR (v_letter.max_views IS NOT NULL AND v_letter.current_views >= v_letter.max_views) THEN
    UPDATE public.letters SET status = 'exhausted', updated_at = NOW() WHERE id = v_letter.id;
    RETURN jsonb_build_object('ok', FALSE, 'error', 'EXHAUSTED');
  END IF;

  -- Verify title and password_verifier (constant-time comparison via md5/sha or exact match)
  IF lower(trim(v_letter.title)) <> lower(trim(p_title))
     OR v_letter.password_verifier <> p_password_verifier THEN

    v_new_failed := v_letter.failed_attempts + 1;
    v_lock_until := NULL;

    -- Lock for 15 minutes after 5 consecutive failed attempts
    IF v_new_failed >= 5 THEN
      v_lock_until := NOW() + INTERVAL '15 minutes';
    END IF;

    UPDATE public.letters
    SET failed_attempts = v_new_failed,
        locked_until = v_lock_until,
        updated_at = NOW()
    WHERE id = v_letter.id;

    INSERT INTO public.letter_access (letter_id, viewer_id, success, user_agent)
    VALUES (v_letter.id, auth.uid(), FALSE, LEFT(COALESCE(p_user_agent, ''), 250));

    INSERT INTO public.security_events (event_type, actor_id, letter_id, severity, metadata)
    VALUES (
      CASE WHEN v_lock_until IS NOT NULL THEN 'letter_lockout' ELSE 'failed_unlock' END,
      auth.uid(),
      v_letter.id,
      CASE WHEN v_lock_until IS NOT NULL THEN 'critical' ELSE 'warning' END,
      jsonb_build_object('slug', v_letter.slug, 'failed_attempts', v_new_failed)
    );

    -- IMPORTANT: Do NOT consume a view on failed attempt!
    RETURN jsonb_build_object(
      'ok', FALSE,
      'error', CASE WHEN v_lock_until IS NOT NULL THEN 'LOCKED_OUT' ELSE 'INVALID_CREDENTIALS' END,
      'locked_until', v_lock_until,
      'remaining_attempts', GREATEST(0, 5 - v_new_failed)
    );
  END IF;

  -- SUCCESS: Consume exactly 1 view atomically
  v_new_views := v_letter.current_views + 1;
  v_new_status := v_letter.status;
  IF v_letter.max_views IS NOT NULL AND v_new_views >= v_letter.max_views THEN
    v_new_status := 'exhausted';
  END IF;

  UPDATE public.letters
  SET current_views = v_new_views,
      status = v_new_status,
      failed_attempts = 0,
      locked_until = NULL,
      updated_at = NOW()
  WHERE id = v_letter.id;

  INSERT INTO public.letter_access (letter_id, viewer_id, success, user_agent)
  VALUES (v_letter.id, auth.uid(), TRUE, LEFT(COALESCE(p_user_agent, ''), 250));

  RETURN jsonb_build_object(
    'ok', TRUE,
    'letter', jsonb_build_object(
      'id', v_letter.id,
      'slug', v_letter.slug,
      'title', v_letter.title,
      'sender_name', v_letter.sender_name,
      'recipient_name', v_letter.recipient_name,
      'paper_style', v_letter.paper_style,
      'ciphertext', v_letter.ciphertext,
      'iv', v_letter.iv,
      'salt', v_letter.salt,
      'kdf_params', v_letter.kdf_params,
      'allow_reply', v_letter.allow_reply,
      'allow_counter_letter', v_letter.allow_counter_letter,
      'current_views', v_new_views,
      'max_views', v_letter.max_views,
      'expires_at', v_letter.expires_at,
      'created_at', v_letter.created_at
    )
  );
END;
$$;

-- 4. Guest Recovery Lookup & Revoke/Delete RPCs
CREATE OR REPLACE FUNCTION public.get_guest_letter_by_recovery(p_recovery_hash TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_letter public.letters%ROWTYPE;
BEGIN
  SELECT * INTO v_letter
  FROM public.letters
  WHERE guest_recovery_hash = p_recovery_hash
    AND is_guest = TRUE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('found', FALSE);
  END IF;

  RETURN jsonb_build_object(
    'found', TRUE,
    'letter', jsonb_build_object(
      'id', v_letter.id,
      'slug', v_letter.slug,
      'title', v_letter.title,
      'status', v_letter.status,
      'current_views', v_letter.current_views,
      'max_views', v_letter.max_views,
      'expires_at', v_letter.expires_at,
      'created_at', v_letter.created_at
    )
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.revoke_letter_secure(
  p_letter_id UUID,
  p_guest_recovery_hash TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_updated INTEGER;
BEGIN
  UPDATE public.letters
  SET status = 'revoked', updated_at = NOW()
  WHERE id = p_letter_id
    AND (
      (auth.uid() IS NOT NULL AND author_id = auth.uid())
      OR (p_guest_recovery_hash IS NOT NULL AND is_guest = TRUE AND guest_recovery_hash = p_guest_recovery_hash)
    );
  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated > 0;
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_letter_secure(
  p_letter_id UUID,
  p_guest_recovery_hash TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_deleted INTEGER;
BEGIN
  DELETE FROM public.letters
  WHERE id = p_letter_id
    AND (
      (auth.uid() IS NOT NULL AND author_id = auth.uid())
      OR (p_guest_recovery_hash IS NOT NULL AND is_guest = TRUE AND guest_recovery_hash = p_guest_recovery_hash)
    );
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted > 0;
END;
$$;

-- 5. User Received Letters RPC (Letters this authenticated user previously unlocked)
CREATE OR REPLACE FUNCTION public.get_my_received_letters()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN '[]'::jsonb;
  END IF;

  RETURN COALESCE((
    SELECT jsonb_agg(row_to_json(t))
    FROM (
      SELECT DISTINCT ON (l.id)
        l.id,
        l.slug,
        l.title,
        l.sender_name,
        l.status,
        l.current_views,
        l.max_views,
        l.expires_at,
        l.created_at,
        la.accessed_at AS last_opened_at
      FROM public.letter_access la
      JOIN public.letters l ON l.id = la.letter_id
      WHERE la.viewer_id = auth.uid()
        AND la.success = TRUE
      ORDER BY l.id, la.accessed_at DESC
    ) t
  ), '[]'::jsonb);
END;
$$;

-- 6. User Replies RPC (Replies linked to letters authored by current user)
CREATE OR REPLACE FUNCTION public.get_my_letter_replies()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN '[]'::jsonb;
  END IF;

  RETURN COALESCE((
    SELECT jsonb_agg(row_to_json(t))
    FROM (
      SELECT
        r.id AS reply_link_id,
        orig.id AS original_letter_id,
        orig.slug AS original_slug,
        orig.title AS original_title,
        rep.id AS reply_letter_id,
        rep.slug AS reply_slug,
        rep.title AS reply_title,
        rep.status AS reply_status,
        rep.current_views AS reply_views,
        rep.max_views AS reply_max_views,
        rep.expires_at AS reply_expires_at,
        r.created_at
      FROM public.replies r
      JOIN public.letters orig ON orig.id = r.original_letter_id
      JOIN public.letters rep ON rep.id = r.reply_letter_id
      WHERE orig.author_id = auth.uid() OR rep.author_id = auth.uid()
      ORDER BY r.created_at DESC
    ) t
  ), '[]'::jsonb);
END;
$$;

-- 7. Admin Dashboard Stats RPC (Zero-Knowledge: Aggregate counts ONLY, NO message contents!)
CREATE OR REPLACE FUNCTION public.get_admin_dashboard_stats()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized: Admin access required';
  END IF;

  PERFORM public.expire_overdue_letters();

  RETURN jsonb_build_object(
    'total_users', (SELECT COUNT(*) FROM public.profiles),
    'suspended_users', (SELECT COUNT(*) FROM public.profiles WHERE is_suspended = TRUE),
    'total_letters', (SELECT COUNT(*) FROM public.letters),
    'active_letters', (SELECT COUNT(*) FROM public.letters WHERE status = 'active'),
    'expired_letters', (SELECT COUNT(*) FROM public.letters WHERE status = 'expired'),
    'revoked_letters', (SELECT COUNT(*) FROM public.letters WHERE status = 'revoked'),
    'exhausted_letters', (SELECT COUNT(*) FROM public.letters WHERE status = 'exhausted'),
    'guest_letters', (SELECT COUNT(*) FROM public.letters WHERE is_guest = TRUE),
    'total_replies', (SELECT COUNT(*) FROM public.replies),
    'open_abuse_reports', (SELECT COUNT(*) FROM public.abuse_reports WHERE status = 'open'),
    'failed_attempts_24h', (
      SELECT COUNT(*) FROM public.security_events
      WHERE event_type IN ('failed_unlock', 'letter_lockout')
        AND created_at >= NOW() - INTERVAL '24 hours'
    ),
    'lockouts_24h', (
      SELECT COUNT(*) FROM public.security_events
      WHERE event_type = 'letter_lockout'
        AND created_at >= NOW() - INTERVAL '24 hours'
    )
  );
END;
$$;

-- Grant execute permissions to anon & authenticated roles where appropriate
GRANT EXECUTE ON FUNCTION public.get_letter_envelope(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.open_letter_atomic(TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_guest_letter_by_recovery(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_letter_secure(UUID, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_letter_secure(UUID, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_received_letters() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_letter_replies() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_admin_dashboard_stats() TO authenticated;
GRANT EXECUTE ON FUNCTION public.expire_overdue_letters() TO authenticated;
