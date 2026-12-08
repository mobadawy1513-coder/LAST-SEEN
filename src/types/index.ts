export type PaperStyle = 'classic' | 'luxury' | 'dark' | 'romantic' | 'minimal';

export type LetterStatus = 'active' | 'expired' | 'revoked' | 'exhausted';

export type UserRole = 'user' | 'admin';

export interface KdfParams {
  alg: 'argon2id';
  m: number; // memory in KiB
  t: number; // iterations
  p: number; // parallelism
}

export interface Profile {
  id: string;
  email: string;
  display_name: string;
  role: UserRole;
  is_suspended: boolean;
  created_at: string;
  updated_at: string;
}

export interface LetterRecord {
  id: string;
  slug: string;
  author_id: string | null;
  is_guest: boolean;
  title: string;
  sender_name: string | null;
  recipient_name: string | null;
  paper_style: PaperStyle;
  max_views: number | null;
  current_views: number;
  expires_at: string | null;
  allow_reply: boolean;
  allow_counter_letter: boolean;
  status: LetterStatus;
  parent_letter_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface LetterEnvelope {
  found: boolean;
  slug?: string;
  title?: string;
  status?: LetterStatus;
  paper_style?: PaperStyle;
  salt?: string;
  kdf_params?: KdfParams;
  expires_at?: string | null;
  locked_until?: string | null;
  created_at?: string;
}

export interface UnlockedLetterPayload {
  id: string;
  slug: string;
  title: string;
  sender_name: string | null;
  recipient_name: string | null;
  paper_style: PaperStyle;
  ciphertext: string;
  iv: string;
  salt: string;
  kdf_params: KdfParams;
  allow_reply: boolean;
  allow_counter_letter: boolean;
  current_views: number;
  max_views: number | null;
  expires_at: string | null;
  created_at: string;
}

export interface DecryptedLetter extends Omit<UnlockedLetterPayload, 'ciphertext' | 'iv' | 'salt' | 'kdf_params'> {
  plaintext: string;
}

export interface ReceivedLetterSummary {
  id: string;
  slug: string;
  title: string;
  sender_name: string | null;
  status: LetterStatus;
  current_views: number;
  max_views: number | null;
  expires_at: string | null;
  created_at: string;
  last_opened_at: string;
}

export interface ReplyLinkSummary {
  reply_link_id: string;
  original_letter_id: string;
  original_slug: string;
  original_title: string;
  reply_letter_id: string;
  reply_slug: string;
  reply_title: string;
  reply_status: LetterStatus;
  reply_views: number;
  reply_max_views: number | null;
  reply_expires_at: string | null;
  created_at: string;
}

export interface AdminDashboardStats {
  total_users: number;
  suspended_users: number;
  total_letters: number;
  active_letters: number;
  expired_letters: number;
  revoked_letters: number;
  exhausted_letters: number;
  guest_letters: number;
  total_replies: number;
  open_abuse_reports: number;
  failed_attempts_24h: number;
  lockouts_24h: number;
}

export interface SecurityEvent {
  id: string;
  event_type: string;
  actor_id: string | null;
  letter_id: string | null;
  severity: 'info' | 'warning' | 'critical';
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface AbuseReport {
  id: string;
  letter_id: string | null;
  letter_slug: string;
  reporter_id: string | null;
  reason: string;
  details: string | null;
  status: 'open' | 'reviewed' | 'resolved' | 'dismissed';
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface ShareDraftState {
  slug: string;
  title: string;
  password: string;
  recoveryCode?: string;
  paperStyle: PaperStyle;
  maxViews: number | null;
  expiresAt: string | null;
  isReply?: boolean;
}
