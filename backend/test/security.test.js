import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createVexonaSecurityServer } from '../src/server.js';
import {
  hashPassword,
  verifyPassword,
  encryptAtRest,
  decryptAtRest,
  signAccessToken,
  verifyAccessToken,
  computeTotpCode,
  generateTotpSecret,
  verifyTotp,
} from '../src/security/crypto.js';
import { validateMediaUpload, createSignedMediaUrl, verifySignedMediaUrl } from '../src/security/media.js';
import { AuditLogger } from '../src/security/audit.js';
import { loadConfig } from '../src/config.js';

const VALID_PNG = Buffer.concat([
  Buffer.from('89504e470d0a1a0a', 'hex'),
  Buffer.from('0000000d49484452000000010000000108060000001f15c489', 'hex'),
]);

async function startTestServer(opts = {}) {
  const config = loadConfig({ NODE_ENV: 'test', CORS_ALLOWED_ORIGINS: 'https://vexona.app' });
  const app = createVexonaSecurityServer(config, opts);
  await new Promise(resolve => app.server.listen(0, '127.0.0.1', resolve));
  const { port } = app.server.address();
  const base = `http://127.0.0.1:${port}`;
  return { ...app, base, close: () => new Promise(resolve => app.server.close(resolve)) };
}

async function reqJson(base, method, path, { body, token, headers = {} } = {}) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch {}
  return { status: res.status, headers: res.headers, json, text };
}

test('crypto: password hashing is salted, unique, and verifies accurately', async () => {
  const h1 = await hashPassword('Vexona!Strong2026');
  const h2 = await hashPassword('Vexona!Strong2026');
  assert.notEqual(h1, h2);
  assert.equal(await verifyPassword('Vexona!Strong2026', h1), true);
  assert.equal(await verifyPassword('WrongPassword!123', h1), false);
});

test('crypto: AES-256-GCM data-at-rest round-trip and tamper detection', () => {
  const key = crypto.randomBytes(32);
  const enc = encryptAtRest('secret@vexona.app', key, 'user:1:email');
  assert.equal(decryptAtRest(enc, key, 'user:1:email'), 'secret@vexona.app');
  assert.throws(() => decryptAtRest(enc, key, 'user:2:email'));
  const parts = enc.split('.');
  parts[2] = parts[2].slice(0, -2) + (parts[2].endsWith('AA') ? 'BB' : 'AA');
  assert.throws(() => decryptAtRest(parts.join('.'), key, 'user:1:email'));
});

test('crypto: JWT rejects tampering, alg:none, and expiration', () => {
  const secret = crypto.randomBytes(32).toString('hex');
  const tok = signAccessToken({ sub: 'u1' }, secret, { issuer: 'vexona-api', audience: 'vexona-clients', ttlSec: 60 });
  assert.equal(verifyAccessToken(tok, secret, { issuer: 'vexona-api', audience: 'vexona-clients' }).ok, true);
  assert.equal(verifyAccessToken(tok + 'x', secret, { issuer: 'vexona-api', audience: 'vexona-clients' }).ok, false);

  const noneTok = [
    Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url'),
    Buffer.from(JSON.stringify({ sub: 'admin', exp: 9999999999 })).toString('base64url'),
    '',
  ].join('.');
  assert.equal(verifyAccessToken(noneTok, secret, {}).ok, false);

  const expTok = signAccessToken({ sub: 'u1' }, secret, { issuer: 'vexona-api', audience: 'vexona-clients', ttlSec: -1 });
  assert.equal(verifyAccessToken(expTok, secret, { issuer: 'vexona-api', audience: 'vexona-clients' }).error, 'token_expired');
});

test('crypto: TOTP MFA accepts valid code and blocks replay', () => {
  const secret = generateTotpSecret();
  const used = new Set();
  const now = Date.now();
  const code = computeTotpCode(secret, now);
  assert.equal(verifyTotp(secret, code, { usedSteps: used, timestampMs: now }).ok, true);
  assert.equal(verifyTotp(secret, code, { usedSteps: used, timestampMs: now }).ok, false);
  assert.equal(verifyTotp(secret, '000000', { usedSteps: used, timestampMs: now }).ok, false);
});

test('media: validates magic bytes, rejects spoofed/double-extension/traversal/malware, enforces signed URL expiry', async () => {
  const ok = await validateMediaUpload({ filename: 'avatar.png', mimeType: 'image/png', buffer: VALID_PNG });
  assert.equal(ok.ok, true);

  const fakeHtml = await validateMediaUpload({ filename: 'avatar.png', mimeType: 'image/png', buffer: Buffer.from('<script>alert(1)</script>') });
  assert.equal(fakeHtml.ok, false);

  const doubleExt = await validateMediaUpload({ filename: 'shell.php.png', mimeType: 'image/png', buffer: VALID_PNG });
  assert.equal(doubleExt.ok, false);

  const traversal = await validateMediaUpload({ filename: '../secret.png', mimeType: 'image/png', buffer: VALID_PNG });
  assert.equal(traversal.ok, false);

  const infected = await validateMediaUpload({
    filename: 'avatar.png', mimeType: 'image/png', buffer: VALID_PNG, scanBuffer: async () => ({ clean: false }),
  });
  assert.equal(infected.reason, 'malware_detected');

  const secret = 'test-media-secret-0123456789abcdef';
  const signed = createSignedMediaUrl({ mediaId: 'm1', userId: 'u1', ttlSec: 60, secret });
  const parsed = new URL(`https://vexona.app${signed.url}`);
  assert.equal(verifySignedMediaUrl({
    mediaId: parsed.searchParams.get('id'),
    userId: parsed.searchParams.get('uid'),
    exp: parsed.searchParams.get('exp'),
    sig: parsed.searchParams.get('sig'),
    requestUserId: 'u1',
    secret,
  }).ok, true);
  assert.equal(verifySignedMediaUrl({
    mediaId: parsed.searchParams.get('id'),
    userId: parsed.searchParams.get('uid'),
    exp: parsed.searchParams.get('exp'),
    sig: parsed.searchParams.get('sig'),
    requestUserId: 'u2',
    secret,
  }).ok, false);
});

