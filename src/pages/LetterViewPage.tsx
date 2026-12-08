import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  Clock,
  Eye,
  Flag,
  KeyRound,
  Lock,
  MailOpen,
  MessageSquareReply,
  PenLine,
  ShieldX,
  FileText,
} from 'lucide-react';
import { BrandLogo } from '@/components/BrandLogo';
import { AnimatedEnvelope } from '@/components/AnimatedEnvelope';
import { LetterPaper } from '@/components/LetterPaper';
import {
  fetchLetterEnvelope,
  submitAbuseReport,
  unlockAndDecryptLetter,
} from '@/lib/lettersApi';
import { formatArabicDate } from '@/lib/constants';
import { useAuth } from '@/contexts/AuthContext';
import type { DecryptedLetter, LetterEnvelope } from '@/types';

export function LetterViewPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [envelope, setEnvelope] = useState<LetterEnvelope | null>(null);
  const [fetchError, setFetchError] = useState('');

  const [titleInput, setTitleInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState('');
  const [isOpeningAnim, setIsOpeningAnim] = useState(false);
  const [decrypted, setDecrypted] = useState<DecryptedLetter | null>(null);

  // Abuse report modal
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState('محتوى مسيء أو تهديد');
  const [reportDetails, setReportDetails] = useState('');
  const [reportSent, setReportSent] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setFetchError('');
    setDecrypted(null);
    setIsOpeningAnim(false);

    fetchLetterEnvelope(slug)
      .then((env) => {
        if (!active) return;
        setEnvelope(env);
      })
      .catch((err) => {
        if (!active) return;
        setFetchError(err instanceof Error ? err.message : 'تعذر تحميل الرسالة.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!envelope) return;
    setUnlockError('');
    setUnlocking(true);

    try {
      const res = await unlockAndDecryptLetter(envelope, titleInput, passwordInput);
      if (!res.ok || !res.letter) {
        switch (res.error) {
          case 'INVALID_CREDENTIALS':
            setUnlockError(
              res.remainingAttempts !== undefined
                ? `اسم الرسالة أو كلمة المرور غير صحيحة. (المحاولات المتبقية: ${res.remainingAttempts})`
                : 'اسم الرسالة أو كلمة المرور غير صحيحة.'
            );
            break;
          case 'LOCKED_OUT':
            setUnlockError(
              `تم قفل الرسالة مؤقتاً بسبب محاولات خاطئة متكررة حتى ${formatArabicDate(res.lockedUntil)}.`
            );
            break;
          case 'EXPIRED':
            setEnvelope({ ...envelope, status: 'expired' });
            break;
          case 'REVOKED':
            setEnvelope({ ...envelope, status: 'revoked' });
            break;
          case 'EXHAUSTED':
            setEnvelope({ ...envelope, status: 'exhausted' });
            break;
          case 'DECRYPTION_FAILED':
            setUnlockError('تعذر فك تشفير الرسالة. تحقق من كلمة المرور واسم الرسالة.');
            break;
          default:
            setUnlockError('تعذر فتح الرسالة.');
        }
        return;
      }

      // Play envelope flap opening animation before revealing the paper
      setIsOpeningAnim(true);
      setTimeout(() => {
        setDecrypted(res.letter!);
      }, 750);
    } catch (err) {
      setUnlockError(err instanceof Error ? err.message : 'حدث خطأ غير متوقع.');
    } finally {
      setUnlocking(false);
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await submitAbuseReport({
        letterId: decrypted?.id ?? null,
        letterSlug: slug,
        reporterId: user?.id ?? null,
        reason: reportReason,
        details: reportDetails,
      });
      setReportSent(true);
    } catch {
      // ignore silently in modal
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center space-y-4">
        <div className="mx-auto h-12 w-12 animate-spin rounded-full border-2 border-purple-500 border-t-transparent" />
        <p className="text-sm text-slate-400">جاري تجهيز الظرف السري...</p>
      </div>
    );
  }

  if (fetchError) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <div className="glass-card rounded-3xl p-8 text-center space-y-4">
          <AlertCircle className="mx-auto h-12 w-12 text-rose-400" />
          <h1 className="text-xl font-bold text-white">تعذر تحميل الرسالة</h1>
          <p className="text-sm text-slate-400">{fetchError}</p>
          <Link to="/" className="btn-secondary">
            العودة للرئيسية
          </Link>
        </div>
      </div>
    );
  }

  // Not found or unavailable states (Expired / Revoked / Exhausted)
  if (!envelope?.found || envelope.status !== 'active') {
    const statusMap = {
      not_found: {
        icon: ShieldX,
        title: 'الرسالة غير موجودة',
        desc: 'قد يكون الرابط غير صحيح أو تم حذف الرسالة نهائياً من قِبل المرسل.',
      },
      expired: {
        icon: Clock,
        title: 'انتهت صلاحية هذه الرسالة',
        desc: 'لقد تجاوزت الرسالة المدة الزمنية المحددة لها ولم تعد متاحة للقراءة.',
      },
      revoked: {
        icon: ShieldX,
        title: 'تم إلغاء هذه الرسالة',
        desc: 'قام المرسل بإلغاء هذه الرسالة وإغلاق إمكانية فتحها.',
      },
      exhausted: {
        icon: Eye,
        title: 'تم استنفاد عدد المشاهدات المسموح بها',
        desc: 'لقد وصلت هذه الرسالة إلى الحد الأقصى من المشاهدات وأُغلقت تلقائياً.',
      },
    };

    const key = !envelope?.found
      ? 'not_found'
      : (envelope.status as 'expired' | 'revoked' | 'exhausted');
    const info = statusMap[key] || statusMap.not_found;
    const StatusIcon = info.icon;

    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <div className="glass-card rounded-3xl p-8 sm:p-10 text-center space-y-5">
          <div className="flex justify-center">
            <BrandLogo size="sm" />
          </div>
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-500/15 border border-rose-400/30">
            <StatusIcon className="h-8 w-8 text-rose-300" />
          </div>
          <h1 className="text-2xl font-extrabold text-white">{info.title}</h1>
          <p className="text-sm leading-relaxed text-slate-400">{info.desc}</p>
          <div className="pt-2 flex flex-wrap justify-center gap-3">
            <Link to="/compose" className="btn-primary text-sm">
              إنشاء رسالة سرية جديدة
            </Link>
            <Link to="/" className="btn-secondary text-sm">
              الصفحة الرئيسية
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Decrypted Paper View
  if (decrypted) {
    const remainingViews =
      decrypted.max_views !== null
        ? Math.max(0, decrypted.max_views - decrypted.current_views)
        : null;

    return (
      <div className="mx-auto max-w-3xl px-4 sm:px-6 py-10 space-y-6">
        {/* Status strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-purple-500/20 bg-white/[0.03] px-4 py-3 text-xs text-slate-300">
          <span className="inline-flex items-center gap-1.5 text-emerald-300 font-semibold">
            <MailOpen className="h-4 w-4" />
            <span>تم فك التشفير بنجاح داخل جهازك</span>
          </span>
          <div className="flex items-center gap-4">
            <span>
              المشاهدات المتبقية:{' '}
              <strong className="text-purple-200">
                {remainingViews === null ? 'غير محدود' : remainingViews}
              </strong>
            </span>
            <button
              type="button"
              onClick={() => setShowReportModal(true)}
              className="inline-flex items-center gap-1 text-slate-400 hover:text-rose-300"
            >
              <Flag className="h-3.5 w-3.5" />
              <span>إبلاغ</span>
            </button>
          </div>
        </div>

        {/* The Digital Paper */}
        <LetterPaper
          title={decrypted.title}
          content={decrypted.plaintext}
          senderName={decrypted.sender_name}
          recipientName={decrypted.recipient_name}
          paperStyle={decrypted.paper_style}
          createdAt={decrypted.created_at}
          animated
        />

        {/* Reply / Counter-letter actions */}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          {decrypted.allow_reply && (
            <button
              type="button"
              onClick={() =>
                navigate('/compose', {
                  state: {
                    mode: 'reply',
                    parentLetterId: decrypted.id,
                    parentTitle: decrypted.title,
                  },
                })
              }
              className="btn-primary"
            >
              <MessageSquareReply className="h-5 w-5" />
              <span>إرسال رد سري</span>
            </button>
          )}

          {decrypted.allow_counter_letter && (
            <button
              type="button"
              onClick={() => navigate('/compose', { state: { mode: 'counter' } })}
              className="btn-secondary"
            >
              <PenLine className="h-4 w-4 text-purple-300" />
              <span>إنشاء رسالة مقابلة</span>
            </button>
          )}
        </div>

        {/* Abuse Report Modal */}
        {showReportModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
            <div className="glass-card w-full max-w-md rounded-2xl p-6 space-y-4">
              <h3 className="text-lg font-bold text-white">الإبلاغ عن إساءة استخدام</h3>
              {reportSent ? (
                <div className="space-y-4 text-center py-4">
                  <p className="text-sm text-emerald-300">
                    تم استلام بلاغك بنجاح وسيقوم فريق الإدارة بمراجعته.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setShowReportModal(false);
                      setReportSent(false);
                    }}
                    className="btn-secondary text-sm"
                  >
                    إغلاق
                  </button>
                </div>
              ) : (
                <form onSubmit={handleReportSubmit} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-300">سبب البلاغ</label>
                    <select
                      value={reportReason}
                      onChange={(e) => setReportReason(e.target.value)}
                      className="glass-input"
                    >
                      <option value="محتوى مسيء أو تهديد">محتوى مسيء أو تهديد</option>
                      <option value="انتحال شخصية أو احتيال">انتحال شخصية أو احتيال</option>
                      <option value="محتوى غير قانوني">محتوى غير قانوني</option>
                      <option value="أخرى">أخرى</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-300">تفاصيل إضافية</label>
                    <textarea
                      rows={3}
                      value={reportDetails}
                      onChange={(e) => setReportDetails(e.target.value)}
                      placeholder="اختياري..."
                      className="glass-input"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowReportModal(false)}
                      className="btn-secondary text-xs"
                    >
                      إلغاء
                    </button>
                    <button type="submit" className="btn-danger text-xs">
                      إرسال البلاغ
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Locked Envelope Gate
  return (
    <div className="mx-auto max-w-lg px-4 py-10">
      <div className="glass-card rounded-3xl p-6 sm:p-9 space-y-6">
        <div className="flex justify-center">
          <BrandLogo size="md" />
        </div>

        <AnimatedEnvelope title={envelope.title} isOpening={isOpeningAnim} />

        <div className="text-center space-y-1.5">
          <span className="text-xs font-semibold text-purple-300">ظرف سري مشفر</span>
          <h1 className="text-xl sm:text-2xl font-extrabold text-white">
            {envelope.title}
          </h1>
          <p className="text-xs text-slate-400">
            أدخل اسم الرسالة وكلمة المرور لفتح الظرف وفك التشفير على جهازك
          </p>
        </div>

        {unlockError && (
          <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3.5 text-sm text-rose-200 flex items-start gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{unlockError}</span>
          </div>
        )}

        <form onSubmit={handleUnlock} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300">اسم الرسالة</label>
            <div className="relative">
              <FileText className="absolute right-3.5 top-3.5 h-4 w-4 text-slate-500" />
              <input
                type="text"
                required
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                placeholder="أدخل اسم الرسالة كما وصلَك"
                className="glass-input pr-10"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300">كلمة المرور</label>
            <div className="relative">
              <KeyRound className="absolute right-3.5 top-3.5 h-4 w-4 text-slate-500" />
              <input
                type="password"
                required
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="أدخل كلمة مرور الرسالة"
                className="glass-input pr-10"
              />
            </div>
          </div>

          <button type="submit" disabled={unlocking} className="btn-primary w-full py-3.5">
            <Lock className="h-5 w-5" />
            <span>{unlocking ? 'جاري التحقق وفك التشفير...' : 'فتح الرسالة'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
