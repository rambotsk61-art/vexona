import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {
  createFirebaseOtpAuthService,
  buildOtpEmailTemplate,
  OTP_TTL_MS,
  OTP_RESEND_COOLDOWN_MS,
} from '../src/security/firebase_otp_auth.js';

process.env.NODE_ENV = 'test';

function computeTotp(base32Secret, unixSec) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const clean = String(base32Secret || '').replace(/=+$/, '').toUpperCase();
  let bits = '';
  for (const ch of clean) {
    const idx = alphabet.indexOf(ch);
    if (idx < 0) continue;
    bits += idx.toString(2).padStart(5, '0');
  }
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes.push(parseInt(bits.slice(i, i + 8), 2));
  }
  const key = Buffer.from(bytes);
  const counter = Math.floor(unixSec / 30);
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter), 0);
  const hmac = crypto.createHmac('sha1', key).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code = ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(code % 1_000_000).padStart(6, '0');
}

test('1, 2, 3, 4 & 5. Registration, email OTP template, 180s expiry, single-use, and resend invalidates old code', async () => {
  const sent = [];
  const auth = createFirebaseOtpAuthService({
    superAdminEmail: 'owner@lobiyogo.test',
    emailSender: async (msg) => { sent.push(msg); },
  });
  const t0 = Date.UTC(2026, 11, 28, 12, 0, 0);

  // Registration requires matching strong app-specific password
  assert.equal((await auth.registerStart({ email: 'ali@test.com', password: 'Strong!Password123', passwordConfirm: 'Other!123', nowMs: t0 })).ok, false);
  assert.equal((await auth.registerStart({ email: 'ali@test.com', password: 'weak', passwordConfirm: 'weak', nowMs: t0 })).ok, false);

  const reg = await auth.registerStart({ email: 'ali@test.com', password: 'Strong!Password123', passwordConfirm: 'Strong!Password123', ip: '1.1.1.1', nowMs: t0 });
  assert.equal(reg.ok, true);
  assert.equal(reg.expiresInSec, 180);
  const code1 = reg._debugOtpForTests;

  // Email template check
  const mail = buildOtpEmailTemplate({ code: code1, purpose: 'login' });
  assert.match(mail.subject, /Giriş Doğrulama Kodunuz/);
  assert.match(mail.text, /3 dakika boyunca geçerlidir/);
  assert.match(mail.text, /kimseyle paylaşmayın/);

  // Cooldown enforced (60s)
  const tooSoon = auth.resendChallenge({ challengeId: reg.challengeId, nowMs: t0 + 10_000 });
  assert.equal(tooSoon.ok, false);
  assert.equal(tooSoon.error, 'otp_cooldown');

  // Resend after 60s invalidates old code
  const resent = auth.resendChallenge({ challengeId: reg.challengeId, nowMs: t0 + OTP_RESEND_COOLDOWN_MS + 1000 });
  assert.equal(resent.ok, true);
  const oldTry = auth.verifyChallenge({ challengeId: reg.challengeId, code: code1, nowMs: t0 + OTP_RESEND_COOLDOWN_MS + 2000 });
  assert.equal(oldTry.ok, false);
  assert.equal(oldTry.error, 'otp_invalidated_by_resend');

  // Expired OTP rejected after 180s
  const expired = auth.verifyChallenge({
    challengeId: resent.challengeId,
    code: resent._debugOtpForTests,
    nowMs: t0 + OTP_RESEND_COOLDOWN_MS + 1000 + OTP_TTL_MS + 1000,
  });
  assert.equal(expired.ok, false);
  assert.equal(expired.error, 'otp_expired');

  // Fresh resend & valid verification
  const fresh = auth.resendChallenge({ challengeId: resent.challengeId, nowMs: t0 + 300_000 });
  const verified = auth.verifyChallenge({ challengeId: fresh.challengeId, code: fresh._debugOtpForTests, nowMs: t0 + 310_000 });
  assert.equal(verified.ok, true);
  assert.equal(verified.user.emailVerified, true);
  assert.equal(verified.customClaims.otp_verified, true);
  assert.equal(verified.user.role, 'user');

  // Used code cannot be reused
  const reuse = auth.verifyChallenge({ challengeId: fresh.challengeId, code: fresh._debugOtpForTests, nowMs: t0 + 311_000 });
  assert.equal(reuse.ok, false);
  assert.equal(reuse.error, 'otp_already_used');
});

