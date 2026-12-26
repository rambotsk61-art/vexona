import crypto from 'node:crypto';

/**
 * Cryptographic primitives (NIST SP 800-63B / OWASP ASVS 5.0.0).
 *
 * Honesty note:
 * - Password hashing prefers `argon2` (Argon2id: m=65536, t=3, p=1) when the optional
 *   `argon2` package is installed in production.
 * - In offline/zero-dependency environments, it falls back to Node's native OpenSSL
 *   `scrypt` (N=32768, r=8, p=1, 64-byte key, 16-byte CSPRNG salt).
 *   Stored hashes are self-describing (`$argon2id$...` vs `$scrypt$...`) so accounts
 *   migrate transparently on login.
 */

let optionalArgon2 = null;
try {
  optionalArgon2 = (await import('argon2')).default;
} catch {
  optionalArgon2 = null;
}

const SCRYPT_PARAMS = { N: 32768, r: 8, p: 1, keylen: 64, maxmem: 128 * 1024 * 1024 };

export function passwordAlgorithm() {
  return optionalArgon2 ? 'argon2id' : 'scrypt-fallback';
}

export function validatePasswordPolicy(pw) {
  const s = String(pw ?? '');
  const issues = [];
  if (s.length < 12) issues.push('At least 12 characters');
  if (s.length > 128) issues.push('At most 128 characters');
  if (!/[A-ZÇĞİÖŞÜ]/.test(s)) issues.push('At least 1 uppercase letter');
  if (!/[a-zçğıöşü]/.test(s)) issues.push('At least 1 lowercase letter');
  if (!/[0-9]/.test(s)) issues.push('At least 1 digit');
  if (!/[^A-Za-z0-9ÇĞİÖŞÜçğıöşü]/.test(s)) issues.push('At least 1 special character');
  return { ok: issues.length === 0, issues };
}

export function constantTimeEqual(a, b) {
  const bufA = Buffer.isBuffer(a) ? a : Buffer.from(String(a ?? ''), 'utf8');
  const bufB = Buffer.isBuffer(b) ? b : Buffer.from(String(b ?? ''), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function sha256Hex(input) {
  return crypto.createHash('sha256').update(input).digest('hex');
}

export function randomToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('base64url');
}

export async function hashPassword(password) {
  if (optionalArgon2) {
    return optionalArgon2.hash(password, {
      type: optionalArgon2.argon2id,
      memoryCost: 65536, // 64 MiB
      timeCost: 3,
      parallelism: 1,
    });
  }
  const salt = crypto.randomBytes(16);
  const derived = await new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, SCRYPT_PARAMS.keylen, {
      N: SCRYPT_PARAMS.N, r: SCRYPT_PARAMS.r, p: SCRYPT_PARAMS.p, maxmem: SCRYPT_PARAMS.maxmem,
    }, (err, key) => (err ? reject(err) : resolve(key)));
  });
  return `$scrypt$N=${SCRYPT_PARAMS.N},r=${SCRYPT_PARAMS.r},p=${SCRYPT_PARAMS.p}$${salt.toString('base64url')}$${derived.toString('base64url')}`;
}

export async function verifyPassword(password, storedHash) {
  if (typeof storedHash !== 'string' || !storedHash) return false;
  if (storedHash.startsWith('$argon2id$')) {
    if (!optionalArgon2) return false;
    return optionalArgon2.verify(storedHash, password);
  }
  if (!storedHash.startsWith('$scrypt$')) return false;
  const parts = storedHash.split('$'); // ['', 'scrypt', params, salt, hash]
  if (parts.length !== 5) return false;
  const params = Object.fromEntries(parts[2].split(',').map(kv => {
    const [k, v] = kv.split('=');
    return [k, Number(v)];
  }));
  const salt = Buffer.from(parts[3], 'base64url');
  const expected = Buffer.from(parts[4], 'base64url');
  const derived = await new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, expected.length, {
      N: params.N || SCRYPT_PARAMS.N,
      r: params.r || SCRYPT_PARAMS.r,
      p: params.p || SCRYPT_PARAMS.p,
      maxmem: SCRYPT_PARAMS.maxmem,
    }, (err, key) => (err ? reject(err) : resolve(key)));
  });
  return constantTimeEqual(derived, expected);
}

