import { describe, expect, it } from 'vitest';
import {
  base64ToBytes,
  decryptLetter,
  deriveKeyAndVerifier,
  encryptLetter,
  generateGuestRecoveryCode,
  generateLetterSlug,
  generateStrongPassword,
  sha256Hex,
} from '../src/lib/crypto';

// Fast Argon2id parameters strictly for unit test speed; production uses DEFAULT_KDF_PARAMS (32 MiB)
const TEST_KDF = { alg: 'argon2id' as const, m: 2048, t: 1, p: 1 };

describe('LAST SEEN Zero-Knowledge Cryptography (Argon2id + AES-256-GCM)', () => {
  it('encrypts and decrypts Arabic & emoji plaintext round-trip', async () => {
    const plaintext = 'هذه رسالة سرية للغاية 💌 — بعض الكلمات لا يجب أن يقرأها الجميع.';
    const password = 'MyStr0ng!Password';
    const slug = 'ABC123XYZ9';
    const title = 'سر خاص';

    const bundle = await encryptLetter(plaintext, password, slug, title, TEST_KDF);

    expect(bundle.ciphertext).not.toContain(plaintext);
    expect(base64ToBytes(bundle.salt).length).toBe(16);
    expect(base64ToBytes(bundle.iv).length).toBe(12);
    expect(bundle.passwordVerifier).toMatch(/^[0-9a-f]{64}$/);

    const decrypted = await decryptLetter(
      bundle.ciphertext,
      bundle.iv,
      bundle.salt,
      password,
      slug,
      title,
      TEST_KDF
    );
    expect(decrypted).toBe(plaintext);
  });

  it('rejects wrong password during decryption', async () => {
    const bundle = await encryptLetter('محتوى سري', 'CorrectPass123', 'SLUG000001', 'عنوان', TEST_KDF);

    await expect(
      decryptLetter(
        bundle.ciphertext,
        bundle.iv,
        bundle.salt,
        'WrongPass999',
        'SLUG000001',
        'عنوان',
        TEST_KDF
      )
    ).rejects.toThrow();
  });

  it('rejects AAD tampering (swapped slug or altered title)', async () => {
    const bundle = await encryptLetter('رسالة محمية', 'Pass1234', 'SLUG_A', 'عنوان أصلي', TEST_KDF);

    // Swapped slug must fail GCM auth tag verification
    await expect(
      decryptLetter(
        bundle.ciphertext,
        bundle.iv,
        bundle.salt,
        'Pass1234',
        'SLUG_B',
        'عنوان أصلي',
        TEST_KDF
      )
    ).rejects.toThrow();

    // Altered title must also fail
    await expect(
      decryptLetter(
        bundle.ciphertext,
        bundle.iv,
        bundle.salt,
        'Pass1234',
        'SLUG_A',
        'عنوان مزيف',
        TEST_KDF
      )
    ).rejects.toThrow();
  });

  it('generates unique salt, IV, and ciphertext for identical inputs', async () => {
    const a = await encryptLetter('نفس النص', 'SamePass', 'SLUG1', 'نفس العنوان', TEST_KDF);
    const b = await encryptLetter('نفس النص', 'SamePass', 'SLUG1', 'نفس العنوان', TEST_KDF);

    expect(a.salt).not.toBe(b.salt);
    expect(a.iv).not.toBe(b.iv);
    expect(a.ciphertext).not.toBe(b.ciphertext);
    expect(a.passwordVerifier).not.toBe(b.passwordVerifier);
  });

  it('produces identical passwordVerifier for same password and salt', async () => {
    const bundle = await encryptLetter('اختبار', 'Pass!2026', 'SLUG2', 'تجربة', TEST_KDF);
    const { passwordVerifier } = await deriveKeyAndVerifier(
      'Pass!2026',
      base64ToBytes(bundle.salt),
      TEST_KDF
    );
    expect(passwordVerifier).toBe(bundle.passwordVerifier);
  });

  it('generates valid slugs, strong passwords, and verifiable guest recovery codes', async () => {
    const slug = generateLetterSlug(10);
    expect(slug).toMatch(/^[A-Z2-9]{10}$/);

    const pass = generateStrongPassword(14);
    expect(pass.length).toBe(14);

    const rec = await generateGuestRecoveryCode();
    expect(rec.code).toMatch(/^LS-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    expect(await sha256Hex(rec.code)).toBe(rec.hash);
  });
});
