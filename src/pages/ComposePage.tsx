import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Dices,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
  Sparkles,
  AlertCircle,
  MessageSquareReply,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { generateStrongPassword } from '@/lib/crypto';
import { createSecretLetter } from '@/lib/lettersApi';
import { notifyUserIfPermitted } from '@/lib/nativeBridge';
import {
  EXPIRY_OPTIONS,
  PAPER_THEMES,
  VIEW_OPTIONS,
  computeExpiryDate,
  type ExpiryPreset,
} from '@/lib/constants';
import { LetterPaper } from '@/components/LetterPaper';
import type { PaperStyle, ShareDraftState } from '@/types';

interface ComposeLocationState {
  parentLetterId?: string;
  parentTitle?: string;
  mode?: 'reply' | 'counter';
}

export function ComposePage() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const locState = (location.state as ComposeLocationState | null) || null;

  const isReply = locState?.mode === 'reply' && Boolean(locState?.parentLetterId);
  const isCounter = locState?.mode === 'counter';

  const [title, setTitle] = useState(
    isReply && locState?.parentTitle ? `رد على: ${locState.parentTitle}` : ''
  );
  const [senderName, setSenderName] = useState(profile?.display_name || '');
  const [recipientName, setRecipientName] = useState('');
  const [content, setContent] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [maxViews, setMaxViews] = useState<number | null>(1);
  const [expiryPreset, setExpiryPreset] = useState<ExpiryPreset>('1d');
  const [customExpiry, setCustomExpiry] = useState('');
  const [allowReply, setAllowReply] = useState(true);
  const [allowCounterLetter, setAllowCounterLetter] = useState(true);
  const [paperStyle, setPaperStyle] = useState<PaperStyle>('luxury');

  const [showPreviewMobile, setShowPreviewMobile] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleGeneratePassword = () => {
    setPassword(generateStrongPassword(12));
    setShowPassword(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!title.trim()) {
      setError('يرجى كتابة اسم الرسالة.');
      return;
    }
    if (!content.trim()) {
      setError('يرجى كتابة محتوى الرسالة.');
      return;
    }
    if (password.length < 4) {
      setError('يرجى إدخال كلمة مرور لا تقل عن 4 أحرف لحماية التشفير.');
      return;
    }

    const expiresAt = computeExpiryDate(expiryPreset, customExpiry);
    if (expiryPreset === 'custom' && !expiresAt) {
      setError('يرجى اختيار تاريخ ووقت مستقبلي صالح لمدة الصلاحية المخصصة.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await createSecretLetter({
        title,
        senderName,
        recipientName,
        content,
        password,
        paperStyle,
        maxViews,
        expiresAt,
        allowReply,
        allowCounterLetter,
        authorId: user?.id ?? null,
        parentLetterId: isReply ? locState?.parentLetterId : null,
      });

      await notifyUserIfPermitted(
        'تم تشفير رسالتك السرية',
        `الرسالة "${title.trim()}" جاهزة للمشاركة الآن.`
      );

      const draftState: ShareDraftState = {
        slug: result.slug,
        title: title.trim(),
        password,
        recoveryCode: result.recoveryCode,
        paperStyle,
        maxViews,
        expiresAt,
        isReply,
      };

      try {
        sessionStorage.setItem(`lastseen_share_${result.slug}`, JSON.stringify(draftState));
      } catch {
        // Ignore storage quota errors
      }

      navigate(`/share/${result.slug}`, { state: draftState });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ أثناء تشفير وحفظ الرسالة.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-purple-300">
            {isReply ? (
              <>
                <MessageSquareReply className="h-4 w-4" />
                <span>إرسال رد سري مستقل بتشفير منفصل</span>
              </>
            ) : isCounter ? (
              <>
                <Sparkles className="h-4 w-4" />
                <span>إنشاء رسالة مقابلة سرية</span>
              </>
            ) : (
              <>
                <ShieldCheck className="h-4 w-4" />
                <span>{user ? 'الوضع الشخصي (مرتبط بحسابك)' : 'وضع الضيف (بدون تسجيل — مع رمز استعادة)'}</span>
              </>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
            {isReply ? 'كتابة رد سري' : 'إنشاء رسالة سرية مشفرة'}
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setShowPreviewMobile((v) => !v)}
          className="lg:hidden btn-secondary text-sm"
        >
          <Eye className="h-4 w-4" />
          <span>{showPreviewMobile ? 'العودة للمحرر' : 'معاينة الورقة'}</span>
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-4 text-sm text-rose-200 flex items-start gap-2.5">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-12 items-start">
        {/* Form Column */}
        <form
          onSubmit={handleSubmit}
          className={`lg:col-span-7 glass-card rounded-3xl p-6 sm:p-8 space-y-6 ${
            showPreviewMobile ? 'hidden lg:block' : 'block'
          }`}
        >
          {/* 1. Title */}
          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-slate-200">
              1. اسم الرسالة <span className="text-rose-400">*</span>
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: رسالة لا تُنسى"
              className="glass-input"
            />
            <p className="text-xs text-slate-500">
              سيُطلب من المستلم إدخال اسم الرسالة وكلمة المرور معاً لفتحها.
            </p>
          </div>

          {/* 2 & 3. Optional Sender & Recipient */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-slate-200">
                2. اسم المرسل <span className="text-xs text-slate-500">(اختياري)</span>
              </label>
              <input
                type="text"
                maxLength={80}
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="اتركه فارغاً للإرسال كمجهول"
                className="glass-input"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-slate-200">
                3. اسم المستلم <span className="text-xs text-slate-500">(اختياري)</span>
              </label>
              <input
                type="text"
                maxLength={80}
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="مثال: صديقي العزيز"
                className="glass-input"
              />
            </div>
          </div>

          {/* 4. Content */}
          <div className="space-y-1.5">
            <label className="text-sm font-semibold text-slate-200">
              4. محتوى الرسالة <span className="text-rose-400">*</span>
            </label>
            <textarea
              required
              rows={6}
              maxLength={10000}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="اكتب كلماتك السرية هنا... سيتم تشفيرها بـ AES-256-GCM داخل جهازك قبل الإرسال."
              className="glass-input resize-y leading-relaxed"
            />
            <div className="flex justify-between text-xs text-slate-500">
              <span>تشفير محلي كامل قبل الرفع</span>
              <span>{content.length} / 10000</span>
            </div>
          </div>

          {/* 5 & 6. Password + Generator */}
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-200">
              5. كلمة المرور <span className="text-rose-400">*</span>
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Lock className="absolute right-3.5 top-3.5 h-4 w-4 text-slate-500" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={4}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="أدخل كلمة مرور قوية"
                  className="glass-input pr-10 pl-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute left-3 top-3 text-slate-400 hover:text-white"
                  aria-label="إظهار أو إخفاء كلمة المرور"
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
              <button
                type="button"
                onClick={handleGeneratePassword}
                className="btn-secondary shrink-0 text-sm"
              >
                <Dices className="h-4 w-4 text-purple-300" />
                <span>توليد عشوائي</span>
              </button>
            </div>
          </div>

          {/* Paper Style Selector */}
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-200">تصميم الورقة</label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {(Object.keys(PAPER_THEMES) as PaperStyle[]).map((styleKey) => {
                const theme = PAPER_THEMES[styleKey];
                const active = paperStyle === styleKey;
                return (
                  <button
                    key={styleKey}
                    type="button"
                    onClick={() => setPaperStyle(styleKey)}
                    className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition-all ${
                      active
                        ? 'border-purple-400 bg-purple-600/30 text-white shadow-glow'
                        : 'border-purple-500/20 bg-white/5 text-slate-300 hover:border-purple-400/40'
                    }`}
                  >
                    {theme.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 7. Max Views */}
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-200">7. عدد المشاهدات المسموح بها</label>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {VIEW_OPTIONS.map((opt) => {
                const active = maxViews === opt.value;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => setMaxViews(opt.value)}
                    className={`rounded-xl border px-2.5 py-2 text-xs font-semibold transition-all ${
                      active
                        ? 'border-purple-400 bg-purple-600/30 text-white'
                        : 'border-purple-500/20 bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 8. Expiry Duration */}
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-200">8. مدة الصلاحية</label>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {EXPIRY_OPTIONS.map((opt) => {
                const active = expiryPreset === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setExpiryPreset(opt.value)}
                    className={`rounded-xl border px-2.5 py-2 text-xs font-semibold transition-all ${
                      active
                        ? 'border-purple-400 bg-purple-600/30 text-white'
                        : 'border-purple-500/20 bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            {expiryPreset === 'custom' && (
              <input
                type="datetime-local"
                required
                value={customExpiry}
                onChange={(e) => setCustomExpiry(e.target.value)}
                className="glass-input mt-2"
                dir="ltr"
              />
            )}
          </div>

          {/* 9 & 10. Reply & Counter-letter toggles */}
          <div className="grid gap-3 sm:grid-cols-2 pt-2">
            <label className="flex items-center justify-between gap-3 rounded-xl border border-purple-500/20 bg-white/[0.03] px-4 py-3 cursor-pointer">
              <span className="text-sm font-medium text-slate-200">9. السماح بالرد السري</span>
              <input
                type="checkbox"
                checked={allowReply}
                onChange={(e) => setAllowReply(e.target.checked)}
                className="h-5 w-5 accent-purple-600 rounded"
              />
            </label>

            <label className="flex items-center justify-between gap-3 rounded-xl border border-purple-500/20 bg-white/[0.03] px-4 py-3 cursor-pointer">
              <span className="text-sm font-medium text-slate-200">10. السماح بإنشاء رسالة مقابلة</span>
              <input
                type="checkbox"
                checked={allowCounterLetter}
                onChange={(e) => setAllowCounterLetter(e.target.checked)}
                className="h-5 w-5 accent-purple-600 rounded"
              />
            </label>
          </div>

          <button type="submit" disabled={submitting} className="btn-primary w-full py-3.5 text-base">
            <Lock className="h-5 w-5" />
            <span>{submitting ? 'جاري التشفير بـ Argon2id + AES-256-GCM...' : 'تشفير وإنشاء الرابط السري'}</span>
          </button>
        </form>

        {/* Live Paper Preview Column */}
        <div
          className={`lg:col-span-5 lg:sticky lg:top-24 space-y-4 ${
            showPreviewMobile ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-purple-200">معاينة الورقة قبل الإنشاء</h2>
            <span className="text-xs text-slate-400">
              النمط: {PAPER_THEMES[paperStyle].label}
            </span>
          </div>
          <LetterPaper
            title={title}
            content={content}
            senderName={senderName || null}
            recipientName={recipientName || null}
            paperStyle={paperStyle}
            isPreview
          />
        </div>
      </div>
    </div>
  );
}
