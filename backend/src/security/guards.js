/**
 * HTTP guards: rate limiting, strict security headers, CORS allowlist,
 * prototype-pollution-safe JSON parsing, and IDOR/BOLA authorization checks.
 */

export class SlidingWindowRateLimiter {
  constructor() {
    this.buckets = new Map();
  }

  check(key, { max = 20, windowMs = 60_000 } = {}) {
    const now = Date.now();
    const list = (this.buckets.get(key) || []).filter(ts => now - ts < windowMs);
    if (list.length >= max) {
      const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - list[0])) / 1000));
      return { allowed: false, retryAfterSec, remaining: 0 };
    }
    list.push(now);
    this.buckets.set(key, list);
    return { allowed: true, retryAfterSec: 0, remaining: max - list.length };
  }
}

export function applySecurityHeaders(res, origin, allowedOrigins = []) {
  res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), geolocation=(), microphone=(self)');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'; base-uri 'none'");
  res.setHeader('Cache-Control', 'no-store');

  if (origin && allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
  }
}

export function safeJsonParse(raw) {
  return JSON.parse(raw, (key, value) => {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') return undefined;
    return value;
  });
}

export async function readJsonBody(req, maxBytes = 64 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', chunk => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(Object.assign(new Error('Payload too large'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(safeJsonParse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(Object.assign(new Error('Invalid JSON'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

export function assertParticipant(conversation, userId) {
  return Boolean(conversation && Array.isArray(conversation.participants) && conversation.participants.includes(userId));
}

export function assertMediaAccess(mediaItem, userId) {
  if (!mediaItem) return false;
  return mediaItem.ownerId === userId || (Array.isArray(mediaItem.allowedUserIds) && mediaItem.allowedUserIds.includes(userId));
}

export function assertRole(user, requiredRole) {
  if (!user) return false;
  if (requiredRole === 'admin') return user.role === 'admin';
  if (requiredRole === 'moderator') return user.role === 'admin' || user.role === 'moderator';
  return true;
}
