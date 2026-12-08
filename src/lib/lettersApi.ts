import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import {
  DEFAULT_KDF_PARAMS,
  base64ToBytes,
  decryptLetter,
  deriveKeyAndVerifier,
  encryptLetter,
  generateGuestRecoveryCode,
  generateLetterSlug,
  sha256Hex,
} from '@/lib/crypto';
import type {
  AbuseReport,
  AdminDashboardStats,
  DecryptedLetter,
  LetterEnvelope,
  LetterRecord,
  PaperStyle,
  Profile,
  ReceivedLetterSummary,
  ReplyLinkSummary,
  SecurityEvent,
  UnlockedLetterPayload,
} from '@/types';

function assertConfigured(): void {
  if (!isSupabaseConfigured) {
    throw new Error(
      'لم يتم ربط قاعدة بيانات Supabase بعد. أضف VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY في ملف .env لتفعيل الخدمة.'
    );
  }
}

export interface CreateLetterInput {
  title: string;
  senderName?: string;
  recipientName?: string;
  content: string;
  password: string;
  paperStyle: PaperStyle;
  maxViews: number | null;
  expiresAt: string | null;
  allowReply: boolean;
  allowCounterLetter: boolean;
  authorId: string | null;
  parentLetterId?: string | null;
}

export interface CreateLetterResult {
  id: string;
  slug: string;
  recoveryCode?: string;
}

/**
 * Encrypts the message locally (Argon2id + AES-256-GCM) and stores ONLY ciphertext + verifier in Supabase.
 */
export async function createSecretLetter(input: CreateLetterInput): Promise<CreateLetterResult> {
  assertConfigured();

  const slug = generateLetterSlug(10);
  const title = input.title.trim();
  const isGuest = !input.authorId;

  const encrypted = await encryptLetter(
    input.content,
    input.password,
    slug,
    title,
    DEFAULT_KDF_PARAMS
  );

  let recoveryCode: string | undefined;
  let recoveryHash: string | null = null;
  if (isGuest) {
    const rec = await generateGuestRecoveryCode();
    recoveryCode = rec.code;
    recoveryHash = rec.hash;
  }

  const { data, error } = await supabase
    .from('letters')
    .insert({
      slug,
      author_id: input.authorId,
      is_guest: isGuest,
      guest_recovery_hash: recoveryHash,
      title,
      sender_name: input.senderName?.trim() || null,
      recipient_name: input.recipientName?.trim() || null,
      paper_style: input.paperStyle,
      ciphertext: encrypted.ciphertext,
      iv: encrypted.iv,
      salt: encrypted.salt,
      kdf_params: encrypted.kdfParams,
      password_verifier: encrypted.passwordVerifier,
      max_views: input.maxViews,
      expires_at: input.expiresAt,
      allow_reply: input.allowReply,
      allow_counter_letter: input.allowCounterLetter,
      parent_letter_id: input.parentLetterId ?? null,
    })
    .select('id, slug')
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'تعذر حفظ الرسالة السرية. حاول مرة أخرى.');
  }

  // If this letter is a reply to another letter, create the link in replies table
  if (input.parentLetterId) {
    await supabase.from('replies').insert({
      original_letter_id: input.parentLetterId,
      reply_letter_id: data.id,
    });
  }

  return {
    id: data.id as string,
    slug: data.slug as string,
    recoveryCode,
  };
}

/**
 * Fetches ONLY public envelope metadata (never ciphertext).
 */
export async function fetchLetterEnvelope(slug: string): Promise<LetterEnvelope> {
  assertConfigured();
  const { data, error } = await supabase.rpc('get_letter_envelope', {
    p_slug: slug.trim(),
  });
  if (error) {
    throw new Error(error.message || 'تعذر الوصول إلى الرسالة.');
  }
  return (data as LetterEnvelope) || { found: false };
}