test('6, 7 & 18. Wrong password blocked, password alone NEVER issues session, 5 wrong OTPs lock out', async () => {
  const auth = createFirebaseOtpAuthService();
  const t0 = Date.UTC(2026, 11, 28, 12, 0, 0);

  const reg = await auth.registerStart({ email: 'veli@test.com', password: 'Strong!Password123', passwordConfirm: 'Strong!Password123', nowMs: t0 });
  auth.verifyChallenge({ challengeId: reg.challengeId, code: reg._debugOtpForTests, nowMs: t0 + 5_000 });

  // Wrong password rejected
  const badPw = await auth.loginStart({ email: 'veli@test.com', password: 'Wrong!Password999', nowMs: t0 + 120_000 });
  assert.equal(badPw.ok, false);
  assert.equal(badPw.error, 'invalid_credentials');

  // Correct password starts OTP challenge WITHOUT issuing a session token
  const login = await auth.loginStart({ email: 'veli@test.com', password: 'Strong!Password123', nowMs: t0 + 121_000 });
  assert.equal(login.ok, true);
  assert.equal(login.requiresOtp, true);
  assert.equal(login.sessionIssued, false);
  assert.equal(login.sessionToken, undefined);

  // 5 wrong OTP attempts trigger lockout
  for (let i = 0; i < 4; i++) {
    const r = auth.verifyChallenge({ challengeId: login.challengeId, code: '000000', nowMs: t0 + 122_000 + i });
    assert.equal(r.ok, false);
    assert.equal(r.error, 'otp_invalid');
  }
  const fifth = auth.verifyChallenge({ challengeId: login.challengeId, code: '000000', nowMs: t0 + 123_000 });
  assert.equal(fifth.ok, false);
  assert.equal(fifth.error, 'otp_locked_out');

  // Locked account cannot even start a new login immediately
  const locked = await auth.loginStart({ email: 'veli@test.com', password: 'Strong!Password123', nowMs: t0 + 190_000 });
  assert.equal(locked.ok, false);
  assert.equal(locked.error, 'account_temporarily_locked');
});

test('10, 11, 14, 15 & 19. 4-tier RBAC, Super Admin TOTP 2nd MFA, no role escalation, finance lock, KVKK deletion & secret-free logs', async () => {
  const auth = createFirebaseOtpAuthService({ superAdminEmail: 'super@lobiyogo.test' });
  const t0 = Date.UTC(2026, 11, 28, 12, 0, 0);

  // Register Super Admin + Normal User
  const sr = await auth.registerStart({ email: 'super@lobiyogo.test', password: 'Super!Password999', passwordConfirm: 'Super!Password999', nowMs: t0 });
  const sAuth = auth.verifyChallenge({ challengeId: sr.challengeId, code: sr._debugOtpForTests, nowMs: t0 + 1000 });
  assert.equal(sAuth.user.role, 'super_admin');

  const ur = await auth.registerStart({ email: 'user@lobiyogo.test', password: 'User!Password999', passwordConfirm: 'User!Password999', nowMs: t0 });
  const uAuth = auth.verifyChallenge({ challengeId: ur.challengeId, code: ur._debugOtpForTests, nowMs: t0 + 1000 });
  assert.equal(uAuth.user.role, 'user');

  // Normal user CANNOT access admin panel, finance, or elevate role
  assert.equal(auth.canAccessAdminPanel(uAuth.sessionToken, t0 + 2000).ok, false);
  assert.equal(auth.canAccessFinance(uAuth.sessionToken, t0 + 2000).ok, false);
  assert.equal(auth.setRole({ actorToken: uAuth.sessionToken, targetUserId: uAuth.user.id, newRole: 'admin', nowMs: t0 + 2000 }).ok, false);

  // Super Admin assigns Moderator role
  const promoted = auth.setRole({ actorToken: sAuth.sessionToken, targetUserId: uAuth.user.id, newRole: 'moderator', nowMs: t0 + 2000 });
  assert.equal(promoted.ok, true);
  assert.equal(promoted.user.role, 'moderator');

  // Moderator logs in again with OTP -> can access admin/mod panel, CANNOT access finance or elevate to admin
  const ml = await auth.loginStart({ email: 'user@lobiyogo.test', password: 'User!Password999', nowMs: t0 + 120_000 });
  const mAuth = auth.verifyChallenge({ challengeId: ml.challengeId, code: ml._debugOtpForTests, nowMs: t0 + 121_000 });
  assert.equal(auth.canAccessAdminPanel(mAuth.sessionToken, t0 + 122_000).ok, true);
  assert.equal(auth.canAccessFinance(mAuth.sessionToken, t0 + 122_000).ok, false);
  assert.equal(auth.setRole({ actorToken: mAuth.sessionToken, targetUserId: mAuth.user.id, newRole: 'admin', nowMs: t0 + 122_000 }).ok, false);

  // Super Admin enables TOTP 2nd MFA -> OTP alone is no longer enough!
  auth.enableAdminTotp({ userId: sAuth.user.id });
  const sl = await auth.loginStart({ email: 'super@lobiyogo.test', password: 'Super!Password999', nowMs: t0 + 240_000 });
  const noTotp = auth.verifyChallenge({ challengeId: sl.challengeId, code: sl._debugOtpForTests, nowMs: t0 + 241_000 });
  assert.equal(noTotp.ok, false);
  assert.equal(noTotp.error, 'admin_mfa_required');

  // With valid TOTP + email OTP -> succeeds with mfa_level: 2!
  const totpSecret = auth._getUserTotpSecretForTests(sAuth.user.id);
  const validTotp = computeTotp(totpSecret, Math.floor((t0 + 242_000) / 1000));
  const withTotp = auth.verifyChallenge({ challengeId: sl.challengeId, code: sl._debugOtpForTests, totpCode: validTotp, nowMs: t0 + 242_000 });
  assert.equal(withTotp.ok, true);
  assert.equal(withTotp.customClaims.mfa_level, 2);

  // Audit logs NEVER contain plaintext passwords or 6-digit OTPs
  const logsRes = auth.getAuditLogs(withTotp.sessionToken, t0 + 243_000);
  assert.equal(logsRes.ok, true);
  const serializedLogs = JSON.stringify(logsRes.logs);
  assert.equal(serializedLogs.includes('Super!Password999'), false);
  assert.equal(serializedLogs.includes(sl._debugOtpForTests), false);

  // KVKK self account deletion works and invalidates session
  const del = auth.deleteUserAccount({ actorToken: mAuth.sessionToken, nowMs: t0 + 244_000 });
  assert.equal(del.ok, true);
  assert.equal(auth.authenticateSession(mAuth.sessionToken, t0 + 245_000).ok, false);
});

