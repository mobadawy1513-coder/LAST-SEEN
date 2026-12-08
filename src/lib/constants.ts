import type { PaperStyle } from '@/types';

export interface PaperThemeConfig {
  id: PaperStyle;
  label: string;
  description: string;
  paperClass: string;
  textClass: string;
  metaClass: string;
  accentClass: string;
  borderClass: string;
}

export const PAPER_THEMES: Record<PaperStyle, PaperThemeConfig> = {
  classic: {
    id: 'classic',
    label: 'كلاسيكي',
    description: 'ورق عاجي دافئ بلمسة حبر تقليدية',
    paperClass: 'bg-gradient-to-br from-[#fdf8ee] via-[#f7eedb] to-[#efe2c6]',
    textClass: 'text-[#2b2118] font-serifArabic',
    metaClass: 'text-[#6b543e]',
    accentClass: 'bg-[#8b5e34]/15 text-[#6b4423]',
    borderClass: 'border-[#d6c29f]',
  },
  luxury: {
    id: 'luxury',
    label: 'فاخر',
    description: 'كحلي مخملي بحواف ذهبية وأرجوانية',
    paperClass: 'bg-gradient-to-br from-[#12162b] via-[#1a1638] to-[#0f1122]',
    textClass: 'text-[#f3eefc] font-arabic',
    metaClass: 'text-[#c4b5fd]',
    accentClass: 'bg-purple-500/20 text-purple-200',
    borderClass: 'border-amber-400/40',
  },
  dark: {
    id: 'dark',
    label: 'داكن',
    description: 'أسود عميق أنيق ومريح للقراءة الليلية',
    paperClass: 'bg-gradient-to-br from-[#090a10] via-[#11131d] to-[#08090f]',
    textClass: 'text-slate-100 font-arabic',
    metaClass: 'text-slate-400',
    accentClass: 'bg-slate-800 text-slate-300',
    borderClass: 'border-slate-700/80',
  },
  romantic: {
    id: 'romantic',
    label: 'رومانسي',
    description: 'درجات وردية وأرجوانية ناعمة ودافئة',
    paperClass: 'bg-gradient-to-br from-[#2a1226] via-[#3b1534] to-[#1e0d24]',
    textClass: 'text-rose-50 font-serifArabic',
    metaClass: 'text-rose-200/80',
    accentClass: 'bg-rose-500/20 text-rose-200',
    borderClass: 'border-rose-400/40',
  },
  minimal: {
    id: 'minimal',
    label: 'بسيط',
    description: 'ورق أبيض نقي وهادئ دون تفاصيل زائدة',
    paperClass: 'bg-gradient-to-br from-white via-slate-50 to-slate-100',
    textClass: 'text-slate-900 font-arabic',
    metaClass: 'text-slate-500',
    accentClass: 'bg-slate-200/80 text-slate-700',
    borderClass: 'border-slate-200',
  },
};

export const VIEW_OPTIONS: { label: string; value: number | null }[] = [
  { label: 'مرة واحدة', value: 1 },
  { label: 'مرتان', value: 2 },
  { label: '3 مرات', value: 3 },
  { label: '5 مرات', value: 5 },
  { label: '10 مرات', value: 10 },
  { label: 'غير محدود', value: null },
];

export type ExpiryPreset = '10m' | '1h' | '1d' | '1w' | '1M' | 'custom';

export const EXPIRY_OPTIONS: { label: string; value: ExpiryPreset }[] = [
  { label: '10 دقائق', value: '10m' },
  { label: 'ساعة', value: '1h' },
  { label: 'يوم', value: '1d' },
  { label: 'أسبوع', value: '1w' },
  { label: 'شهر', value: '1M' },
  { label: 'مدة مخصصة', value: 'custom' },
];

export function computeExpiryDate(
  preset: ExpiryPreset,
  customDateTime?: string,
  now: Date = new Date()
): string | null {
  const ms = now.getTime();
  switch (preset) {
    case '10m':
      return new Date(ms + 10 * 60 * 1000).toISOString();
    case '1h':
      return new Date(ms + 60 * 60 * 1000).toISOString();
    case '1d':
      return new Date(ms + 24 * 60 * 60 * 1000).toISOString();
    case '1w':
      return new Date(ms + 7 * 24 * 60 * 60 * 1000).toISOString();
    case '1M':
      return new Date(ms + 30 * 24 * 60 * 60 * 1000).toISOString();
    case 'custom': {
      if (!customDateTime) return null;
      const parsed = new Date(customDateTime);
      if (Number.isNaN(parsed.getTime()) || parsed.getTime() <= ms) {
        return null;
      }
      return parsed.toISOString();
    }
  }
}

export function formatArabicDate(iso: string | null | undefined): string {
  if (!iso) return 'غير محدد';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'غير محدد';
  return new Intl.DateTimeFormat('ar-EG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function getStatusLabel(status: string): { label: string; colorClass: string } {
  switch (status) {
    case 'active':
      return { label: 'نشطة', colorClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' };
    case 'expired':
      return { label: 'منتهية الصلاحية', colorClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30' };
    case 'exhausted':
      return { label: 'استُنفدت المشاهدات', colorClass: 'bg-purple-500/15 text-purple-300 border-purple-500/30' };
    case 'revoked':
      return { label: 'ملغاة', colorClass: 'bg-rose-500/15 text-rose-300 border-rose-500/30' };
    default:
      return { label: status, colorClass: 'bg-slate-500/15 text-slate-300 border-slate-500/30' };
  }
}