export type OpenLetterErrorCode =
  | 'NOT_FOUND'
  | 'EXPIRED'
  | 'REVOKED'
  | 'EXHAUSTED'
  | 'LOCKED_OUT'
  | 'INVALID_CREDENTIALS'
  | 'DECRYPTION_FAILED';

export interface OpenLetterResponse {
  ok: boolean;
  letter?: DecryptedLetter;
  error?: OpenLetterErrorCode;
  lockedUntil?: string | null;
  remainingAttempts?: number;
}

/**
 * 1. Derives passwordVerifier client-side using the letter's Argon2id salt & params.
 * 2. Calls atomic server RPC `open_letter_atomic` (verifies title + verifier, consumes 1 view ONLY on success).
 * 3. Decrypts ciphertext client-side with AES-256-GCM using the derived key that never left the device.
 */
export async function unlockAndDecryptLetter(
  envelope: LetterEnvelope,
  titleInput: string,
  passwordInput: string
): Promise<OpenLetterResponse> {
  assertConfigured();
  if (!envelope.found || !envelope.slug || !envelope.salt) {
    return { ok: false, error: 'NOT_FOUND' };
  }

  const saltBytes = base64ToBytes(envelope.salt);
  const kdfParams = envelope.kdf_params || DEFAULT_KDF_PARAMS;

  const { passwordVerifier } = await deriveKeyAndVerifier(passwordInput, saltBytes, kdfParams);

  const { data, error } = await supabase.rpc('open_letter_atomic', {
    p_slug: envelope.slug,
    p_title: titleInput.trim(),
    p_password_verifier: passwordVerifier,
    p_user_agent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
  });

  if (error) {
    throw new Error(error.message || 'حدث خطأ أثناء التحقق من الرسالة.');
  }

  const rpcRes = data as {
    ok: boolean;
    error?: OpenLetterErrorCode;
    locked_until?: string | null;
    remaining_attempts?: number;
    letter?: UnlockedLetterPayload;
  };

  if (!rpcRes?.ok || !rpcRes.letter) {
    return {
      ok: false,
      error: rpcRes?.error || 'INVALID_CREDENTIALS',
      lockedUntil: rpcRes?.locked_until,
      remainingAttempts: rpcRes?.remaining_attempts,
    };
  }

  try {
    const plaintext = await decryptLetter(
      rpcRes.letter.ciphertext,
      rpcRes.letter.iv,
      rpcRes.letter.salt,
      passwordInput,
      rpcRes.letter.slug,
      rpcRes.letter.title,
      rpcRes.letter.kdf_params || DEFAULT_KDF_PARAMS
    );

    const { ciphertext: _c, iv: _i, salt: _s, kdf_params: _k, ...rest } = rpcRes.letter;
    return {
      ok: true,
      letter: {
        ...rest,
        plaintext,
      },
    };
  } catch {
    return { ok: false, error: 'DECRYPTION_FAILED' };
  }
}