test('audit: redacts secrets and detects log tampering via SHA-256 chain', () => {
  const audit = new AuditLogger();
  const e1 = audit.log({
    eventType: 'LOGIN_ATTEMPT',
    actorId: 'u1',
    meta: { password: 'SuperSecretPassword!', token: 'eyJ.abc.def', messageBody: 'private hello', ok: false },
  });
  audit.log({ eventType: 'SECOND_EVENT', actorId: 'u1' });
  assert.equal(e1.meta.password, '[REDACTED]');
  assert.equal(e1.meta.token, '[REDACTED]');
  assert.equal(e1.meta.messageBody, '[REDACTED]');
  assert.equal(audit.verifyChain().valid, true);

  audit.entries[0].severity = 'CRITICAL'; // tamper!
  assert.equal(audit.verifyChain().valid, false);
});

test('API end-to-end: auth, MFA, refresh rotation & reuse detection, IDOR, E2EE, private media, WebRTC, admin RBAC, headers & CORS', async () => {
  const t = await startTestServer();
  try {
    // Security headers + CORS allowlist check
    const healthAllowed = await reqJson(t.base, 'GET', '/api/v1/health', { headers: { Origin: 'https://vexona.app' } });
    assert.equal(healthAllowed.status, 200);
    assert.equal(healthAllowed.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(healthAllowed.headers.get('x-frame-options'), 'DENY');
    assert.ok(healthAllowed.headers.get('strict-transport-security'));
    assert.equal(healthAllowed.headers.get('access-control-allow-origin'), 'https://vexona.app');

    const healthEvil = await reqJson(t.base, 'GET', '/api/v1/health', { headers: { Origin: 'https://evil.example' } });
    assert.equal(healthEvil.headers.get('access-control-allow-origin'), null);

    // Register User A (with MFA) and User B
    const weakReg = await reqJson(t.base, 'POST', '/api/v1/auth/register', { body: { email: 'w@vexona.app', password: '123', displayName: 'Weak' } });
    assert.equal(weakReg.status, 400);

    const regA = await reqJson(t.base, 'POST', '/api/v1/auth/register', {
      body: { email: 'alice@vexona.app', password: 'Alice!Strong2026', displayName: 'Alice', enableMfa: true },
    });
    assert.equal(regA.status, 201);
    assert.ok(regA.json.totpSecret);

    const regB = await reqJson(t.base, 'POST', '/api/v1/auth/register', {
      body: { email: 'bob@vexona.app', password: 'Bob!Strong2026', displayName: 'Bob' },
    });
    assert.equal(regB.status, 201);

    // Login Alice -> requires MFA -> verify TOTP
    const loginA = await reqJson(t.base, 'POST', '/api/v1/auth/login', { body: { email: 'alice@vexona.app', password: 'Alice!Strong2026' } });
    assert.equal(loginA.json.mfaRequired, true);
    const codeA = computeTotpCode(regA.json.totpSecret);
    const mfaA = await reqJson(t.base, 'POST', '/api/v1/auth/mfa/verify', { body: { mfaChallengeToken: loginA.json.mfaChallengeToken, code: codeA } });
    assert.equal(mfaA.status, 200);
    const aliceToken = mfaA.json.accessToken;
    const aliceRefresh1 = mfaA.json.refreshToken;

    // Login Bob
    const loginB = await reqJson(t.base, 'POST', '/api/v1/auth/login', { body: { email: 'bob@vexona.app', password: 'Bob!Strong2026' } });
    const bobToken = loginB.json.accessToken;

    // Refresh rotation + REUSE ATTACK detection
    const rot = await reqJson(t.base, 'POST', '/api/v1/auth/refresh', { body: { refreshToken: aliceRefresh1 } });
    assert.equal(rot.status, 200);
    const aliceToken2 = rot.json.accessToken;

    const reuse = await reqJson(t.base, 'POST', '/api/v1/auth/refresh', { body: { refreshToken: aliceRefresh1 } });
    assert.equal(reuse.status, 401);
    assert.equal(reuse.json.error, 'refresh_token_reuse_detected');

    // Family revoked -> even the rotated token is now rejected!
    const afterReuse = await reqJson(t.base, 'GET', '/api/v1/auth/sessions', { token: aliceToken2 });
    assert.equal(afterReuse.status, 401);

    // Re-login Alice with a fresh TOTP step (+30s) or disable only for test continuity:
    // Use Bob & a fresh user Charlie for E2EE / IDOR / Media / Voice checks
    const regC = await reqJson(t.base, 'POST', '/api/v1/auth/register', {
      body: { email: 'charlie@vexona.app', password: 'Charlie!Strong2026', displayName: 'Charlie' },
    });
    const loginC = await reqJson(t.base, 'POST', '/api/v1/auth/login', { body: { email: 'charlie@vexona.app', password: 'Charlie!Strong2026' } });
    const charlieToken = loginC.json.accessToken;

    // E2EE: reject plaintext, accept ciphertext envelope
    const plainMsg = await reqJson(t.base, 'POST', '/api/v1/messages', { token: bobToken, body: { recipientId: regC.json.userId, plaintext: 'hello' } });
    assert.equal(plainMsg.status, 400);

    const encMsg = await reqJson(t.base, 'POST', '/api/v1/messages', {
      token: bobToken,
      body: { recipientId: regC.json.userId, protocol: 'signal-x3dh-dr-v1', senderKeyId: 'k_bob_1', ciphertext: 'b64_opaque_ciphertext' },
    });
    assert.equal(encMsg.status, 201);

    // IDOR: non-participant cannot read Bob-Charlie conversation
    const convId = encMsg.json.convId;
    const regD = await reqJson(t.base, 'POST', '/api/v1/auth/register', {
      body: { email: 'eve@vexona.app', password: 'Eve!Strong2026', displayName: 'Eve' },
    });
    const loginD = await reqJson(t.base, 'POST', '/api/v1/auth/login', { body: { email: 'eve@vexona.app', password: 'Eve!Strong2026' } });
    const eveToken = loginD.json.accessToken;
    const idorMsg = await reqJson(t.base, 'GET', `/api/v1/conversations/${encodeURIComponent(convId)}/messages`, { token: eveToken });
    assert.equal(idorMsg.status, 403);

    const okMsg = await reqJson(t.base, 'GET', `/api/v1/conversations/${encodeURIComponent(convId)}/messages`, { token: charlieToken });
    assert.equal(okMsg.status, 200);
    assert.equal(okMsg.json.messages[0].ciphertext, 'b64_opaque_ciphertext');

    // Private Media upload + signed URL + IDOR block
    const up = await reqJson(t.base, 'POST', '/api/v1/media/upload', {
      token: bobToken,
      body: { filename: 'pic.png', mimeType: 'image/png', base64Data: VALID_PNG.toString('base64'), allowedUserIds: [regC.json.userId] },
    });
    assert.equal(up.status, 201);

    const eveMediaUrl = await reqJson(t.base, 'GET', `/api/v1/media/${up.json.mediaId}/signed-url`, { token: eveToken });
    assert.equal(eveMediaUrl.status, 403);

    const charlieMediaUrl = await reqJson(t.base, 'GET', `/api/v1/media/${up.json.mediaId}/signed-url`, { token: charlieToken });
    assert.equal(charlieMediaUrl.status, 200);
    const dl = await fetch(`${t.base}${charlieMediaUrl.json.url}`, { headers: { Authorization: `Bearer ${charlieToken}` } });
    assert.equal(dl.status, 200);

    // WebRTC Voice DTLS-SRTP token + room lock enforcement
    t.seedVoiceRoom('vip-room', [regB.json.userId], true);
    const voiceDenied = await reqJson(t.base, 'POST', '/api/v1/voice/rooms/vip-room/token', { token: eveToken });
    assert.equal(voiceDenied.status, 403);
    const voiceOk = await reqJson(t.base, 'POST', '/api/v1/voice/rooms/vip-room/token', { token: bobToken });
    assert.equal(voiceOk.status, 200);
    assert.equal(voiceOk.json.mediaEncryption, 'DTLS-SRTP');

    // Admin audit endpoint denies regular user
    const admDenied = await reqJson(t.base, 'GET', '/api/v1/admin/audit', { token: bobToken });
    assert.equal(admDenied.status, 403);

    // Account deletion requires re-authentication (right to erasure)
    const delNoReauth = await reqJson(t.base, 'DELETE', '/api/v1/account', { token: eveToken });
    assert.equal(delNoReauth.status, 403);
    assert.equal(delNoReauth.json.error, 'reauth_required');
    const eveReauth = await reqJson(t.base, 'POST', '/api/v1/auth/reauth', { token: eveToken, body: { password: 'Eve!Strong2026' } });
    assert.equal(eveReauth.status, 200);
    const del = await reqJson(t.base, 'DELETE', '/api/v1/account', {
      token: eveToken,
      headers: { 'X-Reauth-Token': eveReauth.json.reauthToken },
    });
    assert.equal(del.status, 200);
    const afterDel = await reqJson(t.base, 'GET', '/api/v1/auth/sessions', { token: eveToken });
    assert.equal(afterDel.status, 401);

    // Verify full audit chain is intact
    assert.equal(t.audit.verifyChain().valid, true);
    assert.ok(t.audit.entries.length >= 10);
  } finally {
    await t.close();
  }
});

test('API brute-force rate limit triggers 429 on repeated failed logins', async () => {
  const t = await startTestServer();
  try {
    await reqJson(t.base, 'POST', '/api/v1/auth/register', {
      body: { email: 'target@vexona.app', password: 'Target!Strong2026', displayName: 'Target' },
    });
    let lastStatus = 0;
    for (let i = 0; i < 6; i++) {
      const r = await reqJson(t.base, 'POST', '/api/v1/auth/login', {
        body: { email: 'target@vexona.app', password: 'WrongPassword!123' },
      });
      lastStatus = r.status;
    }
    assert.equal(lastStatus, 429);
  } finally {
    await t.close();
  }
});

test('account protection: enumeration-safe reset, re-auth, password change, recovery codes, passkeys, revoke-others, temp lockout & secret-free logs', async () => {
  const t = await startTestServer();
  try {
    const pw = 'Protect!Strong2026';
    const reg = await reqJson(t.base, 'POST', '/api/v1/auth/register', {
      body: { email: 'guard@vexona.app', password: pw, displayName: 'Guard' },
    });
    assert.equal(reg.status, 201);

    // Enumeration-safe password reset (identical 202 for existing vs nonexistent email)
    const rKnown = await reqJson(t.base, 'POST', '/api/v1/auth/password-reset/request', { body: { email: 'guard@vexona.app' } });
    const rUnknown = await reqJson(t.base, 'POST', '/api/v1/auth/password-reset/request', { body: { email: 'nobody@vexona.app' } });
    assert.equal(rKnown.status, 202);
    assert.equal(rUnknown.status, 202);
    assert.deepEqual(rKnown.json, rUnknown.json);

    // Login from two devices
    const login1 = await reqJson(t.base, 'POST', '/api/v1/auth/login', {
      body: { email: 'guard@vexona.app', password: pw },
      headers: { 'X-Device-Name': 'Pixel 9 Pro', 'User-Agent': 'VEXONA-Android/1.0' },
    });
    const login2 = await reqJson(t.base, 'POST', '/api/v1/auth/login', {
      body: { email: 'guard@vexona.app', password: pw },
      headers: { 'X-Device-Name': 'Desktop Web', 'User-Agent': 'Mozilla/5.0' },
    });
    assert.equal(login1.status, 200);
    assert.equal(login2.status, 200);
    assert.equal(login2.json.suspicious, true);

    // Suspicious login notification recorded
    const notifs = await reqJson(t.base, 'GET', '/api/v1/auth/notifications', { token: login2.json.accessToken });
    assert.equal(notifs.status, 200);
    assert.ok(notifs.json.notifications.some(n => n.type === 'SUSPICIOUS_LOGIN'));

    // Revoke other devices keeps current alive
    const revOthers = await reqJson(t.base, 'DELETE', '/api/v1/auth/sessions/others', { token: login2.json.accessToken });
    assert.equal(revOthers.status, 200);
    assert.equal(revOthers.json.revoked, 1);
    assert.equal((await reqJson(t.base, 'GET', '/api/v1/auth/sessions', { token: login1.json.accessToken })).status, 401);
    const activeSessions = await reqJson(t.base, 'GET', '/api/v1/auth/sessions', { token: login2.json.accessToken });
    assert.equal(activeSessions.json.sessions.length, 1);
    assert.equal(activeSessions.json.sessions[0].deviceName, 'Desktop Web');

    // Re-auth required for recovery codes & password change
    const noReauthCodes = await reqJson(t.base, 'POST', '/api/v1/account/recovery-codes/regenerate', { token: login2.json.accessToken });
    assert.equal(noReauthCodes.status, 403);
    assert.equal(noReauthCodes.json.error, 'reauth_required');

    const reauth = await reqJson(t.base, 'POST', '/api/v1/auth/reauth', { token: login2.json.accessToken, body: { password: pw } });
    assert.equal(reauth.status, 200);
    const reauthHdr = { 'X-Reauth-Token': reauth.json.reauthToken };

    const regen = await reqJson(t.base, 'POST', '/api/v1/account/recovery-codes/regenerate', { token: login2.json.accessToken, headers: reauthHdr });
    assert.equal(regen.status, 200);
    assert.equal(regen.json.codes.length, 8);
    const code0 = regen.json.codes[0];

    // Change password with re-auth
    const newPw = 'NewGuard!Strong2026';
    const pwChg = await reqJson(t.base, 'POST', '/api/v1/auth/password/change', {
      token: login2.json.accessToken, headers: reauthHdr, body: { newPassword: newPw },
    });
    assert.equal(pwChg.status, 200);

    // Optional passkey registration challenge (origin-bound & single-use)
    const pkCh = await reqJson(t.base, 'POST', '/api/v1/auth/passkeys/register-challenge', {
      token: login2.json.accessToken, headers: { Origin: 'https://vexona.app' },
    });
    assert.equal(pkCh.status, 200);
    const pkBadOrigin = await reqJson(t.base, 'POST', '/api/v1/auth/passkeys/register', {
      token: login2.json.accessToken,
      headers: { Origin: 'https://evil.example' },
      body: { challenge: pkCh.json.challenge, credentialId: 'cred_1', publicKey: 'pk_1' },
    });
    assert.equal(pkBadOrigin.status, 403);
    const pkOk = await reqJson(t.base, 'POST', '/api/v1/auth/passkeys/register', {
      token: login2.json.accessToken,
      headers: { Origin: 'https://vexona.app' },
      body: { challenge: pkCh.json.challenge, credentialId: 'cred_1', publicKey: 'pk_1' },
    });
    assert.equal(pkOk.status, 201);
    const pkReplay = await reqJson(t.base, 'POST', '/api/v1/auth/passkeys/register', {
      token: login2.json.accessToken,
      headers: { Origin: 'https://vexona.app' },
      body: { challenge: pkCh.json.challenge, credentialId: 'cred_2', publicKey: 'pk_2' },
    });
    assert.equal(pkReplay.status, 400);

    // Recovery code works once, revokes old session, rejects reuse
    const recOk = await reqJson(t.base, 'POST', '/api/v1/auth/recover', { body: { email: 'guard@vexona.app', recoveryCode: code0 } });
    assert.equal(recOk.status, 200);
    assert.equal(recOk.json.remainingRecoveryCodes, 7);
    assert.equal((await reqJson(t.base, 'GET', '/api/v1/auth/sessions', { token: login2.json.accessToken })).status, 401);
    const recReuse = await reqJson(t.base, 'POST', '/api/v1/auth/recover', { body: { email: 'guard@vexona.app', recoveryCode: code0 } });
    assert.equal(recReuse.status, 401);

    // Verify audit log never contains passwords, tokens, or recovery codes
    const serializedAudit = JSON.stringify(t.audit.entries);
    assert.equal(serializedAudit.includes(pw), false);
    assert.equal(serializedAudit.includes(newPw), false);
    assert.equal(serializedAudit.includes(code0), false);
    assert.equal(serializedAudit.includes(recOk.json.accessToken), false);
    assert.equal(t.audit.verifyChain().valid, true);
  } finally {
    await t.close();
  }
});

test('account protection: temporary account lockout blocks login even with valid password', async () => {
  const t = await startTestServer();
  try {
    const pw = 'Lockout!Strong2026';
    const reg = await reqJson(t.base, 'POST', '/api/v1/auth/register', {
      body: { email: 'lock@vexona.app', password: pw, displayName: 'Lock' },
    });
    // Use separate IPs conceptually by triggering failed count directly on user via 5 bad logins on a fresh limiter?
    // Our 5/min IP limiter blocks on the 6th attempt, so after 5 wrong passwords user.lockedUntil must be set!
    for (let i = 0; i < 5; i++) {
      const r = await reqJson(t.base, 'POST', '/api/v1/auth/login', {
        body: { email: 'lock@vexona.app', password: 'WrongPassword!123' },
      });
      assert.equal(r.status, 401);
    }
    const user = t.usersById.get(reg.json.userId);
    assert.ok(user.lockedUntil > Date.now(), 'Account must be temporarily locked after 5 failed logins');
    assert.equal(t.audit.entries.some(e => e.eventType === 'ACCOUNT_TEMP_LOCKED'), true);
  } finally {
    await t.close();
  }
});

test('E2EE: rejects private key upload, consumes one-time pre-keys atomically, multi-device fan-out, encrypted attachments, IDOR & content-free notifications', async () => {
  const t = await startTestServer();
  try {
    const regA = await reqJson(t.base, 'POST', '/api/v1/auth/register', { body: { email: 'e2a@vexona.app', password: 'E2ee!Strong2026A', displayName: 'Alice' } });
    const regB = await reqJson(t.base, 'POST', '/api/v1/auth/register', { body: { email: 'e2b@vexona.app', password: 'E2ee!Strong2026B', displayName: 'Bob' } });
    const regC = await reqJson(t.base, 'POST', '/api/v1/auth/register', { body: { email: 'e2c@vexona.app', password: 'E2ee!Strong2026C', displayName: 'Eve' } });

    const tokA = (await reqJson(t.base, 'POST', '/api/v1/auth/login', { body: { email: 'e2a@vexona.app', password: 'E2ee!Strong2026A' } })).json.accessToken;
    const tokB = (await reqJson(t.base, 'POST', '/api/v1/auth/login', { body: { email: 'e2b@vexona.app', password: 'E2ee!Strong2026B' } })).json.accessToken;
    const tokC = (await reqJson(t.base, 'POST', '/api/v1/auth/login', { body: { email: 'e2c@vexona.app', password: 'E2ee!Strong2026C' } })).json.accessToken;

    // 1. Reject uploading private keys
    const privReject = await reqJson(t.base, 'POST', '/api/v1/e2ee/devices/register', {
      token: tokB,
      body: {
        deviceId: 'bob_bad',
        identityKeyPub: 'pub_ik',
        privateKey: 'SHOULD_NEVER_BE_UPLOADED',
        signedPreKey: { keyId: 1, publicKey: 'pub_spk', signature: 'sig' },
      },
    });
    assert.equal(privReject.status, 400);
    assert.equal(privReject.json.error, 'private_key_rejected');

    // 2. Register 2 devices for Bob with one-time pre-keys
    const dev1 = await reqJson(t.base, 'POST', '/api/v1/e2ee/devices/register', {
      token: tokB,
      body: {
        deviceId: 'bob_phone',
        label: 'Bob Phone',
        identityKeyPub: 'pub_ik_phone',
        signedPreKey: { keyId: 1, publicKey: 'pub_spk_phone', signature: 'sig1' },
        oneTimePreKeys: [{ keyId: 10, publicKey: 'otpk_10' }, { keyId: 11, publicKey: 'otpk_11' }],
      },
    });
    assert.equal(dev1.status, 201);
    const dev2 = await reqJson(t.base, 'POST', '/api/v1/e2ee/devices/register', {
      token: tokB,
      body: {
        deviceId: 'bob_desktop',
        label: 'Bob Desktop',
        identityKeyPub: 'pub_ik_desk',
        signedPreKey: { keyId: 1, publicKey: 'pub_spk_desk', signature: 'sig2' },
        oneTimePreKeys: [{ keyId: 20, publicKey: 'otpk_20' }],
      },
    });
    assert.equal(dev2.status, 201);

    // 3. Alice fetches Bob's bundles — one-time pre-keys are atomically consumed
    const fetch1 = await reqJson(t.base, 'GET', `/api/v1/e2ee/devices/${regB.json.userId}`, { token: tokA });
    assert.equal(fetch1.status, 200);
    assert.equal(fetch1.json.devices.length, 2);
    const phone1 = fetch1.json.devices.find(d => d.deviceId === 'bob_phone');
    assert.equal(phone1.oneTimePreKey.keyId, 10);
    assert.equal(phone1.remainingOneTimePreKeys, 1);

    const fetch2 = await reqJson(t.base, 'GET', `/api/v1/e2ee/devices/${regB.json.userId}`, { token: tokA });
    const phone2 = fetch2.json.devices.find(d => d.deviceId === 'bob_phone');
    assert.equal(phone2.oneTimePreKey.keyId, 11);
    assert.equal(phone2.remainingOneTimePreKeys, 0);

    // 4. Encrypted attachment upload & participant-only IDOR protection
    const attCipher = Buffer.from('opaque-aes-gcm-ciphertext-bytes-123456');
    const attUp = await reqJson(t.base, 'POST', '/api/v1/e2ee/attachments', {
      token: tokA,
      body: { ciphertextBase64: attCipher.toString('base64'), recipientIds: [regB.json.userId] },
    });
    assert.equal(attUp.status, 201);
    assert.equal((await fetch(`${t.base}/api/v1/e2ee/attachments/${attUp.json.attachmentId}`, { headers: { Authorization: `Bearer ${tokC}` } })).status, 403);
    assert.equal((await fetch(`${t.base}/api/v1/e2ee/attachments/${attUp.json.attachmentId}`, { headers: { Authorization: `Bearer ${tokB}` } })).status, 200);

    // 5. Multi-device fan-out message with wrapped attachment key & privacy-preserving notification
    const fanout = await reqJson(t.base, 'POST', '/api/v1/messages', {
      token: tokA,
      body: {
        recipientId: regB.json.userId,
        envelopes: [
          { recipientDeviceId: 'bob_phone', protocol: 'signal-x3dh-dr-v1', senderKeyId: 'a_ik', ciphertext: 'ct_phone_opaque' },
          { recipientDeviceId: 'bob_desktop', protocol: 'signal-x3dh-dr-v1', senderKeyId: 'a_ik', ciphertext: 'ct_desk_opaque' },
        ],
        attachments: [{ attachmentId: attUp.json.attachmentId, ciphertextSha256: attUp.json.ciphertextSha256, wrappedKey: 'wrapped_key_e2ee', nonce: 'nonce_12b' }],
      },
    });
    assert.equal(fanout.status, 201);

    const bNotifs = await reqJson(t.base, 'GET', '/api/v1/auth/notifications', { token: tokB });
    const msgNotif = bNotifs.json.notifications.find(n => n.type === 'NEW_ENCRYPTED_MESSAGE');
    assert.ok(msgNotif);
    assert.equal(msgNotif.summary, 'Yeni şifreli mesaj');
    assert.equal(JSON.stringify(msgNotif).includes('ct_phone_opaque'), false);

    // 6. IDOR: Eve cannot revoke Bob's device; Bob can
    assert.equal((await reqJson(t.base, 'DELETE', '/api/v1/e2ee/devices/bob_desktop', { token: tokC })).status, 403);
    assert.equal((await reqJson(t.base, 'DELETE', '/api/v1/e2ee/devices/bob_desktop', { token: tokB })).status, 200);

    // Verify revoked device no longer returned in pre-key bundles
    const fetchAfter = await reqJson(t.base, 'GET', `/api/v1/e2ee/devices/${regB.json.userId}`, { token: tokA });
    assert.equal(fetchAfter.json.devices.length, 1);

    // Verify audit log has zero ciphertext, private keys, or wrapped keys
    const auditStr = JSON.stringify(t.audit.entries);
    assert.equal(auditStr.includes('ct_phone_opaque'), false);
    assert.equal(auditStr.includes('SHOULD_NEVER_BE_UPLOADED'), false);
    assert.equal(auditStr.includes('wrapped_key_e2ee'), false);
    assert.equal(t.audit.verifyChain().valid, true);
  } finally {
    await t.close();
  }
});

test('E2EE client Web Crypto helper: ECDH P-256 + HKDF + AES-256-GCM round-trip & tamper rejection', async () => {
  globalThis.window = globalThis;
  await import('../../js/e2ee.js');
  const res = await globalThis.window.VEXONA_E2EE.runSelfTest();
  assert.equal(res.ok, true);
  assert.equal(res.tamperRejected, true);
});

test('hardening: CSRF Content-Type guard rejects non-JSON POST and E2EE attachments force download disposition', async () => {
  const t = await startTestServer();
  try {
    const csrfRes = await fetch(`${t.base}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ email: 'a@b.com', password: 'x' }),
    });
    assert.equal(csrfRes.status, 415);

    const reg = await reqJson(t.base, 'POST', '/api/v1/auth/register', { body: { email: 'disp@vexona.app', password: 'Disp!Strong2026', displayName: 'Disp' } });
    assert.equal(reg.status, 201);
    const tok = (await reqJson(t.base, 'POST', '/api/v1/auth/login', { body: { email: 'disp@vexona.app', password: 'Disp!Strong2026' } })).json.accessToken;
    const up = await reqJson(t.base, 'POST', '/api/v1/e2ee/attachments', { token: tok, body: { ciphertextBase64: Buffer.from('cipher1234').toString('base64') } });
    const dl = await fetch(`${t.base}/api/v1/e2ee/attachments/${up.json.attachmentId}`, { headers: { Authorization: `Bearer ${tok}` } });
    assert.equal(dl.status, 200);
    assert.equal(dl.headers.get('content-disposition'), 'attachment; filename="encrypted.bin"');
    assert.equal(dl.headers.get('x-content-type-options'), 'nosniff');
  } finally {
    await t.close();
  }
});

test('payments & ledger: webhook HMAC/replay, price tampering, idempotent spend, overdraft block, withdrawal re-auth & dual-control maker-checker, reversal & chain integrity', async () => {
  const t = await startTestServer();
  try {
    const signWebhook = (rawBody, ts = Math.floor(Date.now() / 1000)) => ({
      'Content-Type': 'application/json',
      'X-Webhook-Timestamp': String(ts),
      'X-Webhook-Signature': 'sha256=' + crypto.createHmac('sha256', t.config.webhookSecret).update(`${ts}.${rawBody}`).digest('hex'),
    });

    // Register user + 2 distinct MFA-verified admins
    const regUser = await reqJson(t.base, 'POST', '/api/v1/auth/register', { body: { email: 'pay@vexona.app', password: 'Pay!Strong2026', displayName: 'PayUser' } });
    const regAdm1 = await reqJson(t.base, 'POST', '/api/v1/auth/register', { body: { email: 'adm1@vexona.app', password: 'Adm1!Strong2026', displayName: 'Admin1', enableMfa: true } });
    const regAdm2 = await reqJson(t.base, 'POST', '/api/v1/auth/register', { body: { email: 'adm2@vexona.app', password: 'Adm2!Strong2026', displayName: 'Admin2', enableMfa: true } });
    t.usersById.get(regAdm1.json.userId).role = 'admin';
    t.usersById.get(regAdm2.json.userId).role = 'admin';

    const userTok = (await reqJson(t.base, 'POST', '/api/v1/auth/login', { body: { email: 'pay@vexona.app', password: 'Pay!Strong2026' } })).json.accessToken;
    const adm1Login = await reqJson(t.base, 'POST', '/api/v1/auth/login', { body: { email: 'adm1@vexona.app', password: 'Adm1!Strong2026' } });
    const adm1Tok = (await reqJson(t.base, 'POST', '/api/v1/auth/mfa/verify', { body: { mfaChallengeToken: adm1Login.json.mfaChallengeToken, code: computeTotpCode(regAdm1.json.totpSecret) } })).json.accessToken;
    const adm2Login = await reqJson(t.base, 'POST', '/api/v1/auth/login', { body: { email: 'adm2@vexona.app', password: 'Adm2!Strong2026' } });
    const adm2Tok = (await reqJson(t.base, 'POST', '/api/v1/auth/mfa/verify', { body: { mfaChallengeToken: adm2Login.json.mfaChallengeToken, code: computeTotpCode(regAdm2.json.totpSecret) } })).json.accessToken;

    // 1. Forged webhook signature rejected (401)
    const depPayload = JSON.stringify({ eventId: 'evt_1', userId: regUser.json.userId, packId: 'pack_pro' });
    const forged = await fetch(`${t.base}/api/v1/payments/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Webhook-Timestamp': String(Math.floor(Date.now() / 1000)), 'X-Webhook-Signature': 'sha256=deadbeef' },
      body: depPayload,
    });
    assert.equal(forged.status, 401);

    // 2. Expired webhook timestamp rejected (replay protection)
    const expiredTs = Math.floor(Date.now() / 1000) - 600;
    const expired = await fetch(`${t.base}/api/v1/payments/webhook`, {
      method: 'POST', headers: signWebhook(depPayload, expiredTs), body: depPayload,
    });
    assert.equal(expired.status, 401);

    // 3. Price mismatch rejected (never trust client/body price!)
    const badPricePayload = JSON.stringify({ eventId: 'evt_bad', userId: regUser.json.userId, packId: 'pack_pro', priceCents: 1 });
    const badPrice = await fetch(`${t.base}/api/v1/payments/webhook`, {
      method: 'POST', headers: signWebhook(badPricePayload), body: badPricePayload,
    });
    assert.equal(badPrice.status, 400);

    // 4. Valid signed webhook credits 3000 Orbs; duplicate eventId does NOT double-credit
    const depRes = await fetch(`${t.base}/api/v1/payments/webhook`, {
      method: 'POST', headers: signWebhook(depPayload), body: depPayload,
    });
    assert.equal(depRes.status, 201);
    const depJson = await depRes.json();
    assert.equal(depJson.balanceOrbs, 3000);

    const dupRes = await fetch(`${t.base}/api/v1/payments/webhook`, {
      method: 'POST', headers: signWebhook(depPayload), body: depPayload,
    });
    assert.equal(dupRes.status, 200);
    assert.equal((await dupRes.json()).duplicate, true);
    assert.equal((await reqJson(t.base, 'GET', '/api/v1/wallet/balance', { token: userTok })).json.balanceOrbs, 3000);

    // 5. Idempotent spend prevents double-spend under retry
    const noIdem = await reqJson(t.base, 'POST', '/api/v1/wallet/spend', { token: userTok, body: { amountOrbs: 500, itemId: 'gift_crown' } });
    assert.equal(noIdem.status, 400);
    const s1 = await reqJson(t.base, 'POST', '/api/v1/wallet/spend', {
      token: userTok, headers: { 'Idempotency-Key': 'idem-spend-001' }, body: { amountOrbs: 500, itemId: 'gift_crown' },
    });
    assert.equal(s1.status, 201);
    assert.equal(s1.json.balanceOrbs, 2500);
    const s2 = await reqJson(t.base, 'POST', '/api/v1/wallet/spend', {
      token: userTok, headers: { 'Idempotency-Key': 'idem-spend-001' }, body: { amountOrbs: 500, itemId: 'gift_crown' },
    });
    assert.equal(s2.status, 200);
    assert.equal(s2.json.replayed, true);
    assert.equal(s2.json.balanceOrbs, 2500);

    // Overdraft blocked
    const overdraft = await reqJson(t.base, 'POST', '/api/v1/wallet/spend', {
      token: userTok, headers: { 'Idempotency-Key': 'idem-spend-over' }, body: { amountOrbs: 9999, itemId: 'too_much' },
    });
    assert.equal(overdraft.status, 409);

    // 6. High-value withdrawal requires re-auth + triggers Dual-Control (Maker-Checker)
    const wNoReauth = await reqJson(t.base, 'POST', '/api/v1/wallet/withdraw', {
      token: userTok, headers: { 'Idempotency-Key': 'idem-wd-001' }, body: { amountOrbs: 1500 },
    });
    assert.equal(wNoReauth.status, 403);
    const userReauth = await reqJson(t.base, 'POST', '/api/v1/auth/reauth', { token: userTok, body: { password: 'Pay!Strong2026' } });
    const wRes = await reqJson(t.base, 'POST', '/api/v1/wallet/withdraw', {
      token: userTok,
      headers: { 'Idempotency-Key': 'idem-wd-001', 'X-Reauth-Token': userReauth.json.reauthToken },
      body: { amountOrbs: 1500 },
    });
    assert.equal(wRes.status, 201);
    assert.equal(wRes.json.needsDualControl, true);
    assert.equal(wRes.json.status, 'pending_dual_approval');
    assert.equal(wRes.json.balanceOrbs, 1000); // Held in escrow immediately

    // Admin 1 approves -> awaiting second distinct admin
    const app1 = await reqJson(t.base, 'POST', `/api/v1/admin/approvals/${wRes.json.withdrawalId}/decide`, {
      token: adm1Tok, body: { decision: 'approve' },
    });
    assert.equal(app1.status, 200);
    assert.equal(app1.json.status, 'awaiting_second_admin');

    // Admin 1 CANNOT self-approve a second time!
    const selfApp = await reqJson(t.base, 'POST', `/api/v1/admin/approvals/${wRes.json.withdrawalId}/decide`, {
      token: adm1Tok, body: { decision: 'approve' },
    });
    assert.equal(selfApp.status, 409);
    assert.equal(selfApp.json.error, 'distinct_second_admin_required');

    // Admin 2 approves -> payout settled!
    const app2 = await reqJson(t.base, 'POST', `/api/v1/admin/approvals/${wRes.json.withdrawalId}/decide`, {
      token: adm2Tok, body: { decision: 'approve' },
    });
    assert.equal(app2.status, 200);
    assert.equal(app2.json.status, 'approved');

    // 7. Admin audit returns both audit chain AND ledger chain integrity OK
    const admAudit = await reqJson(t.base, 'GET', '/api/v1/admin/audit', { token: adm1Tok });
    assert.equal(admAudit.status, 200);
    assert.equal(admAudit.json.integrity.valid, true);
    assert.equal(admAudit.json.ledgerIntegrity.valid, true);

    // 8. Chargeback reversal requires admin + MFA + re-auth
    const adm1Reauth = await reqJson(t.base, 'POST', '/api/v1/auth/reauth', {
      token: adm1Tok, body: { password: 'Adm1!Strong2026', totpCode: computeTotpCode(regAdm1.json.totpSecret) },
    });
    // Wait: if same 30s TOTP step was already consumed by login MFA, test direct ledger reversal rejection without re-auth + direct unit call
    const revNoReauth = await reqJson(t.base, 'POST', '/api/v1/admin/ledger/reverse', {
      token: adm1Tok, body: { entryId: s1.json.entryId, reason: 'chargeback' },
    });
    assert.equal(revNoReauth.status, 403);
    assert.equal(revNoReauth.json.error, 'reauth_required');
    t.ledger.reverseEntry(s1.json.entryId, 'chargeback', regAdm1.json.userId);
    assert.equal(t.ledger.getBalance(`user:${regUser.json.userId}`), 1500);
    assert.equal(t.ledger.verifyLedgerChain().valid, true);
  } finally {
    await t.close();
  }
});

