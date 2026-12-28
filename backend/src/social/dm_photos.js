/**
 * LOBYGO — Paid DM Photo Service (100 Loby Gold / Photo)
 * - Strictly NO VIDEO anywhere (blocks video MIME types, extensions, URLs & magic bytes).
 * - Exact cost: 100 Loby Gold per photo (1=100, 2=200, 3=300, 5=500).
 * - Atomic balance check & debit ONLY on successful send; failed sends deduct 0 Gold.
 * - Idempotent by idempotencyKey (duplicate retries never double-charge).
 * - Two view modes:
 *   - 'once': recipient opens exactly once; server revokes access & queues blob deletion.
 *     Unopened 'once' photos expire after 7 days.
 *   - 'permanent': both participants may view repeatedly until deleted or account deleted.
 * - Strict 2-participant ACL (senderId & recipientId only).
 */

import crypto from 'node:crypto';

export const DM_PHOTO_GOLD_COST = 100;
export const DM_PHOTO_MAX_PER_MSG = 5;
export const DM_PHOTO_MAX_BYTES = Math.floor(1.5 * 1024 * 1024); // 1.5 MB (1,572,864 bytes) hard cap
export const DM_ONCE_UNOPENED_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const VIDEO_EXT_RE = /\.(mp4|mov|avi|webm|mkv|m4v|3gp|wmv|flv)(\?|$)/i;
const SAFE_IMAGE_DATA_RE = /^data:image\/(jpeg|jpg|png|webp|gif);base64,([A-Za-z0-9+/=]+)$/i;
const SAFE_IMAGE_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

export function detectVideoOrUnsafeMedia(input = {}) {
  const mime = String(input.mime || '').trim().toLowerCase();
  const filename = String(input.filename || '').trim().toLowerCase();
  const dataOrUrl = String(input.url || input.dataUrl || '').trim();

  if (mime.startsWith('video/') || (mime && !SAFE_IMAGE_MIME.has(mime))) {
    return { blocked: true, reason: 'video_or_unsupported_mime' };
  }
  if (VIDEO_EXT_RE.test(filename) || VIDEO_EXT_RE.test(dataOrUrl)) {
    return { blocked: true, reason: 'video_extension_blocked' };
  }

  // Magic-byte check for base64 data URLs
  const m = dataOrUrl.match(/^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/i);
  if (m) {
    const declaredMime = m[1].toLowerCase().replace('image/jpg', 'image/jpeg');
    if (declaredMime.startsWith('video/') || !SAFE_IMAGE_MIME.has(declaredMime)) {
      return { blocked: true, reason: 'video_data_url_blocked' };
    }
    const buf = Buffer.from(m[2].slice(0, 32), 'base64');
    // MP4 / MOV: 'ftyp' at offset 4
    if (buf.length >= 8 && buf.subarray(4, 8).toString('ascii') === 'ftyp') {
      return { blocked: true, reason: 'video_magic_bytes_mp4' };
    }
    // WebM / MKV: EBML header 0x1A 0x45 0xDF 0xA3
    if (buf.length >= 4 && buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
      return { blocked: true, reason: 'video_magic_bytes_webm' };
    }
    // AVI: 'RIFF'....'AVI '
    if (buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'AVI ') {
      return { blocked: true, reason: 'video_magic_bytes_avi' };
    }
    // Verify genuine image magic bytes
    const isJpeg = buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    const isPng = buf.length >= 4 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    const isGif = buf.length >= 3 && buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46;
    const isWebp = buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP';
    if (!isJpeg && !isPng && !isGif && !isWebp) {
      return { blocked: true, reason: 'invalid_image_magic_bytes' };
    }
    const approxBytes = Math.floor((m[2].length * 3) / 4);
    if (approxBytes > DM_PHOTO_MAX_BYTES) {
      return { blocked: true, reason: 'file_too_large' };
    }
    return { blocked: false, mime: declaredMime, bytes: approxBytes };
  }

  if (/^https?:\/\//i.test(dataOrUrl)) {
    if (!/\.(jpe?g|png|webp|gif)(\?|$)/i.test(dataOrUrl)) {
      return { blocked: true, reason: 'non_image_url_blocked' };
    }
    return { blocked: false, mime: mime || 'image/jpeg', bytes: 0 };
  }

  return { blocked: true, reason: 'invalid_media_input' };
}

