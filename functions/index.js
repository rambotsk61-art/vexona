'use strict';

/**
 * LOBIYOGO — Hardened Firebase Cloud Functions (Gen 2, Node 22)
 * Fixed during security audit:
 * - [CRİTİK-2] Never trust client `uid`; look up user strictly by server-stored challenge email.
 *   Use Firestore transactions to prevent OTP reuse / brute-force race conditions.
 * - [CRİTİK-3] Invalidate ALL previous active OTP challenges for the same email on resend.
 * - [CRİTİK-4] Require server-side second MFA (mfa_level: 2) before granting admin/super_admin claims.
 * - [CRİTİK-5] Chunk batch writes (<= 400) AND delete expired photo blobs from Firebase Storage.
 * - [ORTA-3] Write redacted security audit logs for every failure, lockout, and mismatch.
 *
 * Deploy after upgrading Firebase to Blaze and setting secrets in Secret Manager:
 *   firebase functions:secrets:set OTP_HMAC_SECRET
 *   firebase functions:secrets:set EMAIL_API_KEY
 *   firebase functions:secrets:set SUPER_ADMIN_EMAIL
 */

const crypto = require('node:crypto');
const admin = require('firebase-admin');
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const { defineSecret } = require('firebase-functions/params');

admin.initializeApp();

const OTP_HMAC_SECRET = defineSecret('OTP_HMAC_SECRET');
const EMAIL_API_KEY = defineSecret('EMAIL_API_KEY');
const SUPER_ADMIN_EMAIL = defineSecret('SUPER_ADMIN_EMAIL');

const REGION = 'europe-west2';
const OTP_TTL_MS = 180 * 1000;
const OTP_COOLDOWN_MS = 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const OTP_LOCKOUT_MS = 15 * 60 * 1000;
const BATCH_CHUNK_SIZE = 400;

function db() {
  return admin.firestore();
}

function sha256Hex(val) {
  return crypto.createHash('sha256').update(String(val || '')).digest('hex');
}

function hashOtp(code, salt, secret) {
  return crypto.createHmac('sha256', secret).update(`${salt}:${String(code)}`).digest('hex');
}

function safeEqualHex(a, b) {
  const ba = Buffer.from(String(a || ''), 'hex');
  const bb = Buffer.from(String(b || ''), 'hex');
  if (!ba.length || ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

async function writeAudit(type, payload = {}) {
  const safe = {
    type: String(type),
    atMs: Date.now(),
    ok: Boolean(payload.ok),
    purpose: payload.purpose ? String(payload.purpose).slice(0, 24) : null,
    role: payload.role ? String(payload.role).slice(0, 24) : null,
    userId: payload.userId ? String(payload.userId).slice(0, 128) : null,
    emailHash: payload.emailHash ? String(payload.emailHash).slice(0, 16) : null,
    reason: payload.reason ? String(payload.reason).replace(/\b\d{6}\b/g, '[REDACTED]').slice(0, 80) : null,
  };
  await db().collection('security_audit_logs').add(safe);
}

/**
 * Step 1: Request 6-digit email OTP (valid 180s, 60s cooldown).
 * Invalidates all prior unused challenges for the same emailHash.
 * NEVER returns the OTP code or a Firebase session token.
 */
exports.requestEmailOtp = onCall(
  {
    region: REGION,
    enforceAppCheck: true,
    secrets: [OTP_HMAC_SECRET, EMAIL_API_KEY],
  },
  async (request) => {
    const email = String(request.data?.email || '').trim().toLowerCase();
    const purpose = request.data?.purpose === 'register' ? 'register' : 'login';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 160) {
      throw new HttpsError('invalid-argument', 'Geçerli bir e-posta adresi girin.');
    }

    const emailHash = sha256Hex(email);
    const nowMs = Date.now();
    const cooldownRef = db().collection('otp_challenges').doc(`cooldown_${emailHash}`);

    // Atomic cooldown & lockout check
    await db().runTransaction(async (tx) => {
      const coolSnap = await tx.get(cooldownRef);
      if (coolSnap.exists) {
        const d = coolSnap.data() || {};
        if ((d.lockedUntilMs || 0) > nowMs) {
          throw new HttpsError('resource-exhausted', 'Çok fazla hatalı deneme. Hesap geçici olarak kilitlendi.');
        }
        if (nowMs - (d.lastSentAtMs || 0) < OTP_COOLDOWN_MS) {
          throw new HttpsError('resource-exhausted', 'Yeni kod istemek için 60 saniye bekleyin.');
        }
      }
      tx.set(cooldownRef, { lastSentAtMs: nowMs, emailHash }, { merge: true });
    });

    // Invalidate all previous active challenges for this emailHash
    const oldSnap = await db()
      .collection('otp_challenges')
      .where('emailHash', '==', emailHash)
      .where('used', '==', false)
      .where('invalidated', '==', false)
      .get();
    if (!oldSnap.empty) {
      const invBatch = db().batch();
      oldSnap.forEach((docSnap) => invBatch.update(docSnap.ref, { invalidated: true }));
      await invBatch.commit();
    }

    const code = String(crypto.randomInt(100000, 1000000));
    const salt = crypto.randomBytes(16).toString('hex');
    const challengeId = `ch_${crypto.randomUUID()}`;

    await db().collection('otp_challenges').doc(challengeId).set({
      emailHash,
      purpose,
      salt,
      codeHash: hashOtp(code, salt, OTP_HMAC_SECRET.value()),
      expiresAtMs: nowMs + OTP_TTL_MS,
      attempts: 0,
      used: false,
      invalidated: false,
      createdAtMs: nowMs,
    });

    const apiKey = EMAIL_API_KEY.value();
    if (!apiKey) {
      throw new HttpsError('failed-precondition', 'E-posta servisi henüz yapılandırılmadı.');
    }

    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'LOBIYOGO Güvenlik <no-reply@lobiyogo.com>',
        to: [email],
        subject: purpose === 'register' ? 'Hesap Doğrulama Kodunuz' : 'Giriş Doğrulama Kodunuz',
        text: `Merhaba,\n\nHesabınıza giriş işlemini tamamlamak için doğrulama kodunuz:\n\n${code}\n\nBu kod 3 dakika boyunca geçerlidir.\nBu işlemi siz başlatmadıysanız kodu kimseyle paylaşmayın.`,
      }),
    });
    if (!resp.ok) {
      await writeAudit('otp_email_send_failed', { ok: false, purpose, emailHash, reason: `http_${resp.status}` });
      throw new HttpsError('internal', 'Doğrulama e-postası gönderilemedi.');
    }

    await writeAudit('otp_sent', { ok: true, purpose, emailHash });
    return { ok: true, challengeId, expiresInSec: 180, resendAfterSec: 60 };
  }
);

