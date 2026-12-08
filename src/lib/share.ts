import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';
import { Clipboard } from '@capacitor/clipboard';

export function getPublicAppBaseUrl(): string {
  const configured = import.meta.env.VITE_PUBLIC_APP_URL?.trim();
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured.replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined' && window.location.origin.startsWith('http')) {
    return window.location.origin.replace(/\/+$/, '');
  }
  return 'https://last-seen.pages.dev';
}

export function buildLetterUrl(slug: string): string {
  return `${getPublicAppBaseUrl()}/letter/${encodeURIComponent(slug.trim())}`;
}

/**
 * Exact WhatsApp message template requested in the specification.
 */
export function buildWhatsAppCombinedMessage(
  title: string,
  url: string,
  password: string
): string {
  return [
    '💌 وصلتك رسالة سرية!',
    '',
    `اسم الرسالة: ${title}`,
    '',
    '🔗 الرابط:',
    url,
    '',
    '🔐 كلمة المرور:',
    password,
    '',
    'افتح الرابط وأدخل الاسم وكلمة المرور لقراءة الرسالة.',
  ].join('\n');
}

export function buildWhatsAppLinkOnlyMessage(title: string, url: string): string {
  return [
    '💌 وصلتك رسالة سرية!',
    '',
    `اسم الرسالة: ${title}`,
    '',
    '🔗 الرابط:',
    url,
    '',
    'سأرسل لك كلمة المرور في رسالة منفصلة لزيادة الأمان.',
  ].join('\n');
}

export function buildWhatsAppPasswordOnlyMessage(title: string, password: string): string {
  return [
    `🔐 كلمة مرور الرسالة السرية (${title}):`,
    password,
    '',
    'أدخل الاسم وكلمة المرور بعد فتح الرابط لقراءة الرسالة.',
  ].join('\n');
}

export function buildWhatsAppShareUrl(text: string): string {
  return `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
}

export function openWhatsAppWithText(text: string): void {
  const url = buildWhatsAppShareUrl(text);
  window.open(url, '_blank', 'noopener,noreferrer');
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (Capacitor.isNativePlatform()) {
      await Clipboard.write({ string: text });
      return true;
    }
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export async function nativeShareText(title: string, text: string, url?: string): Promise<boolean> {
  try {
    if (Capacitor.isNativePlatform()) {
      await Share.share({
        title,
        text,
        url,
        dialogTitle: 'مشاركة الرسالة السرية — LAST SEEN',
      });
      return true;
    }
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      await navigator.share({ title, text, url });
      return true;
    }
    return false;
  } catch {
    return false;
  }
}
