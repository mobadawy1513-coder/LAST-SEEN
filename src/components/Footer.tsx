import { ShieldCheck } from 'lucide-react';
import { BrandLogo } from '@/components/BrandLogo';

export function Footer() {
  return (
    <footer className="mt-20 border-t border-purple-500/15 bg-midnight/60 backdrop-blur-md">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <BrandLogo size="sm" showTagline />
          <div className="max-w-xl rounded-xl border border-purple-500/20 bg-white/[0.02] p-3.5 text-xs leading-relaxed text-slate-400 flex items-start gap-2.5">
            <ShieldCheck className="h-4 w-4 text-purple-400 shrink-0 mt-0.5" />
            <p>
              تشفير حقيقي من طرف إلى طرف (AES-256-GCM + Argon2id) داخل جهازك قبل الإرسال.
              ملاحظة أمان صادقة: لا يمكن لأي تطبيق ضمان منع تصوير الشاشة بالكامل، كما أن حذف
              الرسالة يمنع فتحها مستقبلاً لكنه لا يمحو نسخة سبق أن قرأها المستلم.
            </p>
          </div>
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-purple-500/10 pt-5 text-xs text-slate-500">
          <span>© {new Date().getFullYear()} LAST SEEN — منصة الرسائل السرية والخصوصية الرقمية</span>
          <span>رسالتك سرّك، ورابطك مفتاحها</span>
        </div>
      </div>
    </footer>
  );
}