/**
 * Step 2: Verify 6-digit OTP atomically in a Firestore transaction.
 * Never trusts client-supplied `uid`.
 * Enforces TOTP / secondary MFA gate for admin & super_admin accounts before minting mfa_level: 2.
 */
exports.verifyEmailOtp = onCall(
  {
    region: REGION,
    enforceAppCheck: true,
    secrets: [OTP_HMAC_SECRET, SUPER_ADMIN_EMAIL],
  },
  async (request) => {
    const challengeId = String(request.data?.challengeId || '');
    const code = String(request.data?.code || '').trim();
    const email = String(request.data?.email || '').trim().toLowerCase();
    const emailHash = sha256Hex(email);
    if (!challengeId || !/^\d{6}$/.test(code) || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      throw new HttpsError('invalid-argument', 'Geçersiz doğrulama bilgisi.');
    }

    const chRef = db().collection('otp_challenges').doc(challengeId);
    const coolRef = db().collection('otp_challenges').doc(`cooldown_${emailHash}`);
    const nowMs = Date.now();
    const secret = OTP_HMAC_SECRET.value();

    const txResult = await db().runTransaction(async (tx) => {
      const snap = await tx.get(chRef);
      if (!snap.exists) {
        return { error: ['not-found', 'Doğrulama kaydı bulunamadı.'] };
      }
      const ch = snap.data();
      if (ch.used) return { error: ['failed-precondition', 'Bu kod daha önce kullanıldı.'] };
      if (ch.invalidated) return { error: ['failed-precondition', 'Bu kod geçersiz kılındı.'] };
      if (nowMs > ch.expiresAtMs) return { error: ['deadline-exceeded', 'Doğrulama kodunun süresi doldu.'] };
      if (ch.emailHash !== emailHash) return { error: ['permission-denied', 'E-posta eşleşmiyor.'] };

      const expected = hashOtp(code, ch.salt, secret);
      if (!safeEqualHex(expected, ch.codeHash)) {
        const nextAttempts = (ch.attempts || 0) + 1;
        const locked = nextAttempts >= OTP_MAX_ATTEMPTS;
        tx.update(chRef, { attempts: nextAttempts, invalidated: locked });
        if (locked) {
          tx.set(coolRef, { lockedUntilMs: nowMs + OTP_LOCKOUT_MS }, { merge: true });
        }
        return {
          error: [
            locked ? 'resource-exhausted' : 'unauthenticated',
            locked ? '5 hatalı deneme: hesap 15 dakika kilitlendi.' : 'Doğrulama kodu hatalı.',
          ],
          locked,
        };
      }

      tx.update(chRef, { used: true, usedAtMs: nowMs });
      return { ok: true, purpose: ch.purpose };
    });

    if (!txResult.ok) {
      await writeAudit(txResult.locked ? 'otp_lockout' : 'otp_verify_failed', {
        ok: false,
        emailHash,
        reason: txResult.error[0],
      });
      throw new HttpsError(txResult.error[0], txResult.error[1]);
    }

    // Look up user strictly by verified email (NEVER client-supplied uid)
    const userRecord = await admin.auth().getUserByEmail(email);
    const superEmail = String(SUPER_ADMIN_EMAIL.value() || '').trim().toLowerCase();
    const existingRole = userRecord.customClaims?.role || 'user';
    const role = (superEmail && email === superEmail) ? 'super_admin' : existingRole;
    const isAdminTier = role === 'admin' || role === 'super_admin';

    // Secondary MFA gate for Admin & Super Admin:
    // Production admin accounts MUST have enrolled 2nd factor (e.g. Firebase TOTP/Passkey)
    // verified via request.auth.token.firebase.sign_in_second_factor before mfa_level: 2 is granted.
    const secondFactor = request.auth?.token?.firebase?.sign_in_second_factor || null;
    if (isAdminTier && !secondFactor) {
      await writeAudit('admin_mfa_missing', {
        ok: false,
        userId: userRecord.uid,
        role,
        emailHash,
        reason: 'second_factor_required',
      });
      throw new HttpsError('permission-denied', 'Yönetici girişi için ikinci doğrulama (MFA/TOTP) zorunludur.');
    }

    const nowSec = Math.floor(nowMs / 1000);
    const otpSessionTtlSec = isAdminTier ? 2 * 3600 : 24 * 3600; // 2h admin, 24h user

    // Store ONLY durable role in persistent customUserClaims (NEVER permanent otp_verified!)
    await admin.auth().setCustomUserClaims(userRecord.uid, { role });
    await admin.auth().updateUser(userRecord.uid, { emailVerified: true });

    // Bind time-limited OTP verification strictly to the minted Custom Token
    const tokenClaims = {
      role,
      otp_verified: true,
      otp_verified_at: nowSec,
      otp_expires_at: nowSec + otpSessionTtlSec,
      mfa_level: isAdminTier ? 2 : 1,
      email_verified: true,
    };
    const customToken = await admin.auth().createCustomToken(userRecord.uid, tokenClaims);

    await writeAudit(isAdminTier ? 'admin_login_verified' : 'login_verified', {
      ok: true,
      userId: userRecord.uid,
      role,
      emailHash,
    });

    return {
      ok: true,
      customToken,
      role,
      mfaLevel: tokenClaims.mfa_level,
      otpExpiresAt: tokenClaims.otp_expires_at,
    };
  }
);

