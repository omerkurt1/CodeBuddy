const PBKDF2_ITERATIONS = 100_000;
const SALT_BYTES = 16;
const HASH_BITS = 256;
const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_MS = 15_000;
const CLASS_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const USERNAME_RE = /^[a-zA-Z0-9_çğıöşüÇĞİÖŞÜ-]+$/;
const CLASS_CODE_RE = /^[A-Z0-9]{4,10}$/;

const loginAttempts = new Map<string, { count: number; lockUntil: number }>();

function getCrypto(): Crypto {
  if (!globalThis.crypto?.subtle || !globalThis.crypto?.getRandomValues) {
    throw new Error('Güvenli şifreleme modülü bu cihazda desteklenmiyor.');
  }
  return globalThis.crypto;
}

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function hexToBytes(hex: string): Uint8Array | null {
  if (hex.length === 0 || hex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(hex)) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function derivePbkdf2(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const cryptoApi = getCrypto();
  const keyMaterial = await cryptoApi.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const saltBuf = new Uint8Array(salt).buffer;
  const bits = await cryptoApi.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBuf, iterations, hash: 'SHA-256' },
    keyMaterial,
    HASH_BITS,
  );
  return new Uint8Array(bits);
}

export function validateUsername(raw: string): { display: string; normalized: string } {
  const clean = raw.trim();
  if (clean.includes('@')) {
    throw new Error('Gizliliğin için e-posta yerine sadece bir takma ad yaz.');
  }
  if (clean.length < 3 || clean.length > 20) {
    throw new Error('Oyuncu adı 3 ile 20 karakter arasında olmalı.');
  }
  if (!USERNAME_RE.test(clean)) {
    throw new Error('Oyuncu adı yalnızca harf, rakam, tire (-) ve alt çizgi (_) içerebilir.');
  }
  return { display: clean, normalized: clean.toLocaleLowerCase('tr-TR') };
}

export function validatePassword(raw: string): string {
  const clean = raw.trim();
  if (clean.length < 6) {
    throw new Error('Şifre en az 6 karakter olmalı.');
  }
  if (clean.length > 64) {
    throw new Error('Şifre en fazla 64 karakter olabilir.');
  }
  return clean;
}

export async function hashPassword(password: string): Promise<string> {
  const cryptoApi = getCrypto();
  const salt = new Uint8Array(SALT_BYTES);
  cryptoApi.getRandomValues(salt);
  const derived = await derivePbkdf2(password, salt, PBKDF2_ITERATIONS);
  return `pbkdf2$${PBKDF2_ITERATIONS}$${bytesToHex(salt)}$${bytesToHex(derived)}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false;
  const iterations = Number(parts[1]);
  if (!Number.isInteger(iterations) || iterations < 10_000 || iterations > 1_000_000) return false;
  const salt = hexToBytes(parts[2]);
  const expected = hexToBytes(parts[3]);
  if (!salt || !expected) return false;
  const actual = await derivePbkdf2(password, salt, iterations);
  return constantTimeEqual(actual, expected);
}

export function assertNotRateLimited(normalizedUsername: string) {
  const entry = loginAttempts.get(normalizedUsername);
  if (!entry) return;
  const now = Date.now();
  if (entry.lockUntil > now) {
    const secs = Math.ceil((entry.lockUntil - now) / 1000);
    throw new Error(`Çok fazla hatalı deneme yapıldı. ${secs} saniye sonra tekrar dene.`);
  }
  if (entry.lockUntil !== 0 && entry.lockUntil <= now) {
    loginAttempts.delete(normalizedUsername);
  }
}

export function recordFailedLogin(normalizedUsername: string) {
  const now = Date.now();
  const current = loginAttempts.get(normalizedUsername);
  const count = (current && current.lockUntil <= now ? current.count : 0) + 1;
  loginAttempts.set(normalizedUsername, {
    count,
    lockUntil: count >= MAX_LOGIN_ATTEMPTS ? now + LOCKOUT_MS : 0,
  });
}

export function clearFailedLogins(normalizedUsername: string) {
  loginAttempts.delete(normalizedUsername);
}

export function parseClassQrPayload(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 128) return null;
  const lower = trimmed.toLowerCase();
  if (
    lower.includes('<') ||
    lower.includes('>') ||
    lower.includes('javascript:') ||
    lower.includes('data:') ||
    lower.includes('http://') ||
    lower.includes('https://') ||
    lower.includes(';') ||
    lower.includes("'") ||
    lower.includes('"')
  ) {
    return null;
  }

  let body = trimmed;
  if (body.toUpperCase().startsWith('CODEBUDDY:CLASS:')) {
    body = body.slice('CODEBUDDY:CLASS:'.length);
  } else if (body.includes(':')) {
    return null;
  }

  const normalized = body.replace(/[\s-]+/g, '').toUpperCase();
  return CLASS_CODE_RE.test(normalized) ? normalized : null;
}

export function formatClassQrPayload(code: string): string {
  return `CODEBUDDY:CLASS:${code.trim().toUpperCase()}`;
}

export function generateClassCode(): string {
  const cryptoApi = getCrypto();
  const bytes = new Uint8Array(6);
  cryptoApi.getRandomValues(bytes);
  let code = '';
  for (let i = 0; i < bytes.length; i++) {
    code += CLASS_ALPHABET[bytes[i] % CLASS_ALPHABET.length];
  }
  return code;
}
