import crypto from 'crypto';

/**
 * Top-Level Authenticated Encryption Service (AES-256-GCM + HKDF-SHA256)
 *
 * - Cipher: AES-256-GCM (NIST SP 800-38D authenticated encryption with 128-bit auth tag)
 * - Key Derivation: HKDF-SHA256 (RFC 5869) with domain separation for encryption vs blind-index keys
 * - Nonce: 96-bit (12-byte) cryptographically secure random IV per encryption call
 * - Format: `enc:v1:<iv_base64>:<authTag_base64>:<ciphertext_base64>`
 */

const ENVELOPE_PREFIX = 'enc:v1:';
const IV_BYTES = 12;
const AUTH_TAG_BYTES = 16;

function getMasterKeyMaterial(): Buffer {
  const explicitKey = String(process.env.DATA_ENCRYPTION_KEY || '').trim();
  if (explicitKey) {
    return Buffer.from(explicitKey, 'utf8');
  }
  const fallback = [
    process.env.JWT_SECRET || 'giriraj_dev_jwt_secret_change_in_production',
    process.env.COMMERCE_JWT_SECRET || 'giriraj_commerce_jwt_secret_change_in_production',
  ].join('::');
  return Buffer.from(fallback, 'utf8');
}

function deriveKey(info: string): Buffer {
  const ikm = getMasterKeyMaterial();
  const salt = crypto.createHash('sha256').update('giriraj-city-garments-kdf-salt-v1').digest();
  return Buffer.from(crypto.hkdfSync('sha256', ikm, salt, Buffer.from(info, 'utf8'), 32));
}

export function isEncryptedEnvelope(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith(ENVELOPE_PREFIX);
}

/**
 * Encrypts a UTF-8 string using AES-256-GCM with optional Additional Authenticated Data (AAD).
 */
export function encryptString(plaintext: string, aadContext = 'gcg-field'): string {
  const str = String(plaintext ?? '');
  if (!str) return '';
  if (isEncryptedEnvelope(str)) return str;

  const key = deriveKey('gcg-aes256gcm-enc-v1');
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv, { authTagLength: AUTH_TAG_BYTES });
  if (aadContext) {
    cipher.setAAD(Buffer.from(aadContext, 'utf8'));
  }
  const ciphertext = Buffer.concat([cipher.update(str, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${ENVELOPE_PREFIX}${iv.toString('base64')}:${authTag.toString('base64')}:${ciphertext.toString('base64')}`;
}

/**
 * Decrypts an `enc:v1:...` AES-256-GCM envelope. Transparently returns legacy plaintext values untouched.
 * Throws if an encrypted envelope has been tampered with or has an invalid authentication tag.
 */
export function decryptString(stored: string, aadContext = 'gcg-field'): string {
  const str = String(stored ?? '');
  if (!str) return '';
  if (!isEncryptedEnvelope(str)) return str;

  const body = str.slice(ENVELOPE_PREFIX.length);
  const parts = body.split(':');
  if (parts.length !== 3) {
    throw new Error('Invalid encrypted envelope format.');
  }
  const [ivB64, tagB64, ctB64] = parts;
  const iv = Buffer.from(ivB64, 'base64');
  const authTag = Buffer.from(tagB64, 'base64');
  const ciphertext = Buffer.from(ctB64, 'base64');
  if (iv.length !== IV_BYTES || authTag.length !== AUTH_TAG_BYTES) {
    throw new Error('Invalid IV or authentication tag length.');
  }

  const key = deriveKey('gcg-aes256gcm-enc-v1');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv, { authTagLength: AUTH_TAG_BYTES });
  if (aadContext) {
    decipher.setAAD(Buffer.from(aadContext, 'utf8'));
  }
  decipher.setAuthTag(authTag);
  const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return plaintext.toString('utf8');
}

export function encryptJson<T>(data: T, aadContext = 'gcg-json'): string {
  return encryptString(JSON.stringify(data), aadContext);
}

export function decryptJson<T>(stored: string, aadContext = 'gcg-json'): T {
  const raw = decryptString(stored, aadContext);
  return JSON.parse(raw) as T;
}

/**
 * Deterministic keyed HMAC-SHA256 blind index for searching encrypted PII without storing plaintext.
 */
export function blindIndex(value: string, domain = 'pii'): string {
  const key = deriveKey(`gcg-hmac-index-v1:${domain}`);
  return crypto.createHmac('sha256', key).update(String(value || '').trim().toLowerCase()).digest('hex');
}

/**
 * Constant-time string comparison to prevent timing side-channel leaks.
 */
export function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(String(a ?? ''), 'utf8');
  const bufB = Buffer.from(String(b ?? ''), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