export async function fetchMyLetters(userId: string): Promise<LetterRecord[]> {
  assertConfigured();
  const { data, error } = await supabase
    .from('letters')
    .select(
      'id, slug, author_id, is_guest, title, sender_name, recipient_name, paper_style, max_views, current_views, expires_at, allow_reply, allow_counter_letter, status, parent_letter_id, created_at, updated_at'
    )
    .eq('author_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);
  return (data as LetterRecord[]) || [];
}

export async function fetchMyReceivedLetters(): Promise<ReceivedLetterSummary[]> {
  assertConfigured();
  const { data, error } = await supabase.rpc('get_my_received_letters');
  if (error) throw new Error(error.message);
  return (data as ReceivedLetterSummary[]) || [];
}

export async function fetchMyReplies(): Promise<ReplyLinkSummary[]> {
  assertConfigured();
  const { data, error } = await supabase.rpc('get_my_letter_replies');
  if (error) throw new Error(error.message);
  return (data as ReplyLinkSummary[]) || [];
}

export async function lookupGuestLetterByRecoveryCode(recoveryCode: string): Promise<{
  found: boolean;
  letter?: Pick<
    LetterRecord,
    'id' | 'slug' | 'title' | 'status' | 'current_views' | 'max_views' | 'expires_at' | 'created_at'
  >;
}> {
  assertConfigured();
  const hash = await sha256Hex(recoveryCode.trim().toUpperCase());
  const { data, error } = await supabase.rpc('get_guest_letter_by_recovery', {
    p_recovery_hash: hash,
  });
  if (error) throw new Error(error.message);
  return (data as { found: boolean; letter?: LetterRecord }) || { found: false };
}

export async function revokeLetter(letterId: string, guestRecoveryCode?: string): Promise<boolean> {
  assertConfigured();
  const hash = guestRecoveryCode ? await sha256Hex(guestRecoveryCode.trim().toUpperCase()) : null;
  const { data, error } = await supabase.rpc('revoke_letter_secure', {
    p_letter_id: letterId,
    p_guest_recovery_hash: hash,
  });
  if (error) throw new Error(error.message);
  return Boolean(data);
}

export async function deleteLetter(letterId: string, guestRecoveryCode?: string): Promise<boolean> {
  assertConfigured();
  const hash = guestRecoveryCode ? await sha256Hex(guestRecoveryCode.trim().toUpperCase()) : null;
  const { data, error } = await supabase.rpc('delete_letter_secure', {
    p_letter_id: letterId,
    p_guest_recovery_hash: hash,
  });
  if (error) throw new Error(error.message);
  return Boolean(data);
}

export async function submitAbuseReport(params: {
  letterId?: string | null;
  letterSlug: string;
  reporterId?: string | null;
  reason: string;
  details?: string;
}): Promise<void> {
  assertConfigured();
  const { error } = await supabase.from('abuse_reports').insert({
    letter_id: params.letterId ?? null,
    letter_slug: params.letterSlug,
    reporter_id: params.reporterId ?? null,
    reason: params.reason,
    details: params.details?.trim() || null,
  });
  if (error) throw new Error(error.message);
}

// ============================================================================
// ADMIN APIs (Zero-Knowledge: No access to letter contents!)
// ============================================================================

export async function fetchAdminStats(): Promise<AdminDashboardStats> {
  assertConfigured();
  const { data, error } = await supabase.rpc('get_admin_dashboard_stats');
  if (error) throw new Error(error.message);
  return data as AdminDashboardStats;
}

export async function fetchAdminUsers(): Promise<Profile[]> {
  assertConfigured();
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw new Error(error.message);
  return (data as Profile[]) || [];
}

export async function toggleUserSuspension(userId: string, isSuspended: boolean): Promise<void> {
  assertConfigured();
  const { error } = await supabase
    .from('profiles')
    .update({ is_suspended: isSuspended, updated_at: new Date().toISOString() })
    .eq('id', userId);
  if (error) throw new Error(error.message);
}

export async function fetchSecurityEvents(): Promise<SecurityEvent[]> {
  assertConfigured();
  const { data, error } = await supabase
    .from('security_events')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw new Error(error.message);
  return (data as SecurityEvent[]) || [];
}

export async function fetchAbuseReports(): Promise<AbuseReport[]> {
  assertConfigured();
  const { data, error } = await supabase
    .from('abuse_reports')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw new Error(error.message);
  return (data as AbuseReport[]) || [];
}

export async function updateAbuseReportStatus(
  reportId: string,
  status: AbuseReport['status'],
  reviewerId: string
): Promise<void> {
  assertConfigured();
  const { error } = await supabase
    .from('abuse_reports')
    .update({
      status,
      reviewed_by: reviewerId,
      reviewed_at: new Date().toISOString(),
    })
    .eq('id', reportId);
  if (error) throw new Error(error.message);
}
