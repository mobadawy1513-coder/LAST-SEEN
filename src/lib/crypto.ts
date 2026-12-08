import { argon2id } from 'hash-wasm';
import type { KdfParams } from '@/types';

/**
 * LAST SEEN Zero-Knowledge Cryptography Engine
 * --------------------------------------------
 * - KDF: Argon2id (64-byte output split into two cryptographically independent 32-byte halves):
 *     [0..31]  -> AES-256-GCM encryption key (NEVER leaves the client device)
 *     [32..63] -> Verifier seed -> SHA-256(seed) = password_verifier (sent to server for atomic check)
 * - Cipher: AES-256-GCM (Web Crypto API) with unique 96-bit random IV per letter
 * - AAD: UTF-8("LASTSEEN:v1:" + slug + ":" + normalizedTitle) prevents ciphertext swapping
 */

export const DEFAULT_KDF_PARAMS: KdfParams = {
  alg: 'argon2id',
  m: 32768, // 32 MiB — strong against GPU cracking while responsive on Android WebView
  t: 3,
  p: 1,
};

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function randomBytes(length: number): Uint8Array {
  const buf = new Uint8Array(length);
  crypto.getRandomValues(buf);
  return buf;
}

/**
 * Generates an unguessable URL-safe slug (e.g., 10 characters without ambiguous chars).
 */
export function generateLetterSlug(length = 10): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

/**
 * Generates a strong random password with mixed classes.
 */
export function generateStrongPassword(length = 12): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$%&*';
  const bytes = randomBytes(length);
  let pass = '';
  for (let i = 0; i < length; i++) {
    pass += chars[bytes[i] % chars.length];
  }
  return pass;
}

/**
 * Generates a guest recovery code (e.g. LS-XXXX-XXXX-XXXX) and its SHA-256 hash.
 */
export async function generateGuestRecoveryCode(): Promise<{ code: string; hash: string }> {
  const raw = generateLetterSlug(12);
  const code = `LS-${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
  const hash = await sha256Hex(code);
  return { code, hash };
}

export async function sha256Hex(input: string | Uint8Array): Promise<string> {
  const data = typeof input === 'string' ? encoder.encode(input) : input;
  const copy = new Uint8Array(data.byteLength);
  copy.set(data);
  const digest = await crypto.subtle.digest('SHA-256', copy.buffer);
  return bytesToHex(new Uint8Array(digest));
}

function buildAad(slug: string, title: string): Uint8Array {
  const normalized = `LASTSEEN:v1:${slug.trim()}:${title.trim().toLowerCase()}`;
  return encoder.encode(normalized);
}

/**
 * Derives two independent 32-byte keys from (password, salt) using Argon2id:
 * - encryptionKey (CryptoKey for AES-256-GCM, non-extractable)
 * - passwordVerifier (SHA-256 hex of the second 32-byte half)
 */
export async function deriveKeyAndVerifier(
  password: string,
  salt: Uint8Array,
  params: KdfParams = DEFAULT_KDF_PARAMS
): Promise<{ encryptionKey: CryptoKey; passwordVerifier: string }> {
  const derived = await argon2id({
    password,
    salt,
    parallelism: params.p,
    iterations: params.t,
    memorySize: params.m,
    hashLength: 64,
    outputType: 'binary',
  });

  const encKeyBytes = derived.slice(0, 32);
  const verifierSeed = derived.slice(32, 64);

  const encKeyCopy = new Uint8Array(32);
  encKeyCopy.set(encKeyBytes);

  const encryptionKey = await crypto.subtle.importKey(
    'raw',
    encKeyCopy.buffer,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );

  const passwordVerifier = await sha256Hex(verifierSeed);

  // Best-effort zeroization of temporary key buffers
  encKeyBytes.fill(0);
  encKeyCopy.fill(0);
  verifierSeed.fill(0);
  derived.fill(0);

  return { encryptionKey, passwordVerifier };
}

export interface EncryptedLetterBundle {
  ciphertext: string; // Base64
  iv: string; // Base64 (12 bytes)
  salt: string; // Base64 (16 bytes)
  kdfParams: KdfParams;
  passwordVerifier: string; // SHA-256 hex
}

/**
 * Encrypts plaintext message client-side using Argon2id + AES-256-GCM.
 */
export async function encryptLetter(
  plaintext: string,
  password: string,
  slug: string,
  title: string,
  kdfParams: KdfParams = DEFAULT_KDF_PARAMS
): Promise<EncryptedLetterBundle> {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const aad = buildAad(slug, title);

  const { encryptionKey, passwordVerifier } = await deriveKeyAndVerifier(
    password,
    salt,
    kdfParams
  );

  const ivBuf = new Uint8Array(iv.byteLength);
  ivBuf.set(iv);
  const aadBuf = new Uint8Array(aad.byteLength);
  aadBuf.set(aad);
  const ptBytes = encoder.encode(plaintext);
  const ptBuf = new Uint8Array(ptBytes.byteLength);
  ptBuf.set(ptBytes);

  const cipherBuffer = await crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: ivBuf,
      additionalData: aadBuf,
      tagLength: 128,
    },
    encryptionKey,
    ptBuf
  );

  return {
    ciphertext: bytesToBase64(new Uint8Array(cipherBuffer)),
    iv: bytesToBase64(iv),
    salt: bytesToBase64(salt),
    kdfParams,
    passwordVerifier,
  };
}

/**
 * Decrypts ciphertext client-side using Argon2id + AES-256-GCM.
 * Throws if password, title, slug, or ciphertext is invalid/tampered.
 */
export async function decryptLetter(
  ciphertextB64: string,
  ivB64: string,
  saltB64: string,
  password: string,
  slug: string,
  title: string,
  kdfParams: KdfParams = DEFAULT_KDF_PARAMS
): Promise<string> {
  const salt = base64ToBytes(saltB64);
  const iv = base64ToBytes(ivB64);
  const ciphertext = base64ToBytes(ciphertextB64);
  const aad = buildAad(slug, title);

  const { encryptionKey } = await deriveKeyAndVerifier(password, salt, kdfParams);

  const ivBuf = new Uint8Array(iv.byteLength);
  ivBuf.set(iv);
  const aadBuf = new Uint8Array(aad.byteLength);
  aadBuf.set(aad);
  const ctBuf = new Uint8Array(ciphertext.byteLength);
  ctBuf.set(ciphertext);

  const plainBuffer = await crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: ivBuf,
      additionalData: aadBuf,
      tagLength: 128,
    },
    encryptionKey,
    ctBuf
  );

  return decoder.decode(plainBuffer);
}