/* Data-at-rest envelope encryption: AES-256-GCM (authenticated encryption) */
export function encryptAtRest(plaintext, keyBuf, aad = '') {
  if (!Buffer.isBuffer(keyBuf) || keyBuf.length !== 32) {
    throw new Error('AES-256-GCM requires a 32-byte key');
  }
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', keyBuf, iv);
  if (aad) cipher.setAAD(Buffer.from(aad, 'utf8'));
  const ct = Buffer.concat([cipher.update(String(plaintext), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${tag.toString('base64url')}.${ct.toString('base64url')}`;
}

export function decryptAtRest(envelope, keyBuf, aad = '') {
  const parts = String(envelope ?? '').split('.');
  if (parts.length !== 3) throw new Error('Invalid ciphertext envelope');
  const [ivB64, tagB64, ctB64] = parts;
  const iv = Buffer.from(ivB64, 'base64url');
  const tag = Buffer.from(tagB64, 'base64url');
  const ct = Buffer.from(ctB64, 'base64url');
  const decipher = crypto.createDecipheriv('aes-256-gcm', keyBuf, iv);
  if (aad) decipher.setAAD(Buffer.from(aad, 'utf8'));
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ct), decipher.final()]).toString('utf8');
}

/* Short-lived JWT (strict HS256 pinning, rejects alg:none, checks iss/aud/exp) */
function b64uJson(obj) {
  return Buffer.from(JSON.stringify(obj)).toString('base64url');
}

export function signAccessToken(payload, secret, { issuer, audience, ttlSec }) {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: 'HS256', typ: 'JWT' };
  const body = {
    ...payload,
    iss: issuer,
    aud: audience,
    iat: now,
    exp: now + ttlSec,
    jti: crypto.randomUUID(),
  };
  const signingInput = `${b64uJson(header)}.${b64uJson(body)}`;
  const sig = crypto.createHmac('sha256', secret).update(signingInput).digest('base64url');
  return `${signingInput}.${sig}`;
}

export function verifyAccessToken(token, secret, { issuer, audience }) {
  if (typeof token !== 'string') return { ok: false, error: 'missing_token' };
  const parts = token.split('.');
  if (parts.length !== 3) return { ok: false, error: 'malformed_token' };
  const [hB64, pB64, sB64] = parts;
  let header, body;
  try {
    header = JSON.parse(Buffer.from(hB64, 'base64url').toString('utf8'));
    body = JSON.parse(Buffer.from(pB64, 'base64url').toString('utf8'));
  } catch {
    return { ok: false, error: 'invalid_json' };
  }
  if (header.alg !== 'HS256' || header.typ !== 'JWT') {
    return { ok: false, error: 'disallowed_alg' };
  }
  const expectedSig = crypto.createHmac('sha256', secret).update(`${hB64}.${pB64}`).digest('base64url');
  if (!constantTimeEqual(sB64, expectedSig)) {
    return { ok: false, error: 'invalid_signature' };
  }
  const now = Math.floor(Date.now() / 1000);
  if (typeof body.exp !== 'number' || now >= body.exp) {
    return { ok: false, error: 'token_expired' };
  }
  if (issuer && body.iss !== issuer) return { ok: false, error: 'invalid_issuer' };
  if (audience && body.aud !== audience) return { ok: false, error: 'invalid_audience' };
  return { ok: true, payload: body };
}

/* RFC 6238 TOTP MFA (6-digit, 30s step, HMAC-SHA1, replay-resistant via usedSteps set) */
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Encode(buf) {
  let bits = 0, value = 0, out = '';
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(str) {
  const clean = String(str ?? '').toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0, value = 0;
  const out = [];
  for (const ch of clean) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export function generateTotpSecret() {
  return base32Encode(crypto.randomBytes(20)); // 160-bit secret
}

export function computeTotpCode(secretBase32, timestampMs = Date.now(), stepSec = 30) {
  const key = base32Decode(secretBase32);
  const counter = Math.floor(timestampMs / 1000 / stepSec);
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const digest = crypto.createHmac('sha1', key).update(msg).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const code = (
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff)
  ) % 1_000_000;
  return String(code).padStart(6, '0');
}

export function verifyTotp(secretBase32, token, { usedSteps, timestampMs = Date.now(), window = 1, stepSec = 30 } = {}) {
  const clean = String(token ?? '').trim();
  if (!/^\d{6}$/.test(clean)) return { ok: false, error: 'invalid_format' };
  const currentStep = Math.floor(timestampMs / 1000 / stepSec);
  for (let delta = -window; delta <= window; delta++) {
    const step = currentStep + delta;
    if (usedSteps && usedSteps.has(step)) continue;
    const expected = computeTotpCode(secretBase32, step * stepSec * 1000, stepSec);
    if (constantTimeEqual(clean, expected)) {
      if (usedSteps) usedSteps.add(step);
      return { ok: true, step };
    }
  }
  return { ok: false, error: 'invalid_or_replayed_code' };
}
