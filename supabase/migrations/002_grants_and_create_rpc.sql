-- ============================================================================
-- LAST SEEN — Migration 002: Role Grants & Zero-Knowledge create_letter_secure RPC
-- Ensures anon & authenticated roles have proper table grants while keeping
-- letters strictly protected by RLS (anon NEVER gets SELECT on letters!).
-- ============================================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- Table grants (all row access remains strictly enforced by RLS policies)
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.letters TO authenticated;
GRANT SELECT ON public.letter_access TO authenticated;
GRANT SELECT, INSERT ON public.replies TO authenticated;
GRANT SELECT ON public.security_events TO authenticated;
GRANT INSERT ON public.abuse_reports TO anon, authenticated;
GRANT SELECT, UPDATE ON public.abuse_reports TO authenticated;

-- Secure RPC for creating both guest and authenticated E2EE letters
-- Returns ONLY { id, slug } without ever exposing SELECT on letters to anon.
CREATE OR REPLACE FUNCTION public.create_letter_secure(
  p_slug TEXT,
  p_is_guest BOOLEAN,
  p_guest_recovery_hash TEXT,
  p_title TEXT,
  p_sender_name TEXT,
  p_recipient_name TEXT,
  p_paper_style TEXT,
  p_ciphertext TEXT,
  p_iv TEXT,
  p_salt TEXT,
  p_kdf_params JSONB,
  p_password_verifier TEXT,
  p_max_views INTEGER,
  p_expires_at TIMESTAMPTZ,
  p_allow_reply BOOLEAN,
  p_allow_counter_letter BOOLEAN,
  p_parent_letter_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_author_id UUID;
  v_is_guest BOOLEAN;
  v_letter_id UUID;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT p_is_guest THEN
    v_author_id := auth.uid();
    v_is_guest := FALSE;
  ELSE
    v_author_id := NULL;
    v_is_guest := TRUE;
  END IF;

  INSERT INTO public.letters (
    slug,
    author_id,
    is_guest,
    guest_recovery_hash,
    title,
    sender_name,
    recipient_name,
    paper_style,
    ciphertext,
    iv,
    salt,
    kdf_params,
    password_verifier,
    max_views,
    expires_at,
    allow_reply,
    allow_counter_letter,
    parent_letter_id
  ) VALUES (
    trim(p_slug),
    v_author_id,
    v_is_guest,
    CASE WHEN v_is_guest THEN p_guest_recovery_hash ELSE NULL END,
    trim(p_title),
    NULLIF(trim(COALESCE(p_sender_name, '')), ''),
    NULLIF(trim(COALESCE(p_recipient_name, '')), ''),
    COALESCE(p_paper_style, 'luxury'),
    p_ciphertext,
    p_iv,
    p_salt,
    COALESCE(p_kdf_params, '{"alg":"argon2id","m":32768,"t":3,"p":1}'::jsonb),
    p_password_verifier,
    p_max_views,
    p_expires_at,
    COALESCE(p_allow_reply, TRUE),
    COALESCE(p_allow_counter_letter, TRUE),
    p_parent_letter_id
  )
  RETURNING id INTO v_letter_id;

  IF p_parent_letter_id IS NOT NULL THEN
    INSERT INTO public.replies (original_letter_id, reply_letter_id)
    VALUES (p_parent_letter_id, v_letter_id);
  END IF;

  RETURN jsonb_build_object(
    'id', v_letter_id,
    'slug', trim(p_slug)
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.create_letter_secure(
  TEXT, BOOLEAN, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB, TEXT, INTEGER, TIMESTAMPTZ, BOOLEAN, BOOLEAN, UUID
) TO anon, authenticated;
