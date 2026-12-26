import crypto from 'node:crypto';
import { sha256Hex, constantTimeEqual } from './crypto.js';

const SENSITIVE_KEYS = new Set([
  'password', 'passwordhash', 'pass', 'token', 'accesstoken', 'refreshtoken',
  'authorization', 'cookie', 'set-cookie', 'secret', 'totpsecret', 'mfa',
  'privatekey', 'encryptionkey', 'ciphertext', 'messagebody', 'body', 'content',
]);

export function redactSensitive(value, depth = 0) {
  if (depth > 5 || value == null) return value;
  if (Array.isArray(value)) return value.map(v => redactSensitive(v, depth + 1));
  if (typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (SENSITIVE_KEYS.has(k.toLowerCase())) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = redactSensitive(v, depth + 1);
      }
    }
    return out;
  }
  return value;
}

/**
 * Append-only SHA-256 hash-chained audit logger.
 * Never logs passwords, tokens, encryption keys, or private message contents.
 */
export class AuditLogger {
  constructor() {
    this.entries = [];
  }

  log({ eventType, severity = 'INFO', actorId = null, targetId = null, ip = null, meta = {} }) {
    const prevHash = this.entries.length ? this.entries[this.entries.length - 1].hash : 'GENESIS';
    const entry = {
      id: crypto.randomUUID(),
      ts: new Date().toISOString(),
      eventType: String(eventType || 'EVENT').slice(0, 64),
      severity: String(severity).slice(0, 16),
      actorId: actorId ? String(actorId).slice(0, 64) : null,
      targetId: targetId ? String(targetId).slice(0, 64) : null,
      ipHash: ip ? sha256Hex(String(ip)).slice(0, 16) : null,
      meta: redactSensitive(meta),
      prevHash,
    };
    entry.hash = sha256Hex(JSON.stringify(entry));
    this.entries.push(entry);
    return entry;
  }

  verifyChain() {
    let expectedPrev = 'GENESIS';
    for (let i = 0; i < this.entries.length; i++) {
      const entry = this.entries[i];
      if (entry.prevHash !== expectedPrev) {
        return { valid: false, brokenAtIndex: i, reason: 'prev_hash_mismatch' };
      }
      const { hash, ...rest } = entry;
      const computed = sha256Hex(JSON.stringify(rest));
      if (!constantTimeEqual(computed, hash)) {
        return { valid: false, brokenAtIndex: i, reason: 'entry_hash_mismatch' };
      }
      expectedPrev = hash;
    }
    return { valid: true, count: this.entries.length };
  }

  listRecent(limit = 50) {
    return this.entries.slice(-Math.min(limit, 200)).reverse();
  }
}