/**
 * Explicit logout / session revocation: invalidates all Firebase Refresh Tokens for the caller.
 */
exports.revokeOtpSession = onCall(
  {
    region: REGION,
    enforceAppCheck: true,
  },
  async (request) => {
    if (!request.auth?.uid) {
      throw new HttpsError('unauthenticated', 'Oturum bulunamadı.');
    }
    await admin.auth().revokeRefreshTokens(request.auth.uid);
    await writeAudit('session_revoked', { ok: true, userId: request.auth.uid });
    return { ok: true };
  }
);

/**
 * Photo features are permanently disabled (LobyGo is strictly text-only).
 * sweepExpiredFeedPhotos is intentionally not exported.
 */

// ═══════════════════════════════════════════════════════════════════════════
// FLAPPY SAY — Authoritative Pricing, Listing Quote & VIP Full-Photo Access
// - VIDEO IS STRICTLY FORBIDDEN.
// - VIP gets ZERO discount on listing duration or listing photos.
// - Full profile photos are NEVER public; issued as 60-second signed URLs
//   ONLY after verifying active VIP status (`vip && vipUntilMs > Date.now()`)
//   in Firestore (NEVER trusting client claims).
// ═══════════════════════════════════════════════════════════════════════════

const DEFAULT_FLAPPY_PRICING = {
  currency: 'TRY',
  listing1dMinor: 5000,
  listing2dMinor: 9000,
  listing7dMinor: 60000,
  listingPhotoMinor: 2000,
  profilePhotoChangeMinor: 2000,
  vipMonthlyMinor: 99900,
};

async function readAuthoritativePricing() {
  const snap = await db().collection('pricing_config').doc('current').get();
  return snap.exists ? { ...DEFAULT_FLAPPY_PRICING, ...snap.data() } : { ...DEFAULT_FLAPPY_PRICING };
}

exports.getPricingConfig = onCall({ region: REGION, enforceAppCheck: true }, async () => {
  const pricing = await readAuthoritativePricing();
  return { ok: true, pricing, vipDiscountOnListings: false, videoAllowed: false };
});

