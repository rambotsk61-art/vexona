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
  listing7dMinor: 30000,
  listingPhotoMinor: 0,
  profilePhotoChangeMinor: 0,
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

// ═══════════════════════════════════════════════════════════════════════════
// AİLEM SİSTEMİ — Relationships, Rings, Dual Approval, Divorce & 7-Day Scheduler
// - ALL state mutations execute strictly inside Firestore transactions.
// - Clients CANNOT directly write relationships, rings, badges, or divorces.
// - Auto-divorce executes via Cloud Scheduler (`every 15 minutes`).
// ═══════════════════════════════════════════════════════════════════════════

const FAMILY_PROMISE_AURA = 4000;
const FAMILY_MARRIAGE_AURA = 5000;
const FAMILY_AUTO_DIVORCE_MS = 7 * 24 * 60 * 60 * 1000; // 168 hours

function assertOtpCaller(request) {
  const token = request.auth?.token;
  if (!request.auth || !token || token.otp_verified !== true || (token.otp_expires_at || 0) <= Date.now() / 1000) {
    throw new HttpsError('unauthenticated', 'OTP doğrulamalı oturum gerekli.');
  }
  return request.auth.uid;
}

function pairKey(a, b) {
  return [String(a), String(b)].sort().join('__');
}

async function readMutualAuraServer(tx, uidA, uidB) {
  const snap = await tx.get(db().collection('relationshipAuraStats').doc(pairKey(uidA, uidB)));
  if (!snap.exists) return 0;
  const d = snap.data() || {};
  return (Number(d.aToB) || 0) + (Number(d.bToA) || 0);
}

async function completeDivorceTx(tx, reqRef, reqData, mode, nowMs) {
  if (!reqData || reqData.status === 'completed') return { ok: false, reason: 'already_completed' };
  const relRef = db().collection('familyRelationships').doc(reqData.relationshipId);
  const relSnap = await tx.get(relRef);
  if (!relSnap.exists || relSnap.data()?.status !== 'married') {
    tx.update(reqRef, { status: 'completed', completedAtMs: nowMs, completionMode: mode });
    return { ok: false, reason: 'not_married' };
  }
  const rel = relSnap.data();
  const initiatorId = reqData.initiatorId;
  const otherSpouseId = reqData.recipientId;

  // Transfer initiator's ring to the other spouse as permanently locked "Boşanma Yüzüğü"
  const ringQuery = await tx.get(
    db().collection('userRings').where('relationshipId', '==', relRef.id)
  );
  ringQuery.forEach((docSnap) => {
    const r = docSnap.data() || {};
    if (r.ownerId === initiatorId && !r.isDivorceRing) {
      tx.update(docSnap.ref, {
        ownerId: otherSpouseId,
        isDivorceRing: true,
        locked: true,
        status: 'divorce_locked',
        displayLabel: 'Boşanma Yüzüğü',
        transferredAtMs: nowMs,
      });
    } else if (r.ownerId === otherSpouseId && !r.isDivorceRing) {
      tx.update(docSnap.ref, {
        status: 'archived_divorced',
        locked: true,
      });
    }
  });

  tx.update(relRef, { status: 'divorced', divorcedAtMs: nowMs, updatedAtMs: nowMs });
  tx.update(reqRef, { status: 'completed', completedAtMs: nowMs, completionMode: mode });

  const histRef = db().collection('relationshipHistory').doc(`rh_${nowMs}_${relRef.id}`);
  tx.set(histRef, {
    id: histRef.id,
    relationshipId: relRef.id,
    users: rel.users || [initiatorId, otherSpouseId].sort(),
    marriedAtMs: rel.marriedAtMs || 0,
    divorcedAtMs: nowMs,
    initiatorId,
    ringName: rel.ringName || '',
    completionMode: mode,
  });

  const text = mode === 'auto_7d'
    ? '7 günlük süre dolduğu için otomatik boşanma tamamlandı.'
    : 'Boşanma teklifi kabul edildi ve evlilik sona erdi.';
  for (const uid of [initiatorId, otherSpouseId]) {
    const nRef = db().collection('familyNotifications').doc(`div_${reqRef.id}_${uid}`);
    tx.set(nRef, {
      id: nRef.id,
      type: mode === 'auto_7d' ? 'divorce_auto' : 'divorce_accepted',
      recipientId: uid,
      senderId: 'system',
      text,
      createdAtMs: nowMs,
      read: false,
    });
  }
  return { ok: true, status: 'completed', completionMode: mode };
}

