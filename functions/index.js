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
 * Scheduled job: Remove expired feed photos (30-day TTL) from BOTH Firestore AND Storage.
 * Uses chunked batches (<= 400 writes). Never modifies unused photo credits or text-only posts.
 */
exports.sweepExpiredFeedPhotos = onSchedule(
  {
    region: REGION,
    schedule: 'every 60 minutes',
  },
  async () => {
    const nowMs = Date.now();
    const bucket = admin.storage().bucket();
    const snap = await db().collection('posts').get();
    const ops = [];
    const storagePathsToDelete = [];

    snap.forEach((docSnap) => {
      const data = docSnap.data();
      const photos = Array.isArray(data.photos) ? data.photos : [];
      if (!photos.length) return;
      const kept = [];
      for (const ph of photos) {
        if (Number(ph.expiresAtMs) <= nowMs) {
          if (ph.storagePath && typeof ph.storagePath === 'string') {
            storagePathsToDelete.push(ph.storagePath);
          }
        } else {
          kept.push(ph);
        }
      }
      if (kept.length !== photos.length) {
        if (kept.length === 0 && !String(data.text || '').trim()) {
          ops.push({ type: 'delete', ref: docSnap.ref });
        } else {
          ops.push({
            type: 'update',
            ref: docSnap.ref,
            data: {
              photos: kept,
              images: kept.map((p) => p.url),
              img: kept[0]?.url || '',
            },
          });
        }
      }
    });

    for (let i = 0; i < ops.length; i += BATCH_CHUNK_SIZE) {
      const batch = db().batch();
      for (const op of ops.slice(i, i + BATCH_CHUNK_SIZE)) {
        if (op.type === 'delete') batch.delete(op.ref);
        else batch.update(op.ref, op.data);
      }
      await batch.commit();
    }

    for (const filePath of storagePathsToDelete) {
      try {
        await bucket.file(filePath).delete({ ignoreNotFound: true });
      } catch (_) {}
    }

    if (ops.length > 0 || storagePathsToDelete.length > 0) {
      await writeAudit('expired_photos_swept', {
        ok: true,
        reason: `posts=${ops.length},blobs=${storagePathsToDelete.length}`,
      });
    }
  }
);