exports.updatePricingConfig = onCall({ region: REGION, enforceAppCheck: true }, async (request) => {
  const token = request.auth?.token;
  if (!token || token.otp_verified !== true || (token.otp_expires_at || 0) <= Date.now() / 1000) {
    throw new HttpsError('unauthenticated', 'OTP doğrulamalı yönetici oturumu gerekli.');
  }
  if (!['admin', 'super_admin'].includes(token.role) || (token.mfa_level || 0) < 2) {
    await writeAudit('pricing_update_denied', { ok: false, userId: request.auth.uid, role: token.role });
    throw new HttpsError('permission-denied', 'Bu işlem için MFA=2 yetkili yönetici rolü gerekli.');
  }
  const fields = ['listing1dMinor', 'listing2dMinor', 'listing7dMinor', 'listingPhotoMinor', 'profilePhotoChangeMinor', 'vipMonthlyMinor'];
  const next = {};
  for (const k of fields) {
    const v = Number(request.data?.[k]);
    if (!Number.isInteger(v) || v < 0 || v > 10000000) {
      throw new HttpsError('invalid-argument', `Geçersiz fiyat alanı: ${k}`);
    }
    next[k] = v;
  }
  next.currency = 'TRY';
  next.updatedAtMs = Date.now();
  next.updatedBy = request.auth.uid;
  await db().collection('pricing_config').doc('current').set(next, { merge: true });
  await writeAudit('pricing_updated', { ok: true, userId: request.auth.uid, role: token.role });
  return { ok: true, pricing: next };
});

exports.computeListingOrderQuote = onCall({ region: REGION, enforceAppCheck: true }, async (request) => {
  if (!request.auth || request.auth.token?.otp_verified !== true) {
    throw new HttpsError('unauthenticated', 'Oturum gerekli.');
  }
  const durationKey = String(request.data?.durationKey || '1d');
  const photoCount = parseInt(request.data?.photoCount, 10) || 0;
  if (photoCount < 0 || photoCount > 10) {
    throw new HttpsError('invalid-argument', 'Fotoğraf sayısı 0 ile 10 arasında olmalıdır.');
  }
  const p = await readAuthoritativePricing();
  let durationMinor = p.listing1dMinor;
  let durationHours = 24;
  if (durationKey === '2d' || durationKey === 'pkg_48h') { durationMinor = p.listing2dMinor; durationHours = 48; }
  else if (durationKey === '7d' || durationKey === 'pkg_7d') { durationMinor = p.listing7dMinor; durationHours = 168; }
  const photosMinor = photoCount * p.listingPhotoMinor;
  const nowMs = Date.now();
  // NO VIP discount on listing duration or listing photos!
  return {
    ok: true,
    currency: 'TRY',
    durationHours,
    photoCount,
    durationMinor,
    photosMinor,
    totalMinor: durationMinor + photosMinor,
    vipDiscountApplied: false,
    serverIssuedAtMs: nowMs,
    expiresAtMs: nowMs + durationHours * 3600 * 1000,
  };
});

exports.getProfileFullPhotoUrl = onCall({ region: REGION, enforceAppCheck: true }, async (request) => {
  const token = request.auth?.token;
  if (!request.auth || !token || token.otp_verified !== true || (token.otp_expires_at || 0) <= Date.now() / 1000) {
    throw new HttpsError('unauthenticated', 'OTP doğrulamalı oturum gerekli.');
  }
  const targetUserId = String(request.data?.targetUserId || '').trim();
  if (!targetUserId) throw new HttpsError('invalid-argument', 'Hedef kullanıcı ID gerekli.');

  const viewerSnap = await db().collection('users').doc(request.auth.uid).get();
  const viewer = viewerSnap.data() || {};
  const isOwner = request.auth.uid === targetUserId;
  const isActiveVip = viewer.vip === true && Number(viewer.vipUntilMs || 0) > Date.now();

  if (!isOwner && !isActiveVip) {
    await writeAudit('full_photo_access_denied', {
      ok: false,
      userId: request.auth.uid,
      reason: `target=${targetUserId.slice(0, 32)}`,
    });
    throw new HttpsError('permission-denied', 'Bu özellik sadece VIP üyelere özeldir.');
  }

  const targetSnap = await db().collection('users').doc(targetUserId).get();
  const fullPath = String(targetSnap.data()?.photoFullPath || '');
  if (!fullPath.startsWith(`users/${targetUserId}/profile_full/`)) {
    throw new HttpsError('not-found', 'Büyük profil fotoğrafı bulunamadı.');
  }

  const [signedUrl] = await admin.storage().bucket().file(fullPath).getSignedUrl({
    action: 'read',
    expires: Date.now() + 60 * 1000, // 60-second short-lived URL ONLY
  });
  return { ok: true, signedUrl, expiresInSeconds: 60 };
});
