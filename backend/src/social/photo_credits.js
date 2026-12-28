'use strict';

/**
 * LOBIYOGO — Feed Post & Permanent Photo Credit Service
 * - Text posts: 100% free & unlimited.
 * - Photo posts: 50 TRY = 5 permanent (never-expiring) photo credits.
 * - 1..5 photos per post; 1 credit deducted atomically per photo on success.
 * - Each photo expires independently after exactly 30 days (text stays!).
 * - Removing expired photos NEVER refunds or removes unused credits.
 */

export const PHOTO_CREDIT_PACK = Object.freeze({
  id: 'photo_pack_5',
  label: '5 Fotoğraf Paylaşım Paketi',
  credits: 5,
  tryMinor: 5000, // 50.00 TRY
  priceTry: 50,
  currency: 'TRY',
  expires: false,
});

export const MAX_PHOTOS_PER_POST = 5;
export const PHOTO_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days exact

export function isSafeImageRef(src) {
  if (typeof src !== 'string') return false;
  const s = src.trim();
  if (!s) return false;
  if (/^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(s)) return true;
  if (/^https:\/\/[^\s"'<>]+$/i.test(s) && !/\.(mp4|webm|mov|avi|mkv)(\?|$)/i.test(s)) return true;
  if (/^assets\/[a-zA-Z0-9_./-]+\.(png|jpe?g|webp|gif)$/i.test(s) && !s.includes('..')) return true;
  return false;
}

export function createPhotoCreditService({ autoScheduleMs = 0 } = {}) {
  const wallets = new Map();       // userId -> { balance, totalPurchased, totalUsed, updatedAtMs }
  const ledger = [];               // immutable ledger entries
  const paymentRefs = new Set();   // idempotency keys for purchases
  const publishRefs = new Set();   // idempotency keys for publishes
  const posts = new Map();         // postId -> post object
  const removedPhotoIds = new Set();
  let seq = 1;
  let scheduler = null;

  function ensureWallet(userId) {
    const uid = String(userId || '').trim();
    if (!uid) throw new Error('userId_required');
    let w = wallets.get(uid);
    if (!w) {
      w = {
        userId: uid,
        balance: 0,
        totalPurchased: 0,
        totalUsed: 0,
        expiresAt: null, // Credits NEVER expire
        updatedAtMs: Date.now(),
      };
      wallets.set(uid, w);
    }
    return w;
  }

  function getWallet(userId) {
    const w = ensureWallet(userId);
    return { ...w };
  }

  function getLedger(userId) {
    const uid = String(userId || '').trim();
    return ledger.filter(e => e.userId === uid).map(e => ({ ...e }));
  }

  function pushLedger(entry) {
    const rec = {
      id: `pcl_${seq++}_${Date.now()}`,
      ...entry,
      createdAtMs: entry.createdAtMs || Date.now(),
    };
    ledger.unshift(rec);
    return rec;
  }

  /**
   * Server-side verified purchase of 5 permanent photo credits for 50 TRY.
   * Failed/canceled payments grant 0 credits. Duplicate keys never double-credit.
   */
  function purchasePhotoPack({
    userId,
    paymentStatus,
    paymentRef,
    idempotencyKey,
    amountMinor = PHOTO_CREDIT_PACK.tryMinor,
    currency = 'TRY',
    nowMs = Date.now(),
  } = {}) {
    const uid = String(userId || '').trim();
    if (!uid) return { ok: false, status: 400, error: 'userId_required' };

    const normStatus = String(paymentStatus || '').toLowerCase();
    if (normStatus !== 'succeeded' && normStatus !== 'paid') {
      return {
        ok: false,
        status: 402,
        error: 'payment_failed',
        message: 'Ödeme tamamlanmadığı için fotoğraf paylaşım hakkı tanımlanmadı.',
        wallet: getWallet(uid),
      };
    }

    const key = String(idempotencyKey || paymentRef || '').trim();
    if (!key) {
      return { ok: false, status: 400, error: 'payment_ref_required' };
    }

    if (paymentRefs.has(key)) {
      return {
        ok: true,
        duplicate: true,
        creditsAdded: 0,
        wallet: getWallet(uid),
      };
    }

    if (currency === 'TRY' && Number(amountMinor) < PHOTO_CREDIT_PACK.tryMinor) {
      return {
        ok: false,
        status: 400,
        error: 'invalid_amount',
        message: 'Geçersiz ödeme tutarı (50 TL gerekli).',
      };
    }

    const w = ensureWallet(uid);
    paymentRefs.add(key);
    w.balance += PHOTO_CREDIT_PACK.credits;
    w.totalPurchased += PHOTO_CREDIT_PACK.credits;
    w.updatedAtMs = nowMs;

    const tx = pushLedger({
      userId: uid,
      type: 'purchase',
      delta: PHOTO_CREDIT_PACK.credits,
      balanceAfter: w.balance,
      refId: paymentRef || key,
      idempotencyKey: key,
      amountMinor: Number(amountMinor),
      currency: String(currency || 'TRY').toUpperCase(),
      createdAtMs: nowMs,
    });

    return {
      ok: true,
      duplicate: false,
      creditsAdded: PHOTO_CREDIT_PACK.credits,
      wallet: { ...w },
      ledgerEntry: tx,
    };
  }

  /**
   * Publish a post:
   * - Text-only (0 photos): FREE & unlimited, 0 credits deducted.
   * - 1..5 photos: requires balance >= photos.length; atomic debit ONLY after success.
   * - Every photo gets its own publishedAtMs & expiresAtMs (+30 days).
   */
  function publishPost({
    userId,
    text = '',
    hashtags = [],
    visibility = 'followers',
    photos = [],
    idempotencyKey = '',
    simulateUploadFailure = false,
    nowMs = Date.now(),
  } = {}) {
    const uid = String(userId || '').trim();
    if (!uid) return { ok: false, status: 400, error: 'userId_required' };

    const cleanText = String(text || '').trim().slice(0, 2000);
    const inputPhotos = Array.isArray(photos) ? photos : [];

    if (!cleanText && inputPhotos.length === 0) {
      return { ok: false, status: 400, error: 'empty_post', message: 'Lütfen yazı veya en az 1 fotoğraf ekle.' };
    }

    if (inputPhotos.length > MAX_PHOTOS_PER_POST) {
      return {
        ok: false,
        status: 400,
        error: 'too_many_photos',
        message: `Tek gönderide en fazla ${MAX_PHOTOS_PER_POST} fotoğraf paylaşabilirsin.`,
      };
    }

    const pubKey = String(idempotencyKey || '').trim();
    if (pubKey && publishRefs.has(pubKey)) {
      const existing = Array.from(posts.values()).find(p => p.idempotencyKey === pubKey);
      return {
        ok: true,
        duplicate: true,
        creditsUsed: 0,
        wallet: getWallet(uid),
        post: existing ? clonePost(existing) : null,
      };
    }

    // Validate all photos BEFORE touching credits
    const photoObjs = [];
    for (let i = 0; i < inputPhotos.length; i++) {
      const raw = inputPhotos[i];
      const url = typeof raw === 'string' ? raw : raw?.url;
      if (!isSafeImageRef(url)) {
        return {
          ok: false,
          status: 400,
          error: 'invalid_photo',
          message: 'Yalnızca güvenli fotoğraf dosyaları yüklenebilir (video desteklenmez).',
        };
      }
      const publishedAtMs = (typeof raw === 'object' && Number.isFinite(Number(raw.publishedAtMs)))
        ? Number(raw.publishedAtMs)
        : nowMs;
      photoObjs.push({
        id: `ph_${nowMs}_${seq++}_${i}`,
        url: url.trim(),
        publishedAtMs,
        expiresAtMs: publishedAtMs + PHOTO_TTL_MS,
      });
    }

    const needed = photoObjs.length;
    const w = ensureWallet(uid);
    if (needed > 0 && w.balance < needed) {
      return {
        ok: false,
        status: 402,
        error: 'insufficient_photo_credits',
        needed,
        available: w.balance,
        message: "5 fotoğraf paylaşım hakkı kazanmak için 50 TL'lik paketi satın alabilirsin.",
        wallet: { ...w },
      };
    }

    // Simulate / handle upload failure BEFORE debiting credits
    if (simulateUploadFailure) {
      return {
        ok: false,
        status: 500,
        error: 'upload_failed',
        creditsUsed: 0,
        message: 'Fotoğraf yükleme başarısız oldu; fotoğraf paylaşım hakların korundu.',
        wallet: { ...w },
      };
    }

    const postId = `p_${nowMs}_${seq++}`;
    let ledgerEntry = null;
    if (needed > 0) {
      w.balance -= needed;
      w.totalUsed += needed;
      w.updatedAtMs = nowMs;
      ledgerEntry = pushLedger({
        userId: uid,
        type: 'spend',
        delta: -needed,
        balanceAfter: w.balance,
        refId: postId,
        idempotencyKey: pubKey || postId,
        amountMinor: 0,
        currency: 'CREDIT',
        createdAtMs: nowMs,
      });
    }

    if (pubKey) publishRefs.add(pubKey);

    const post = {
      id: postId,
      idempotencyKey: pubKey || postId,
      userId: uid,
      text: cleanText,
      hashtags: Array.isArray(hashtags) ? hashtags.map(t => String(t).slice(0, 32)).slice(0, 15) : [],
      visibility: String(visibility || 'followers'),
      photos: photoObjs,
      createdAtMs: nowMs,
    };
    posts.set(postId, post);

    return {
      ok: true,
      duplicate: false,
      creditsUsed: needed,
      wallet: { ...w },
      ledgerEntry,
      post: clonePost(post),
    };
  }

  function clonePost(p) {
    return {
      ...p,
      photos: (p.photos || []).map(ph => ({ ...ph })),
      images: (p.photos || []).map(ph => ph.url),
      img: (p.photos && p.photos[0]) ? p.photos[0].url : '',
    };
  }

  /**
   * Remove all photos whose 30-day TTL has elapsed.
   * - Text posts stay untouched!
   * - Photo-only posts with 0 remaining photos are removed.
   * - Unused credits are NEVER refunded or reduced.
   */
  function sweepExpiredPhotos(nowMs = Date.now()) {
    let removedPhotosCount = 0;
    const removedPostIds = [];
    const affectedUserIds = new Set();

    for (const [postId, post] of posts.entries()) {
      const before = post.photos.length;
      if (before > 0) {
        const kept = [];
        for (const ph of post.photos) {
          if (ph.expiresAtMs <= nowMs) {
            removedPhotoIds.add(ph.id);
            removedPhotosCount += 1;
            affectedUserIds.add(post.userId);
          } else {
            kept.push(ph);
          }
        }
        post.photos = kept;
      }
      // Remove post ONLY if it has neither text nor remaining photos
      if (!post.text && post.photos.length === 0) {
        posts.delete(postId);
        removedPostIds.push(postId);
      }
    }

    return {
      removedPhotosCount,
      removedPostIds,
      affectedUserIds: Array.from(affectedUserIds),
      sweptAtMs: nowMs,
    };
  }

  function getFeed({ viewerId = null, nowMs = Date.now() } = {}) {
    sweepExpiredPhotos(nowMs);
    return Array.from(posts.values())
      .filter(p => p.visibility !== 'only_me' || p.userId === viewerId)
      .sort((a, b) => b.createdAtMs - a.createdAtMs)
      .map(clonePost);
  }

  function getUserPhotoPosts({ userId, nowMs = Date.now() } = {}) {
    sweepExpiredPhotos(nowMs);
    const uid = String(userId || '').trim();
    return Array.from(posts.values())
      .filter(p => p.userId === uid && p.photos.length > 0)
      .sort((a, b) => b.createdAtMs - a.createdAtMs)
      .map(clonePost);
  }

  function isPhotoRemoved(photoId) {
    return removedPhotoIds.has(photoId);
  }

  if (autoScheduleMs > 0) {
    scheduler = setInterval(() => sweepExpiredPhotos(Date.now()), autoScheduleMs);
    if (typeof scheduler.unref === 'function') scheduler.unref();
  }

  function stopScheduler() {
    if (scheduler) {
      clearInterval(scheduler);
      scheduler = null;
    }
  }

  return {
    PHOTO_CREDIT_PACK,
    MAX_PHOTOS_PER_POST,
    PHOTO_TTL_MS,
    getWallet,
    getLedger,
    purchasePhotoPack,
    publishPost,
    sweepExpiredPhotos,
    getFeed,
    getUserPhotoPosts,
    isPhotoRemoved,
    stopScheduler,
  };
}
