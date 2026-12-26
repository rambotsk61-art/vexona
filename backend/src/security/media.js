import crypto from 'node:crypto';
import path from 'node:path';
import { constantTimeEqual } from './crypto.js';

const ALLOWED_EXT = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp']);
const ALLOWED_MIME = new Set(['image/png', 'image/jpeg', 'image/gif', 'image/webp']);

const FORMAT_MIME = {
  PNG: 'image/png',
  JPEG: 'image/jpeg',
  GIF: 'image/gif',
  WebP: 'image/webp',
};

export function detectImageSignature(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return null;
  const hex = buf.subarray(0, 12).toString('hex');
  if (hex.startsWith('89504e470d0a1a0a')) return 'PNG';
  if (hex.startsWith('ffd8ff')) return 'JPEG';
  if (hex.startsWith('474946383761') || hex.startsWith('474946383961')) return 'GIF';
  if (hex.startsWith('52494646') && hex.slice(16, 24) === '57454250') return 'WebP';
  return null;
}

export function validateFilename(rawName) {
  const name = String(rawName ?? '');
  if (!name || name.includes('\0') || name.includes('..') || name.includes('/') || name.includes('\\')) {
    return { ok: false, reason: 'invalid_filename' };
  }
  const base = path.basename(name);
  const parts = base.toLowerCase().split('.');
  if (parts.length < 2) return { ok: false, reason: 'missing_extension' };
  const ext = '.' + parts[parts.length - 1];
  if (!ALLOWED_EXT.has(ext)) return { ok: false, reason: 'disallowed_extension' };
  // Block suspicious double extensions like evil.php.png or shell.svg.jpg
  const dangerous = new Set(['php', 'html', 'htm', 'svg', 'js', 'exe', 'sh', 'bat', 'ps1', 'jsp']);
  if (parts.slice(0, -1).some(p => dangerous.has(p))) {
    return { ok: false, reason: 'double_extension_blocked' };
  }
  return { ok: true, ext };
}

/**
 * Validate media buffer against size limits, extension/MIME allowlist, magic bytes,
 * and a pluggable malware scanner hook (e.g., ClamAV/ICAP in production).
 */
export async function validateMediaUpload({ filename, mimeType, buffer, maxBytes = 5 * 1024 * 1024, scanBuffer = null }) {
  const fnCheck = validateFilename(filename);
  if (!fnCheck.ok) return fnCheck;

  const mime = String(mimeType ?? '').toLowerCase();
  if (!ALLOWED_MIME.has(mime)) return { ok: false, reason: 'disallowed_mime' };

  if (!Buffer.isBuffer(buffer) || buffer.length === 0) return { ok: false, reason: 'empty_file' };
  if (buffer.length > maxBytes) return { ok: false, reason: 'file_too_large' };

  const format = detectImageSignature(buffer);
  if (!format) return { ok: false, reason: 'invalid_file_signature' };
  if (FORMAT_MIME[format] !== mime) return { ok: false, reason: 'mime_signature_mismatch' };

  // Basic script/HTML polyglot sniff
  const head = buffer.subarray(0, Math.min(256, buffer.length)).toString('utf8').toLowerCase();
  if (head.includes('<script') || head.includes('<svg') || head.includes('<?php')) {
    return { ok: false, reason: 'active_content_detected' };
  }

  // Pluggable malware scanner (ClamAV / ICAP in production)
  if (typeof scanBuffer === 'function') {
    const scanRes = await scanBuffer(buffer);
    if (!scanRes?.clean) return { ok: false, reason: 'malware_detected' };
  }

  return { ok: true, format, mime: FORMAT_MIME[format], size: buffer.length };
}

/* Short-lived HMAC-signed private media download URLs */
export function createSignedMediaUrl({ mediaId, userId, ttlSec = 300, secret }) {
  const exp = Math.floor(Date.now() / 1000) + ttlSec;
  const payload = `${mediaId}:${userId}:${exp}`;
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return {
    mediaId,
    exp,
    url: `/api/v1/media/download?id=${encodeURIComponent(mediaId)}&uid=${encodeURIComponent(userId)}&exp=${exp}&sig=${encodeURIComponent(sig)}`,
  };
}

export function verifySignedMediaUrl({ mediaId, userId, exp, sig, requestUserId, secret }) {
  if (!mediaId || !userId || !exp || !sig) return { ok: false, reason: 'missing_params' };
  if (requestUserId && requestUserId !== userId) return { ok: false, reason: 'user_mismatch' };
  const expNum = Number(exp);
  if (!Number.isFinite(expNum) || Math.floor(Date.now() / 1000) >= expNum) {
    return { ok: false, reason: 'url_expired' };
  }
  const expected = crypto.createHmac('sha256', secret).update(`${mediaId}:${userId}:${expNum}`).digest('base64url');
  if (!constantTimeEqual(sig, expected)) return { ok: false, reason: 'invalid_signature' };
  return { ok: true };
}