test('8, 9, 12, 13, 16, 17 & 20. Firestore/Storage rules & Cloud Functions enforce OTP claim, RBAC, App Check & default deny', () => {
  const fsRules = fs.readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8');
  const stRules = fs.readFileSync(new URL('../../storage.rules', import.meta.url), 'utf8');
  const fnCode = fs.readFileSync(new URL('../../functions/index.js', import.meta.url), 'utf8');

  // Firestore rules checks
  assert.match(fsRules, /request\.auth\.token\.get\('otp_verified', false\) == true/);
  assert.match(fsRules, /match \/otp_challenges\/\{challengeId\}[\s\S]*allow read, write: if false;/);
  assert.match(fsRules, /match \/photo_credit_wallets\/\{userId\}[\s\S]*allow write: if false;/);
  assert.match(fsRules, /match \/payments\/\{paymentId\}[\s\S]*allow write: if false;/);
  assert.match(fsRules, /match \/security_audit_logs\/\{logId\}[\s\S]*allow write: if false;/);
  assert.match(fsRules, /areImmutableFieldsUnchanged\(\[\s*'uid', 'profileId', 'role', 'lobyGold', 'photoCredits'/);
  assert.match(fsRules, /request\.auth\.uid in resource\.data\.participants/);
  assert.match(fsRules, /match \/\{document=\*\*\}[\s\S]*allow read, write: if false;/);

  // Storage rules checks
  assert.match(stRules, /request\.auth\.token\.get\('otp_verified', false\) == true/);
  assert.match(stRules, /5 \* 1024 \* 1024/);
  assert.match(stRules, /image\/jpeg/);
  assert.match(stRules, /match \/\{allPaths=\*\*\}[\s\S]*allow read, write: if false;/);

  // Cloud Functions checks
  assert.match(fnCode, /enforceAppCheck:\s*true/);
  assert.match(fnCode, /defineSecret\('OTP_HMAC_SECRET'\)/);
  assert.match(fnCode, /defineSecret\('EMAIL_API_KEY'\)/);
  assert.match(fnCode, /defineSecret\('SUPER_ADMIN_EMAIL'\)/);
  assert.match(fnCode, /createCustomToken/);
  assert.match(fnCode, /sweepExpiredFeedPhotos/);
});
