import { describe, expect, it } from 'vitest';
import {
  buildWhatsAppCombinedMessage,
  buildWhatsAppLinkOnlyMessage,
  buildWhatsAppPasswordOnlyMessage,
  buildWhatsAppShareUrl,
} from '../src/lib/share';
import { computeExpiryDate } from '../src/lib/constants';

describe('WhatsApp Share Templates & Expiry Logic', () => {
  it('formats the exact required WhatsApp combined message', () => {
    const msg = buildWhatsAppCombinedMessage(
      'رسالة خاصة',
      'https://last-seen.pages.dev/letter/ABC123',
      'Secret#99'
    );

    expect(msg).toContain('💌 وصلتك رسالة سرية!');
    expect(msg).toContain('اسم الرسالة: رسالة خاصة');
    expect(msg).toContain('🔗 الرابط:\nhttps://last-seen.pages.dev/letter/ABC123');
    expect(msg).toContain('🔐 كلمة المرور:\nSecret#99');
    expect(msg).toContain('افتح الرابط وأدخل الاسم وكلمة المرور لقراءة الرسالة.');

    const waUrl = buildWhatsAppShareUrl(msg);
    expect(waUrl.startsWith('https://api.whatsapp.com/send?text=')).toBe(true);
  });

  it('supports separate link and password WhatsApp messages', () => {
    const linkMsg = buildWhatsAppLinkOnlyMessage('سر', 'https://last-seen.pages.dev/letter/XYZ');
    const passMsg = buildWhatsAppPasswordOnlyMessage('سر', 'MyPass');

    expect(linkMsg).toContain('https://last-seen.pages.dev/letter/XYZ');
    expect(linkMsg).not.toContain('MyPass');
    expect(passMsg).toContain('MyPass');
    expect(passMsg).not.toContain('https://last-seen.pages.dev/letter/XYZ');
  });

  it('computes accurate expiration timestamps for all presets and rejects past custom dates', () => {
    const base = new Date('2026-01-01T12:00:00.000Z');
    expect(computeExpiryDate('10m', undefined, base)).toBe('2026-01-01T12:10:00.000Z');
    expect(computeExpiryDate('1h', undefined, base)).toBe('2026-01-01T13:00:00.000Z');
    expect(computeExpiryDate('1d', undefined, base)).toBe('2026-01-02T12:00:00.000Z');
    expect(computeExpiryDate('1w', undefined, base)).toBe('2026-01-08T12:00:00.000Z');
    expect(computeExpiryDate('1M', undefined, base)).toBe('2026-01-31T12:00:00.000Z');
    expect(computeExpiryDate('custom', '2025-12-31T00:00:00.000Z', base)).toBeNull();
    expect(computeExpiryDate('custom', '2026-02-01T00:00:00.000Z', base)).toBe(
      '2026-02-01T00:00:00.000Z'
    );
  });
});