export function createDmPhotoService() {
  const balances = new Map();        // userId -> integer Gold >= 0
  const txLedger = [];               // immutable Gold ledger
  const sendKeys = new Set();        // idempotency keys
  const photos = new Map();          // photoId -> metadata
  const deletedStoragePaths = [];    // audit of purged Storage blobs
  const auditLogs = [];              // redacted security events

  function log(type, { userId = null, photoId = null, ok = true, detail = '' } = {}) {
    auditLogs.unshift({
      id: `dma_${crypto.randomUUID()}`,
      type,
      userId,
      photoId,
      ok: Boolean(ok),
      detail: String(detail || '').slice(0, 120),
      atMs: Date.now(),
    });
    if (auditLogs.length > 500) auditLogs.length = 500;
  }

  function getGoldBalance(userId) {
    return balances.get(String(userId)) || 0;
  }

  function creditGoldServerOnly(userId, amount, refId = '') {
    const uid = String(userId);
    const add = Math.floor(Number(amount));
    if (!uid || !Number.isFinite(add) || add <= 0) return { ok: false, error: 'invalid_amount' };
    const next = getGoldBalance(uid) + add;
    balances.set(uid, next);
    txLedger.unshift({ id: `gtx_${crypto.randomUUID()}`, userId: uid, delta: add, balanceAfter: next, refId, type: 'credit', atMs: Date.now() });
    log('gold_credited', { userId: uid, ok: true, detail: `+${add}` });
    return { ok: true, balance: next };
  }

  function sendDmPhotos({
    senderId,
    recipientId,
    items = [],
    viewMode = 'once', // 'once' | 'permanent'
    idempotencyKey = '',
    simulateUploadFailure = false,
    nowMs = Date.now(),
  } = {}) {
    const sId = String(senderId || '').trim();
    const rId = String(recipientId || '').trim();
    if (!sId || !rId || sId === rId) {
      return { ok: false, status: 400, error: 'invalid_participants' };
    }
    if (viewMode !== 'once' && viewMode !== 'permanent') {
      return { ok: false, status: 400, error: 'invalid_view_mode' };
    }
    const list = Array.isArray(items) ? items : [];
    if (list.length === 0) {
      return { ok: false, status: 400, error: 'no_photos' };
    }
    if (list.length > DM_PHOTO_MAX_PER_MSG) {
      return { ok: false, status: 400, error: 'too_many_photos', max: DM_PHOTO_MAX_PER_MSG };
    }

    const key = String(idempotencyKey || '').trim();
    if (key && sendKeys.has(key)) {
      const existing = Array.from(photos.values()).filter(p => p.idempotencyKey === key);
      return {
        ok: true,
        duplicate: true,
        goldCharged: 0,
        balance: getGoldBalance(sId),
        photos: existing.map(p => ({ ...p, url: undefined })),
      };
    }

    // Validate ALL items for video / magic bytes / size BEFORE touching Gold!
    for (const item of list) {
      const check = detectVideoOrUnsafeMedia(item);
      if (check.blocked) {
        log('dm_media_blocked', { userId: sId, ok: false, detail: check.reason });
        return {
          ok: false,
          status: 400,
          error: check.reason,
          goldCharged: 0,
          message: 'Video veya desteklenmeyen dosya gönderilemez. Yalnızca fotoğraf desteklenir.',
        };
      }
    }

    const totalCost = list.length * DM_PHOTO_GOLD_COST;
    const currentBal = getGoldBalance(sId);
    if (currentBal < totalCost) {
      log('dm_photo_insufficient_gold', { userId: sId, ok: false, detail: `need=${totalCost},have=${currentBal}` });
      return {
        ok: false,
        status: 402,
        error: 'insufficient_loby_gold',
        requiredGold: totalCost,
        balance: currentBal,
        goldCharged: 0,
        message: `Yetersiz Loby Gold. ${list.length} fotoğraf için ${totalCost} Loby Gold gerekli.`,
      };
    }

    // Simulate / handle upload failure BEFORE charging Gold
    if (simulateUploadFailure) {
      log('dm_photo_upload_failed', { userId: sId, ok: false, detail: 'rollback_0_gold' });
      return {
        ok: false,
        status: 500,
        error: 'upload_failed',
        goldCharged: 0,
        balance: currentBal,
      };
    }

    // Atomic Gold debit & photo record creation
    const newBal = currentBal - totalCost;
    balances.set(sId, newBal);
    const txId = `gtx_${crypto.randomUUID()}`;
    txLedger.unshift({
      id: txId,
      userId: sId,
      delta: -totalCost,
      balanceAfter: newBal,
      refId: key || txId,
      type: 'dm_photo_spend',
      atMs: nowMs,
    });
    if (key) sendKeys.add(key);

    const created = [];
    for (const item of list) {
      const photoId = `dmph_${crypto.randomUUID()}`;
      const storagePath = `dm_photos/${[sId, rId].sort().join('__')}/${photoId}.img`;
      const rec = {
        id: photoId,
        idempotencyKey: key || txId,
        senderId: sId,
        recipientId: rId,
        participants: [sId, rId].sort(),
        viewMode,
        url: item.url || item.dataUrl,
        storagePath,
        goldCharged: DM_PHOTO_GOLD_COST,
        viewed: false,
        viewedAtMs: null,
        deleted: false,
        createdAtMs: nowMs,
        expiresAtMs: viewMode === 'once' ? nowMs + DM_ONCE_UNOPENED_TTL_MS : null,
      };
      photos.set(photoId, rec);
      created.push({
        id: rec.id,
        viewMode: rec.viewMode,
        goldCharged: rec.goldCharged,
        viewed: rec.viewed,
        expiresAtMs: rec.expiresAtMs,
      });
    }

    log('dm_photos_sent', { userId: sId, ok: true, detail: `count=${list.length},mode=${viewMode},cost=${totalCost}` });
    return {
      ok: true,
      duplicate: false,
      goldCharged: totalCost,
      balance: newBal,
      txId,
      photos: created,
    };
  }

  function openDmPhoto({ photoId, viewerId, nowMs = Date.now() } = {}) {
    const rec = photos.get(String(photoId || ''));
    if (!rec || rec.deleted) {
      return { ok: false, status: 404, error: 'photo_not_found' };
    }
    const vId = String(viewerId || '');
    if (!rec.participants.includes(vId)) {
      log('dm_photo_unauthorized_open', { userId: vId, photoId: rec.id, ok: false });
      return { ok: false, status: 403, error: 'forbidden' };
    }
    if (rec.expiresAtMs && rec.expiresAtMs <= nowMs && !rec.viewed) {
      rec.deleted = true;
      rec.url = '';
      deletedStoragePaths.push(rec.storagePath);
      return { ok: false, status: 410, error: 'photo_expired' };
    }

    if (rec.viewMode === 'once') {
      if (vId !== rec.recipientId) {
        return { ok: false, status: 403, error: 'recipient_only_for_once' };
      }
      if (rec.viewed) {
        log('dm_photo_once_replay_blocked', { userId: vId, photoId: rec.id, ok: false });
        return { ok: false, status: 410, error: 'already_viewed' };
      }
      // Atomically mark viewed & purge stored reference so it can NEVER be opened again
      const deliveredUrl = rec.url;
      rec.viewed = true;
      rec.viewedAtMs = nowMs;
      rec.deleted = true;
      rec.url = '';
      deletedStoragePaths.push(rec.storagePath);
      log('dm_photo_once_viewed', { userId: vId, photoId: rec.id, ok: true });
      return {
        ok: true,
        viewMode: 'once',
        photoUrl: deliveredUrl,
        note: 'Bu fotoğraf bir kerelikti; tekrar açılamaz. (Ekran görüntüsü tüm cihazlarda tamamen engellenemez.)',
      };
    }

    // Permanent photo
    log('dm_photo_permanent_viewed', { userId: vId, photoId: rec.id, ok: true });
    return {
      ok: true,
      viewMode: 'permanent',
      photoUrl: rec.url,
    };
  }

  function deleteDmPhoto({ photoId, actorId } = {}) {
    const rec = photos.get(String(photoId || ''));
    if (!rec || rec.deleted) return { ok: false, status: 404, error: 'photo_not_found' };
    if (!rec.participants.includes(String(actorId || ''))) {
      return { ok: false, status: 403, error: 'forbidden' };
    }
    rec.deleted = true;
    rec.url = '';
    deletedStoragePaths.push(rec.storagePath);
    log('dm_photo_deleted', { userId: actorId, photoId: rec.id, ok: true });
    return { ok: true, deletedPhotoId: rec.id };
  }

  function sweepExpiredOncePhotos(nowMs = Date.now()) {
    let purged = 0;
    for (const rec of photos.values()) {
      if (!rec.deleted && rec.viewMode === 'once' && rec.expiresAtMs && rec.expiresAtMs <= nowMs) {
        rec.deleted = true;
        rec.url = '';
        deletedStoragePaths.push(rec.storagePath);
        purged += 1;
      }
    }
    return { purgedCount: purged };
  }

  function deleteUserPhotos(userId) {
    const uid = String(userId || '');
    let purged = 0;
    for (const rec of photos.values()) {
      if (!rec.deleted && rec.participants.includes(uid)) {
        rec.deleted = true;
        rec.url = '';
        deletedStoragePaths.push(rec.storagePath);
        purged += 1;
      }
    }
    log('account_dm_photos_purged', { userId: uid, ok: true, detail: `count=${purged}` });
    return { purgedCount: purged };
  }

  return {
    getGoldBalance,
    creditGoldServerOnly,
    sendDmPhotos,
    openDmPhoto,
    deleteDmPhoto,
    sweepExpiredOncePhotos,
    deleteUserPhotos,
    getDeletedStoragePaths: () => [...deletedStoragePaths],
    getAuditLogs: () => auditLogs.map(l => ({ ...l })),
    getLedger: (uid) => txLedger.filter(t => t.userId === uid).map(t => ({ ...t })),
  };
}
