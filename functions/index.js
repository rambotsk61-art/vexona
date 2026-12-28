'use strict';

/**
 * LOBIYOGO — Firebase Cloud Functions (Gen 2, Node 22)
 * Deploy once the Firebase project is upgraded to Blaze and secrets are set in Secret Manager:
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

function db() {
  return admin.firestore();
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

/**
 * Step 1: Request 6-digit email OTP (valid 180s, 60s cooldown).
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
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      throw new HttpsError('invalid-argument', 'Geçerli bir e-posta adresi girin.');
    }

    const emailHash = crypto.createHash('sha256').update(email).digest('hex');
    const cooldownRef = db().collection('otp_challenges').doc(`cooldown_${emailHash}`);
    const nowMs = Date.now();
    const coolSnap = await cooldownRef.get();
    if (coolSnap.exists && nowMs - (coolSnap.data()?.lastSentAtMs || 0) < OTP_COOLDOWN_MS) {
      throw new HttpsError('resource-exhausted', 'Yeni kod istemek için 60 saniye bekleyin.');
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
    await cooldownRef.set({ lastSentAtMs: nowMs });

    // Send email via configured provider (e.g. Resend HTTP API using EMAIL_API_KEY secret)
    const apiKey = EMAIL_API_KEY.value();
    if (apiKey) {
      await fetch('https://api.resend.com/emails', {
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
    }

    await db().collection('security_audit_logs').add({
      type: 'otp_sent',
      purpose,
      emailHash: emailHash.slice(0, 16),
      atMs: nowMs,
    });

    return { ok: true, challengeId, expiresInSec: 180, resendAfterSec: 60 };
  }
);

/**
 * Step 2: Verify 6-digit OTP on the server and mint Custom Token with `otp_verified: true`.
 * Only this token grants access under Firestore & Storage rules!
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
    const uid = String(request.data?.uid || '');
    const email = String(request.data?.email || '').trim().toLowerCase();
    const ref = db().collection('otp_challenges').doc(challengeId);
    const snap = await ref.get();
    if (!snap.exists) throw new HttpsError('not-found', 'Doğrulama kaydı bulunamadı.');

    const ch = snap.data();
    const nowMs = Date.now();
    if (ch.used) throw new HttpsError('failed-precondition', 'Bu kod daha önce kullanıldı.');
    if (ch.invalidated) throw new HttpsError('failed-precondition', 'Bu kod geçersiz kılındı.');
    if (nowMs > ch.expiresAtMs) throw new HttpsError('deadline-exceeded', 'Doğrulama kodunun süresi doldu.');

    const emailHash = crypto.createHash('sha256').update(email).digest('hex');
    if (emailHash !== ch.emailHash) {
      throw new HttpsError('permission-denied', 'E-posta eşleşmiyor.');
    }

    const expected = hashOtp(code, ch.salt, OTP_HMAC_SECRET.value());
    if (!safeEqualHex(expected, ch.codeHash)) {
      const nextAttempts = (ch.attempts || 0) + 1;
      await ref.update({
        attempts: nextAttempts,
        invalidated: nextAttempts >= OTP_MAX_ATTEMPTS,
      });
      throw new HttpsError('unauthenticated', 'Doğrulama kodu hatalı.');
    }

    await ref.update({ used: true, usedAtMs: nowMs });

    const superEmail = String(SUPER_ADMIN_EMAIL.value() || '').trim().toLowerCase();
    const userRecord = uid ? await admin.auth().getUser(uid) : await admin.auth().getUserByEmail(email);
    const existingRole = userRecord.customClaims?.role || 'user';
    const role = (superEmail && email === superEmail) ? 'super_admin' : existingRole;
    const isAdminTier = role === 'admin' || role === 'super_admin';

    const claims = {
      role,
      otp_verified: true,
      otp_verified_at: Math.floor(nowMs / 1000),
      mfa_level: isAdminTier ? 2 : 1,
      email_verified: true,
    };

    await admin.auth().setCustomUserClaims(userRecord.uid, claims);
    await admin.auth().updateUser(userRecord.uid, { emailVerified: true });
    const customToken = await admin.auth().createCustomToken(userRecord.uid, claims);

    await db().collection('security_audit_logs').add({
      type: isAdminTier ? 'admin_login_verified' : 'login_verified',
      userId: userRecord.uid,
      role,
      atMs: nowMs,
    });

    return { ok: true, customToken, role, mfaLevel: claims.mfa_level };
  }
);

/**
 * Scheduled job: Remove expired feed photos (30-day TTL) even while users are offline.
 * Never touches unused photo credits or text-only posts!
 */
exports.sweepExpiredFeedPhotos = onSchedule(
  {
    region: REGION,
    schedule: 'every 60 minutes',
  },
  async () => {
    const nowMs = Date.now();
    const snap = await db().collection('posts').get();
    const batch = db().batch();
    let changed = 0;

    snap.forEach((docSnap) => {
      const data = docSnap.data();
      const photos = Array.isArray(data.photos) ? data.photos : [];
      if (!photos.length) return;
      const kept = photos.filter((ph) => Number(ph.expiresAtMs) > nowMs);
      if (kept.length !== photos.length) {
        if (kept.length === 0 && !String(data.text || '').trim()) {
          batch.delete(docSnap.ref);
        } else {
          batch.update(docSnap.ref, {
            photos: kept,
            images: kept.map((p) => p.url),
            img: kept[0]?.url || '',
          });
        }
        changed += 1;
      }
    });

    if (changed > 0) await batch.commit();
  }
);
