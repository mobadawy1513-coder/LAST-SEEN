import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  Check,
  Copy,
  KeyRound,
  Link2,
  MessageCircle,
  Share2,
  ShieldAlert,
  Sparkles,
  Send,
} from 'lucide-react';
import {
  buildLetterUrl,
  buildWhatsAppCombinedMessage,
  buildWhatsAppLinkOnlyMessage,
  buildWhatsAppPasswordOnlyMessage,
  copyToClipboard,
  nativeShareText,
  openWhatsAppWithText,
} from '@/lib/share';
import { fetchLetterEnvelope } from '@/lib/lettersApi';
import { formatArabicDate } from '@/lib/constants';
import type { ShareDraftState } from '@/types';

function loadSavedDraft(slug: string, routerState: ShareDraftState | null): ShareDraftState | null {
  if (routerState) {
    try {
      sessionStorage.setItem(`lastseen_share_${slug}`, JSON.stringify(routerState));
    } catch {
      // ignore
    }
    return routerState;
  }
  try {
    const raw = sessionStorage.getItem(`lastseen_share_${slug}`);
    if (raw) return JSON.parse(raw) as ShareDraftState;
  } catch {
    // ignore
  }
  return null;
}

export function SharePage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const location = useLocation();
  const initialDraft = loadSavedDraft(slug, (location.state as ShareDraftState | null) || null);

  const [title, setTitle] = useState(initialDraft?.title || 'رسالة سرية');
  const [password, setPassword] = useState(initialDraft?.password || '');
  const [expiresAt, setExpiresAt] = useState<string | null>(initialDraft?.expiresAt ?? null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [separateMode, setSeparateMode] = useState(false);

  // If the page was opened directly or refreshed in a new tab without sessionStorage,
  // fetch the real letter title & expiry from the public envelope (never password!).
  useEffect(() => {
    if (initialDraft?.title) return;
    fetchLetterEnvelope(slug)
      .then((env) => {
        if (env.found) {
          if (env.title) setTitle(env.title);
          if (env.expires_at !== undefined) setExpiresAt(env.expires_at);
        }
      })
      .catch(() => {});
  }, [slug, initialDraft?.title]);

  const letterUrl = buildLetterUrl(slug);
  const hasPassword = password.trim().length > 0;
  const combinedText = hasPassword
    ? buildWhatsAppCombinedMessage(title, letterUrl, password)
    : buildWhatsAppLinkOnlyMessage(title, letterUrl);

  const handleCopy = async (key: string, value: string) => {
    const ok = await copyToClipboard(value);
    if (ok) {
      setCopiedField(key);
      setTimeout(() => setCopiedField(null), 2000);
    }
  };

  const handleNativeShare = async () => {
    const shared = await nativeShareText(`رسالة سرية: ${title}`, combinedText, letterUrl);
    if (!shared) {
      await handleCopy('all', combinedText);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 py-10 space-y-6">
      <div className="glass-card rounded-3xl p-6 sm:p-10 space-y-7">
        {/* Success Header */}
        <div className="text-center space-y-3">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500/20 to-purple-600/30 border border-emerald-400/35 shadow-glow">
            <Sparkles className="h-8 w-8 text-emerald-300" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
            {initialDraft?.isReply ? 'تم إنشاء الرد السري بنجاح!' : 'رسالتك السرية جاهزة للمشاركة!'}
          </h1>
          <p className="text-sm text-slate-400">
            تم تشفير الرسالة داخل جهازك. احتفظ بكلمة المرور لأن الخادم لا يخزنها ولا يستطيع استعادتها.
          </p>
        </div>

        {/* Summary Metadata */}
        <div className="grid gap-3 sm:grid-cols-3 text-center">
          <div className="rounded-2xl border border-purple-500/20 bg-white/[0.03] p-3.5">
            <span className="text-xs text-slate-400 block">اسم الرسالة</span>
            <strong className="text-sm text-white mt-1 block truncate">{title}</strong>
          </div>
          <div className="rounded-2xl border border-purple-500/20 bg-white/[0.03] p-3.5">
            <span className="text-xs text-slate-400 block">عدد المشاهدات</span>
            <strong className="text-sm text-purple-200 mt-1 block">
              {initialDraft?.maxViews ? `${initialDraft.maxViews} مشاهدة` : 'غير محدود'}
            </strong>
          </div>
          <div className="rounded-2xl border border-purple-500/20 bg-white/[0.03] p-3.5">
            <span className="text-xs text-slate-400 block">تنتهي في</span>
            <strong className="text-sm text-purple-200 mt-1 block">
              {formatArabicDate(expiresAt)}
            </strong>
          </div>
        </div>

        {/* Secret Link Box */}
        <div className="space-y-2">
          <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
            <Link2 className="h-4 w-4 text-purple-400" />
            <span>الرابط السري</span>
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              readOnly
              value={letterUrl}
              dir="ltr"
              className="glass-input text-sm font-mono text-purple-200"
            />
            <button
              type="button"
              onClick={() => handleCopy('link', letterUrl)}
              className="btn-secondary shrink-0 text-sm"
            >
              {copiedField === 'link' ? (
                <Check className="h-4 w-4 text-emerald-400" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
              <span>{copiedField === 'link' ? 'تم النسخ' : 'نسخ الرابط'}</span>
            </button>
          </div>
        </div>

        {/* Password Box (Editable if opened in a fresh session) */}
        <div className="space-y-2">
          <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
            <KeyRound className="h-4 w-4 text-fuchsia-400" />
            <span>كلمة المرور</span>
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="اكتب كلمة المرور هنا لتضمينها في رسالة واتساب"
              dir="ltr"
              className="glass-input text-sm font-mono text-fuchsia-200"
            />
            <button
              type="button"
              disabled={!hasPassword}
              onClick={() => handleCopy('password', password)}
              className="btn-secondary shrink-0 text-sm"
            >
              {copiedField === 'password' ? (
                <Check className="h-4 w-4 text-emerald-400" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
              <span>{copiedField === 'password' ? 'تم النسخ' : 'نسخ كلمة المرور'}</span>
            </button>
          </div>
          {!hasPassword && (
            <p className="text-xs text-amber-300/90">
              لأن الصفحة أُعيد فتحها في جلسة جديدة (ولا نخزن كلمة المرور على الخادم)، اكتب كلمة المرور أعلاه لتظهر تلقائياً في رسالة واتساب.
            </p>
          )}
        </div>

        {/* Guest Recovery Code Warning */}
        {initialDraft?.recoveryCode && (
          <div className="rounded-2xl border border-amber-400/35 bg-amber-500/10 p-4 space-y-2">
            <div className="flex items-center gap-2 text-amber-200 font-bold text-sm">
              <ShieldAlert className="h-4 w-4" />
              <span>رمز الاستعادة الخاص بك (وضع الضيف)</span>
            </div>
            <p className="text-xs text-amber-100/80">
              احفظ هذا الرمز الآن! يمكنك استخدامه لاحقاً من صفحة «إدارة رسالة ضيف» لمعرفة حالة الرسالة أو إلغائها أو حذفها.
            </p>
            <div className="flex items-center gap-2 pt-1">
              <code
                dir="ltr"
                className="flex-1 rounded-lg bg-black/40 px-3 py-2 text-center font-mono text-sm font-bold text-amber-200"
              >
                {initialDraft.recoveryCode}
              </code>
              <button
                type="button"
                onClick={() => handleCopy('recovery', initialDraft.recoveryCode!)}
                className="btn-secondary !py-2 text-xs"
              >
                {copiedField === 'recovery' ? 'تم النسخ' : 'نسخ الرمز'}
              </button>
            </div>
          </div>
        )}

        {/* Share Mode Toggle (Combined vs Separate WhatsApp) */}
        <div className="rounded-2xl border border-purple-500/20 bg-white/[0.02] p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-bold text-white">طريقة المشاركة عبر واتساب</span>
            <div className="inline-flex rounded-xl bg-black/40 p-1 border border-purple-500/20 text-xs">
              <button
                type="button"
                onClick={() => setSeparateMode(false)}
                className={`rounded-lg px-3 py-1.5 font-medium transition ${
                  !separateMode ? 'bg-purple-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                رسالة واحدة جاهزة
              </button>
              <button
                type="button"
                onClick={() => setSeparateMode(true)}
                className={`rounded-lg px-3 py-1.5 font-medium transition ${
                  separateMode ? 'bg-purple-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                إرسال الرابط وكلمة المرور منفصلين
              </button>
            </div>
          </div>

          {!separateMode ? (
            <div className="grid gap-3 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => openWhatsAppWithText(combinedText)}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-3 text-sm font-bold text-white transition"
              >
                <MessageCircle className="h-5 w-5" />
                <span>مشاركة عبر واتساب</span>
              </button>

              <button type="button" onClick={handleNativeShare} className="btn-primary text-sm">
                <Share2 className="h-4 w-4" />
                <span>المشاركة عبر الهاتف</span>
              </button>

              <button
                type="button"
                onClick={() => handleCopy('all', combinedText)}
                className="btn-secondary text-sm"
              >
                {copiedField === 'all' ? (
                  <Check className="h-4 w-4 text-emerald-400" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
                <span>{copiedField === 'all' ? 'تم النسخ' : 'نسخ البيانات كاملة'}</span>
              </button>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() =>
                  openWhatsAppWithText(buildWhatsAppLinkOnlyMessage(title, letterUrl))
                }
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-3 text-sm font-bold text-white transition"
              >
                <Send className="h-4 w-4" />
                <span>1. إرسال الرابط فقط عبر واتساب</span>
              </button>

              <button
                type="button"
                disabled={!hasPassword}
                onClick={() =>
                  openWhatsAppWithText(buildWhatsAppPasswordOnlyMessage(title, password))
                }
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-purple-600 hover:bg-purple-500 px-4 py-3 text-sm font-bold text-white transition disabled:opacity-50"
              >
                <KeyRound className="h-4 w-4" />
                <span>2. إرسال كلمة المرور منفصلة عبر واتساب</span>
              </button>
            </div>
          )}
        </div>

        {/* Footer quick actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-purple-500/15">
          <Link to={`/letter/${slug}`} className="text-sm text-purple-300 hover:underline">
            معاينة صفحة فتح الرسالة →
          </Link>
          <div className="flex gap-2">
            <Link to="/compose" className="btn-secondary text-xs !py-2">
              إنشاء رسالة أخرى
            </Link>
            <Link to="/dashboard" className="btn-primary text-xs !py-2">
              لوحة التحكم
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