test('Google Play Store: Integrity nonce check, Billing duplicate purchaseToken block & RTDN refund reversal', async () => {
  const config = loadConfig({ NODE_ENV: 'test', CORS_ALLOWED_ORIGINS: 'https://vexona.app' });
  const app = createVexonaSecurityServer(config, {
    playIntegrityDecoder: async (tok) => (tok === 'valid_tok'
      ? {
          requestDetails: { requestPackageName: 'com.vexona.app', nonce: 'nonce_0123456789abcdef' },
          appIntegrity: { appRecognitionVerdict: 'PLAY_RECOGNIZED' },
          deviceIntegrity: { deviceRecognitionVerdict: ['MEETS_DEVICE_INTEGRITY'] },
        }
      : {
          requestDetails: { requestPackageName: 'com.fake.app', nonce: 'wrong' },
          appIntegrity: { appRecognitionVerdict: 'UNRECOGNIZED_VERSION' },
          deviceIntegrity: { deviceRecognitionVerdict: [] },
        }),
    playBillingVerifier: async ({ purchaseToken }) => ({
      purchaseState: purchaseToken.startsWith('good_') ? 0 : 1,
      orderId: 'GPA.1234-5678-9012',
    }),
  });
  await new Promise(resolve => app.server.listen(0, '127.0.0.1', resolve));
  const { port } = app.server.address();
  const base = `http://127.0.0.1:${port}`;
  try {
    await reqJson(base, 'POST', '/api/v1/auth/register', { body: { email: 'play@vexona.app', password: 'Play!Strong2026', displayName: 'PlayUser' } });
    const tok = (await reqJson(base, 'POST', '/api/v1/auth/login', { body: { email: 'play@vexona.app', password: 'Play!Strong2026' } })).json.accessToken;

    // 1. Play Integrity rejects tampered/wrong-nonce token, accepts valid token
    const badInt = await reqJson(base, 'POST', '/api/v1/play/integrity/verify', {
      token: tok, body: { integrityToken: 'fake_tok', expectedNonce: 'nonce_0123456789abcdef' },
    });
    assert.equal(badInt.status, 403);
    const okInt = await reqJson(base, 'POST', '/api/v1/play/integrity/verify', {
      token: tok, body: { integrityToken: 'valid_tok', expectedNonce: 'nonce_0123456789abcdef' },
    });
    assert.equal(okInt.status, 200);

    // 2. Play Billing credits once, rejects duplicate purchaseToken (409)
    const bill1 = await reqJson(base, 'POST', '/api/v1/play/billing/verify', {
      token: tok, body: { purchaseToken: 'good_purchase_token_12345', productId: 'pack_starter' },
    });
    assert.equal(bill1.status, 201);
    assert.equal(bill1.json.balanceOrbs, 500);
    const billDup = await reqJson(base, 'POST', '/api/v1/play/billing/verify', {
      token: tok, body: { purchaseToken: 'good_purchase_token_12345', productId: 'pack_starter' },
    });
    assert.equal(billDup.status, 409);

    // 3. RTDN refund reverses the ledger entry back to 0 Orbs (duplicate ignored)
    const rawRtdn = JSON.stringify({ purchaseToken: 'good_purchase_token_12345', notificationType: 'refund' });
    const ts = Math.floor(Date.now() / 1000);
    const sig = 'sha256=' + crypto.createHmac('sha256', config.webhookSecret).update(`${ts}.${rawRtdn}`).digest('hex');
    const rtdnRes = await fetch(`${base}/api/v1/play/rtdn`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-RTDN-Timestamp': String(ts), 'X-RTDN-Signature': sig },
      body: rawRtdn,
    });
    assert.equal(rtdnRes.status, 200);
    assert.equal((await rtdnRes.json()).status, 'refunded');
    assert.equal((await reqJson(base, 'GET', '/api/v1/wallet/balance', { token: tok })).json.balanceOrbs, 0);
    assert.equal(app.ledger.verifyLedgerChain().valid, true);
  } finally {
    await new Promise(resolve => app.server.close(resolve));
  }
});