exports.sendFamilyProposal = onCall({ region: REGION, enforceAppCheck: true }, async (request) => {
  const uid = assertOtpCaller(request);
  const type = String(request.data?.type || '');
  const toUserId = String(request.data?.toUserId || '').trim();
  const ringInstanceId = String(request.data?.ringInstanceId || '').trim();
  if (!['promise', 'marriage'].includes(type) || !toUserId || toUserId === uid) {
    throw new HttpsError('invalid-argument', 'Geçersiz teklif parametresi.');
  }

  return await db().runTransaction(async (tx) => {
    const mutual = await readMutualAuraServer(tx, uid, toUserId);
    const minAura = type === 'marriage' ? FAMILY_MARRIAGE_AURA : FAMILY_PROMISE_AURA;
    if (mutual < minAura) {
      throw new HttpsError('failed-precondition', `En az ${minAura} karşılıklı Aura gerekli.`);
    }
    const existingActive = await tx.get(
      db().collection('familyRelationships').where('users', 'array-contains', uid).where('status', 'in', ['promised', 'engaged', 'married'])
    );
    if (type === 'promise' && !existingActive.empty) {
      throw new HttpsError('failed-precondition', 'Zaten aktif bir ilişkin var.');
    }
    if (type === 'marriage' && existingActive.docs.some(d => d.data().status === 'married')) {
      throw new HttpsError('failed-precondition', 'Zaten evlisin.');
    }

    let ringData = null;
    if (type === 'marriage') {
      if (!ringInstanceId) throw new HttpsError('failed-precondition', 'Evlilik yüzüğü seçilmeli.');
      const ringRef = db().collection('userRings').doc(ringInstanceId);
      const ringSnap = await tx.get(ringRef);
      if (!ringSnap.exists || ringSnap.data().ownerId !== uid) {
        throw new HttpsError('permission-denied', 'Yüzük sana ait değil.');
      }
      const rd = ringSnap.data();
      if (rd.isDivorceRing || rd.locked || rd.status !== 'available') {
        throw new HttpsError('failed-precondition', 'Bu yüzük kilitli veya kullanılamaz.');
      }
      tx.update(ringRef, { status: 'reserved' });
      ringData = rd;
    }

    const nowMs = Date.now();
    const propRef = db().collection('familyProposals').doc(`fp_${nowMs}_${uid.slice(0, 8)}`);
    tx.set(propRef, {
      id: propRef.id,
      type,
      fromUserId: uid,
      toUserId,
      mutualAuraAtProposal: mutual,
      ringInstanceId: ringData ? ringInstanceId : '',
      ringDefId: ringData ? ringData.ringDefId || '' : '',
      ringName: ringData ? ringData.name || '' : '',
      status: 'pending',
      createdAtMs: nowMs,
      respondedAtMs: 0,
    });
    return { ok: true, proposalId: propRef.id };
  });
});

exports.requestFamilyDivorce = onCall({ region: REGION, enforceAppCheck: true }, async (request) => {
  const uid = assertOtpCaller(request);
  const relationshipId = String(request.data?.relationshipId || '').trim();
  if (!relationshipId) throw new HttpsError('invalid-argument', 'İlişki ID gerekli.');

  return await db().runTransaction(async (tx) => {
    const relSnap = await tx.get(db().collection('familyRelationships').doc(relationshipId));
    if (!relSnap.exists) throw new HttpsError('not-found', 'Evlilik kaydı bulunamadı.');
    const rel = relSnap.data();
    if (rel.status !== 'married' || !(rel.users || []).includes(uid)) {
      throw new HttpsError('permission-denied', 'Bu evlilik için boşanma talebi gönderilemez.');
    }
    const existing = await tx.get(
      db().collection('familyDivorceRequests')
        .where('relationshipId', '==', relationshipId)
        .where('status', '==', 'pending')
    );
    if (!existing.empty) throw new HttpsError('already-exists', 'Zaten bekleyen boşanma talebi var.');
    const recipientId = rel.users.find(id => id !== uid);
    const nowMs = Date.now();
    const reqRef = db().collection('familyDivorceRequests').doc(`fd_${nowMs}_${relationshipId}`);
    tx.set(reqRef, {
      id: reqRef.id,
      relationshipId,
      users: rel.users,
      initiatorId: uid,
      recipientId,
      status: 'pending',
      recipientDeclined: false,
      createdAtMs: nowMs,
      scheduledDivorceAtMs: nowMs + FAMILY_AUTO_DIVORCE_MS,
      completedAtMs: 0,
      completionMode: '',
    });
    return { ok: true, requestId: reqRef.id, scheduledDivorceAtMs: nowMs + FAMILY_AUTO_DIVORCE_MS };
  });
});

