import { Calendar, User, Sparkles } from 'lucide-react';
import { PAPER_THEMES, formatArabicDate } from '@/lib/constants';
import type { PaperStyle } from '@/types';

interface LetterPaperProps {
  title: string;
  content: string;
  senderName?: string | null;
  recipientName?: string | null;
  paperStyle: PaperStyle;
  createdAt?: string | null;
  animated?: boolean;
  isPreview?: boolean;
}

export function LetterPaper({
  title,
  content,
  senderName,
  recipientName,
  paperStyle,
  createdAt,
  animated = false,
  isPreview = false,
}: LetterPaperProps) {
  const theme = PAPER_THEMES[paperStyle] || PAPER_THEMES.luxury;

  return (
    <article
      className={`relative overflow-hidden rounded-2xl border p-6 sm:p-10 shadow-2xl ${theme.paperClass} ${theme.borderClass} ${
        animated ? 'animate-paper-rise' : ''
      }`}
    >
      {/* Subtle decorative corner accent */}
      <div className="pointer-events-none absolute -top-16 -left-16 h-40 w-40 rounded-full bg-purple-500/10 blur-3xl" />

      {/* Header metadata */}
      <div className="relative flex flex-wrap items-center justify-between gap-3 border-b border-current/10 pb-4 mb-6">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium opacity-80">
            <Sparkles className="h-3.5 w-3.5" />
            <span className={theme.metaClass}>
              {isPreview ? 'معاينة الورقة الرقمية' : 'رسالة سرية مشفرة — LAST SEEN'}
            </span>
          </div>
          <h2 className={`text-xl sm:text-2xl font-bold ${theme.textClass}`}>
            {title || 'عنوان الرسالة السرية'}
          </h2>
        </div>

        <div className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs ${theme.accentClass}`}>
          <Calendar className="h-3.5 w-3.5" />
          <span>{formatArabicDate(createdAt || new Date().toISOString())}</span>
        </div>
      </div>

      {/* Optional recipient greeting */}
      {recipientName && (
        <p className={`mb-4 text-sm font-semibold ${theme.metaClass}`}>
          إلى: {recipientName}
        </p>
      )}

      {/* Body text */}
      <div
        className={`relative whitespace-pre-wrap break-words text-base sm:text-lg leading-[2] min-h-[140px] ${theme.textClass} ${
          animated ? 'animate-fade-in-up' : ''
        }`}
      >
        {content || 'اكتب نص رسالتك هنا لتظهر معاينتها على الورقة الرقمية...'}
      </div>

      {/* Footer signature */}
      <div className="relative mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-current/10 pt-4">
        {senderName ? (
          <div className={`inline-flex items-center gap-2 text-sm font-semibold ${theme.metaClass}`}>
            <User className="h-4 w-4" />
            <span>المرسل: {senderName}</span>
          </div>
        ) : (
          <span className={`text-xs opacity-70 ${theme.metaClass}`}>مرسل مجهول الهوية</span>
        )}
        <span className={`text-xs tracking-widest opacity-60 ${theme.metaClass}`} dir="ltr">
          LAST SEEN • E2EE
        </span>
      </div>
    </article>
  );
}