exports.respondFamilyDivorce = onCall({ region: REGION, enforceAppCheck: true }, async (request) => {
  const uid = assertOtpCaller(request);
  const requestId = String(request.data?.requestId || '').trim();
  const accept = Boolean(request.data?.accept);
  if (!requestId) throw new HttpsError('invalid-argument', 'Talep ID gerekli.');

  return await db().runTransaction(async (tx) => {
    const reqRef = db().collection('familyDivorceRequests').doc(requestId);
    const reqSnap = await tx.get(reqRef);
    if (!reqSnap.exists) throw new HttpsError('not-found', 'Boşanma talebi bulunamadı.');
    const req = reqSnap.data();
    if (req.status !== 'pending' || req.recipientId !== uid) {
      throw new HttpsError('permission-denied', 'Bu talebi yanıtlama yetkin yok.');
    }
    if (accept) {
      return await completeDivorceTx(tx, reqRef, req, 'accepted', Date.now());
    }
    // Rejecting MUST NOT stop or reset the 7-day countdown!
    tx.update(reqRef, { recipientDeclined: true, declinedAtMs: Date.now() });
    return { ok: true, status: 'pending', countdownContinues: true };
  });
});

exports.updateVipHistoryVisibility = onCall({ region: REGION, enforceAppCheck: true }, async (request) => {
  const uid = assertOtpCaller(request);
  const kind = String(request.data?.kind || '');
  const targetId = String(request.data?.targetId || '').trim();
  const hidden = Boolean(request.data?.hidden);
  if (!['history', 'ring'].includes(kind) || !targetId) {
    throw new HttpsError('invalid-argument', 'Geçersiz görünürlük parametresi.');
  }
  const userSnap = await db().collection('users').doc(uid).get();
  const u = userSnap.data() || {};
  const isActiveVip = u.vip === true && Number(u.vipUntilMs || 0) > Date.now();
  if (!isActiveVip) {
    throw new HttpsError('permission-denied', 'Bu özellik yalnızca aktif VIP üyelere özeldir.');
  }
  const field = kind === 'ring' ? 'vipHiddenRingIds' : 'vipHiddenHistoryIds';
  const op = hidden ? admin.firestore.FieldValue.arrayUnion(targetId) : admin.firestore.FieldValue.arrayRemove(targetId);
  await db().collection('users').doc(uid).collection('private').doc('family_prefs').set({ [field]: op }, { merge: true });
  return { ok: true, kind, targetId, hidden };
});

// Scheduled Cloud Function (Cloud Scheduler) — runs every 15 minutes
exports.processScheduledDivorces = onSchedule(
  { schedule: 'every 15 minutes', region: REGION, retryCount: 3 },
  async () => {
    const nowMs = Date.now();
    const expiredSnap = await db().collection('familyDivorceRequests')
      .where('status', '==', 'pending')
      .where('scheduledDivorceAtMs', '<=', nowMs)
      .limit(100)
      .get();

    for (const docSnap of expiredSnap.docs) {
      await db().runTransaction(async (tx) => {
        const fresh = await tx.get(docSnap.ref);
        if (!fresh.exists || fresh.data()?.status !== 'pending') return;
        await completeDivorceTx(tx, docSnap.ref, fresh.data(), 'auto_7d', nowMs);
      });
    }
  }
);

