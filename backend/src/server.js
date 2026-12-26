import http from 'node:http';
import crypto from 'node:crypto';
import { URL } from 'node:url';
import { loadConfig } from './config.js';
import {
  passwordAlgorithm,
  validatePasswordPolicy,
  hashPassword,
  verifyPassword,
  encryptAtRest,
  decryptAtRest,
  signAccessToken,
  verifyAccessToken,
  randomToken,
  sha256Hex,
  generateTotpSecret,
  verifyTotp,
} from './security/crypto.js';
import { AuditLogger } from './security/audit.js';
import { validateMediaUpload, createSignedMediaUrl, verifySignedMediaUrl } from './security/media.js';
import {
  SlidingWindowRateLimiter,
  applySecurityHeaders,
  readJsonBody,
  assertParticipant,
  assertMediaAccess,
  assertRole,
} from './security/guards.js';

function sendJson(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}

function getClientIp(req) {
  return String(req.socket?.remoteAddress || '0.0.0.0');
}

function parseBearer(req) {
  const h = req.headers.authorization || '';
  if (!h.startsWith('Bearer ')) return null;
  return h.slice(7).trim();
}

export function createVexonaSecurityServer(customConfig = null, { scanBuffer = null } = {}) {
  const config = customConfig || loadConfig();
  const audit = new AuditLogger();
  const limiter = new SlidingWindowRateLimiter();

  // In-memory store simulating parameterized PostgreSQL tables (see backend/sql/schema.sql)
  const usersById = new Map();
  const usersByEmail = new Map();
  const sessions = new Map(); // sid -> { sid, userId, familyId, refreshHash, ipHash, userAgentHash, createdAt, revoked, mfaVerified }
  const refreshIndex = new Map(); // refreshHash -> sid
  const totpUsedSteps = new Map(); // userId -> Set<number>
  const conversations = new Map(); // convId -> { id, participants: [], messages: [] }
  const mediaStore = new Map(); // mediaId -> { id, ownerId, allowedUserIds, format, mime, buffer, createdAt }
  const voiceRooms = new Map(); // roomId -> { id, allowedUserIds: Set<string>, locked: boolean }

  // Seed helper exposed only for automated tests via server instance
  function seedVoiceRoom(roomId, allowedUserIds = [], locked = false) {
    voiceRooms.set(roomId, { id: roomId, allowedUserIds: new Set(allowedUserIds), locked });
  }

  function createSession(user, req, mfaVerified = false) {
    const sid = crypto.randomUUID();
    const familyId = crypto.randomUUID();
    const refreshToken = randomToken(32);
    const refreshHash = sha256Hex(refreshToken);
    const session = {
      sid,
      userId: user.id,
      familyId,
      refreshHash,
      ipHash: sha256Hex(getClientIp(req)).slice(0, 16),
      userAgentHash: sha256Hex(String(req.headers['user-agent'] || '')).slice(0, 16),
      createdAt: Date.now(),
      expiresAt: Date.now() + config.refreshTokenTtlSec * 1000,
      revoked: false,
      mfaVerified,
    };
    sessions.set(sid, session);
    refreshIndex.set(refreshHash, sid);

    const accessToken = signAccessToken(
      { sub: user.id, role: user.role, sid, mfa: mfaVerified },
      config.jwtSecret,
      { issuer: config.jwtIssuer, audience: config.jwtAudience, ttlSec: config.accessTokenTtlSec }
    );
    return { accessToken, refreshToken, expiresIn: config.accessTokenTtlSec, sid };
  }

  function revokeSessionFamily(familyId, reason, ip) {
    let count = 0;
    for (const s of sessions.values()) {
      if (s.familyId === familyId && !s.revoked) {
        s.revoked = true;
        count++;
      }
    }
    audit.log({ eventType: 'SESSION_FAMILY_REVOKED', severity: 'HIGH', ip, meta: { familyId, count, reason } });
  }

  function authenticate(req) {
    const token = parseBearer(req);
    const verified = verifyAccessToken(token, config.jwtSecret, {
      issuer: config.jwtIssuer,
      audience: config.jwtAudience,
    });
    if (!verified.ok) return { ok: false, error: verified.error };
    const session = sessions.get(verified.payload.sid);
    if (!session || session.revoked || Date.now() >= session.expiresAt) {
      return { ok: false, error: 'session_revoked' };
    }
    const user = usersById.get(verified.payload.sub);
    if (!user) return { ok: false, error: 'user_not_found' };
    return { ok: true, user, session, claims: verified.payload };
  }

  const server = http.createServer(async (req, res) => {
    const origin = req.headers.origin;
    applySecurityHeaders(res, origin, config.allowedOrigins);

    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      res.end();
      return;
    }

    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const p = url.pathname;
    const ip = getClientIp(req);

    // Global per-IP API rate limit
    const globalRl = limiter.check(`api:${ip}`, { max: 120, windowMs: 60_000 });
    if (!globalRl.allowed) {
      res.setHeader('Retry-After', String(globalRl.retryAfterSec));
      audit.log({ eventType: 'RATE_LIMIT_API', severity: 'WARN', ip, meta: { path: p } });
      return sendJson(res, 429, { error: 'too_many_requests' });
    }

    try {
      // Health check (exposes no secrets or versions)
      if (req.method === 'GET' && p === '/api/v1/health') {
        return sendJson(res, 200, { status: 'ok', passwordAlg: passwordAlgorithm() });
      }

      /* 1. AUTHENTICATION */
      if (req.method === 'POST' && p === '/api/v1/auth/register') {
        const rl = limiter.check(`reg:${ip}`, { max: 10, windowMs: 60_000 });
        if (!rl.allowed) return sendJson(res, 429, { error: 'too_many_requests' });

        const body = await readJsonBody(req, config.maxJsonBytes);
        const email = String(body.email || '').trim().toLowerCase();
        const password = String(body.password || '');
        const displayName = String(body.displayName || '').trim().slice(0, 40);

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !displayName) {
          return sendJson(res, 400, { error: 'invalid_input' });
        }
        const pwCheck = validatePasswordPolicy(password);
        if (!pwCheck.ok) {
          return sendJson(res, 400, { error: 'weak_password', issues: pwCheck.issues });
        }
        if (usersByEmail.has(email)) {
          // Generic response avoids account enumeration
          audit.log({ eventType: 'REGISTER_DUPLICATE', severity: 'INFO', ip });
          return sendJson(res, 202, { status: 'if_eligible_account_created' });
        }

        const id = crypto.randomUUID();
        const passwordHash = await hashPassword(password);
        const emailEnc = encryptAtRest(email, config.dataEncKey, `user:${id}:email`);
        const totpSecret = body.enableMfa ? generateTotpSecret() : null;
        const totpSecretEnc = totpSecret ? encryptAtRest(totpSecret, config.dataEncKey, `user:${id}:totp`) : null;
        const user = {
          id,
          emailHash: sha256Hex(email),
          emailEnc,
          displayName,
          role: 'user',
          passwordHash,
          mfaEnabled: Boolean(body.enableMfa),
          totpSecretEnc,
          createdAt: new Date().toISOString(),
        };
        usersById.set(id, user);
        usersByEmail.set(email, id);
        if (totpSecret) totpUsedSteps.set(id, new Set());

        audit.log({ eventType: 'USER_REGISTERED', severity: 'INFO', actorId: id, ip, meta: { mfaEnabled: user.mfaEnabled } });
        return sendJson(res, 201, {
          userId: id,
          displayName,
          mfaEnabled: user.mfaEnabled,
          ...(totpSecret ? { totpSecret } : {}),
        });
      }

      if (req.method === 'POST' && p === '/api/v1/auth/login') {
        const rl = limiter.check(`login:${ip}`, { max: 5, windowMs: 60_000 });
        if (!rl.allowed) {
          res.setHeader('Retry-After', String(rl.retryAfterSec));
          audit.log({ eventType: 'LOGIN_BRUTE_FORCE_BLOCK', severity: 'HIGH', ip });
          return sendJson(res, 429, { error: 'too_many_attempts' });
        }

        const body = await readJsonBody(req, config.maxJsonBytes);
        const email = String(body.email || '').trim().toLowerCase();
        const password = String(body.password || '');

        const uid = usersByEmail.get(email);
        const user = uid ? usersById.get(uid) : null;
        const ok = user ? await verifyPassword(password, user.passwordHash) : false;

        if (!ok || !user) {
          audit.log({ eventType: 'LOGIN_FAILED', severity: 'WARN', actorId: uid || null, ip });
          // Generic error prevents user enumeration
          return sendJson(res, 401, { error: 'invalid_credentials' });
        }

        // Suspicious login heuristic (new IP / UA compared to existing sessions)
        const curIpHash = sha256Hex(ip).slice(0, 16);
        const curUaHash = sha256Hex(String(req.headers['user-agent'] || '')).slice(0, 16);
        const prior = [...sessions.values()].filter(s => s.userId === user.id && !s.revoked);
        const suspicious = prior.length > 0 && prior.every(s => s.ipHash !== curIpHash || s.userAgentHash !== curUaHash);
        if (suspicious) {
          audit.log({ eventType: 'SUSPICIOUS_LOGIN_DETECTED', severity: 'HIGH', actorId: user.id, ip });
        }

        if (user.mfaEnabled) {
          const mfaChallengeToken = signAccessToken(
            { sub: user.id, scope: 'mfa_pending' },
            config.jwtSecret,
            { issuer: config.jwtIssuer, audience: config.jwtAudience, ttlSec: 180 }
          );
          return sendJson(res, 200, { mfaRequired: true, mfaChallengeToken, suspicious });
        }

        const issued = createSession(user, req, false);
        audit.log({ eventType: 'LOGIN_SUCCESS', severity: 'INFO', actorId: user.id, ip, meta: { suspicious } });
        return sendJson(res, 200, { ...issued, suspicious });
      }

      if (req.method === 'POST' && p === '/api/v1/auth/mfa/verify') {
        const rl = limiter.check(`mfa:${ip}`, { max: 5, windowMs: 60_000 });
        if (!rl.allowed) return sendJson(res, 429, { error: 'too_many_attempts' });

        const body = await readJsonBody(req, config.maxJsonBytes);
        const verified = verifyAccessToken(body.mfaChallengeToken, config.jwtSecret, {
          issuer: config.jwtIssuer,
          audience: config.jwtAudience,
        });
        if (!verified.ok || verified.payload.scope !== 'mfa_pending') {
          return sendJson(res, 401, { error: 'invalid_challenge' });
        }
        const user = usersById.get(verified.payload.sub);
        if (!user || !user.totpSecretEnc) return sendJson(res, 401, { error: 'invalid_challenge' });

        const secret = decryptAtRest(user.totpSecretEnc, config.dataEncKey, `user:${user.id}:totp`);
        const usedSteps = totpUsedSteps.get(user.id) || new Set();
        totpUsedSteps.set(user.id, usedSteps);
        const totpRes = verifyTotp(secret, body.code, { usedSteps });
        if (!totpRes.ok) {
          audit.log({ eventType: 'MFA_FAILED', severity: 'HIGH', actorId: user.id, ip });
          return sendJson(res, 401, { error: 'invalid_mfa_code' });
        }
        const issued = createSession(user, req, true);
        audit.log({ eventType: 'MFA_LOGIN_SUCCESS', severity: 'INFO', actorId: user.id, ip });
        return sendJson(res, 200, issued);
      }

      if (req.method === 'POST' && p === '/api/v1/auth/refresh') {
        const body = await readJsonBody(req, config.maxJsonBytes);
        const refreshToken = String(body.refreshToken || '');
        if (!refreshToken) return sendJson(res, 400, { error: 'missing_refresh_token' });
        const refreshHash = sha256Hex(refreshToken);
        const sid = refreshIndex.get(refreshHash);
        const session = sid ? sessions.get(sid) : null;
        if (!session) return sendJson(res, 401, { error: 'invalid_refresh_token' });

        // Reuse detection: if an already-rotated/revoked refresh token is presented, revoke whole family!
        if (session.revoked || session.refreshHash !== refreshHash) {
          revokeSessionFamily(session.familyId, 'refresh_token_reuse', ip);
          return sendJson(res, 401, { error: 'refresh_token_reuse_detected' });
        }
        if (Date.now() >= session.expiresAt) {
          session.revoked = true;
          return sendJson(res, 401, { error: 'refresh_token_expired' });
        }

        const user = usersById.get(session.userId);
        if (!user) return sendJson(res, 401, { error: 'user_not_found' });

        // Rotate: revoke old session and link new session to same familyId
        session.revoked = true;
        const newSid = crypto.randomUUID();
        const newRefresh = randomToken(32);
        const newHash = sha256Hex(newRefresh);
        const nextSession = {
          ...session,
          sid: newSid,
          refreshHash: newHash,
          createdAt: Date.now(),
          expiresAt: Date.now() + config.refreshTokenTtlSec * 1000,
          revoked: false,
        };
        sessions.set(newSid, nextSession);
        refreshIndex.set(newHash, newSid);

        const accessToken = signAccessToken(
          { sub: user.id, role: user.role, sid: newSid, mfa: session.mfaVerified },
          config.jwtSecret,
          { issuer: config.jwtIssuer, audience: config.jwtAudience, ttlSec: config.accessTokenTtlSec }
        );
        audit.log({ eventType: 'TOKEN_ROTATED', severity: 'INFO', actorId: user.id, ip });
        return sendJson(res, 200, { accessToken, refreshToken: newRefresh, expiresIn: config.accessTokenTtlSec, sid: newSid });
      }

      if (req.method === 'POST' && p === '/api/v1/auth/logout') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        auth.session.revoked = true;
        audit.log({ eventType: 'LOGOUT', severity: 'INFO', actorId: auth.user.id, ip });
        return sendJson(res, 200, { ok: true });
      }

      if (req.method === 'GET' && p === '/api/v1/auth/sessions') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const list = [...sessions.values()]
          .filter(s => s.userId === auth.user.id && !s.revoked)
          .map(s => ({ sid: s.sid, current: s.sid === auth.session.sid, createdAt: s.createdAt, mfaVerified: s.mfaVerified }));
        return sendJson(res, 200, { sessions: list });
      }

      if (req.method === 'DELETE' && p.startsWith('/api/v1/auth/sessions/')) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const targetSid = p.split('/').pop();
        const target = sessions.get(targetSid);
        if (!target || target.userId !== auth.user.id) {
          audit.log({ eventType: 'IDOR_SESSION_DENIED', severity: 'HIGH', actorId: auth.user.id, targetId: targetSid, ip });
          return sendJson(res, 403, { error: 'forbidden' });
        }
        target.revoked = true;
        audit.log({ eventType: 'SESSION_REVOKED', severity: 'INFO', actorId: auth.user.id, targetId: targetSid, ip });
        return sendJson(res, 200, { ok: true });
      }

      /* 2. PRIVACY / ACCOUNT DELETION */
      if (req.method === 'DELETE' && p === '/api/v1/account') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const uid = auth.user.id;
        for (const s of sessions.values()) if (s.userId === uid) s.revoked = true;
        for (const [email, id] of usersByEmail.entries()) if (id === uid) usersByEmail.delete(email);
        for (const [mid, m] of mediaStore.entries()) if (m.ownerId === uid) mediaStore.delete(mid);
        totpUsedSteps.delete(uid);
        usersById.delete(uid);
        audit.log({ eventType: 'ACCOUNT_DELETED', severity: 'INFO', actorId: uid, ip });
        return sendJson(res, 200, { deleted: true });
      }

      /* 3. E2EE PRIVATE MESSAGING (ciphertext-only relay; server cannot read plaintext) */
      if (req.method === 'POST' && p === '/api/v1/messages') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, config.maxJsonBytes);
        const recipientId = String(body.recipientId || '');
        const protocol = String(body.protocol || '');
        const ciphertext = String(body.ciphertext || '');
        const senderKeyId = String(body.senderKeyId || '');

        if (!usersById.has(recipientId)) return sendJson(res, 404, { error: 'recipient_not_found' });
        // Reject unencrypted plaintext submissions — require explicit E2EE envelope
        if (body.plaintext || body.text || !ciphertext || protocol !== 'signal-x3dh-dr-v1' || !senderKeyId) {
          return sendJson(res, 400, { error: 'e2ee_envelope_required' });
        }

        const convId = [auth.user.id, recipientId].sort().join(':');
        if (!conversations.has(convId)) {
          conversations.set(convId, { id: convId, participants: [auth.user.id, recipientId], messages: [] });
        }
        const conv = conversations.get(convId);
        const msg = {
          id: crypto.randomUUID(),
          convId,
          senderId: auth.user.id,
          recipientId,
          protocol,
          senderKeyId,
          ciphertext, // Opaque E2EE ciphertext — server never inspects or logs
          sentAt: new Date().toISOString(),
        };
        conv.messages.push(msg);
        audit.log({ eventType: 'E2EE_MESSAGE_RELAYED', severity: 'INFO', actorId: auth.user.id, targetId: recipientId, ip, meta: { convId, protocol } });
        return sendJson(res, 201, { id: msg.id, convId, sentAt: msg.sentAt });
      }

      if (req.method === 'GET' && p.startsWith('/api/v1/conversations/') && p.endsWith('/messages')) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const convId = decodeURIComponent(p.slice('/api/v1/conversations/'.length, -'/messages'.length));
        const conv = conversations.get(convId);
        if (!conv) return sendJson(res, 404, { error: 'not_found' });
        // Strict participant check: even admins cannot read private E2EE conversations
        if (!assertParticipant(conv, auth.user.id)) {
          audit.log({ eventType: 'IDOR_MESSAGE_DENIED', severity: 'HIGH', actorId: auth.user.id, targetId: convId, ip });
          return sendJson(res, 403, { error: 'forbidden' });
        }
        return sendJson(res, 200, { convId, messages: conv.messages });
      }

      /* 4. PRIVATE MEDIA STORAGE & SIGNED URLs */
      if (req.method === 'POST' && p === '/api/v1/media/upload') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, Math.ceil(config.maxMediaBytes * 1.4) + 4096);
        const buffer = Buffer.from(String(body.base64Data || ''), 'base64');
        const check = await validateMediaUpload({
          filename: body.filename,
          mimeType: body.mimeType,
          buffer,
          maxBytes: config.maxMediaBytes,
          scanBuffer,
        });
        if (!check.ok) {
          audit.log({ eventType: 'MEDIA_UPLOAD_REJECTED', severity: 'HIGH', actorId: auth.user.id, ip, meta: { reason: check.reason } });
          return sendJson(res, 400, { error: check.reason });
        }
        const mediaId = crypto.randomUUID();
        const allowed = Array.isArray(body.allowedUserIds) ? body.allowedUserIds.map(String) : [];
        mediaStore.set(mediaId, {
          id: mediaId,
          ownerId: auth.user.id,
          allowedUserIds: allowed,
          format: check.format,
          mime: check.mime,
          buffer,
          createdAt: new Date().toISOString(),
        });
        audit.log({ eventType: 'MEDIA_UPLOADED', severity: 'INFO', actorId: auth.user.id, targetId: mediaId, ip, meta: { format: check.format, size: check.size } });
        return sendJson(res, 201, { mediaId, format: check.format, size: check.size });
      }

      if (req.method === 'GET' && p.startsWith('/api/v1/media/') && p.endsWith('/signed-url')) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const mediaId = decodeURIComponent(p.slice('/api/v1/media/'.length, -'/signed-url'.length));
        const item = mediaStore.get(mediaId);
        if (!item) return sendJson(res, 404, { error: 'not_found' });
        if (!assertMediaAccess(item, auth.user.id)) {
          audit.log({ eventType: 'IDOR_MEDIA_DENIED', severity: 'HIGH', actorId: auth.user.id, targetId: mediaId, ip });
          return sendJson(res, 403, { error: 'forbidden' });
        }
        const signed = createSignedMediaUrl({
          mediaId,
          userId: auth.user.id,
          ttlSec: config.signedUrlTtlSec,
          secret: config.mediaSignSecret,
        });
        return sendJson(res, 200, signed);
      }

      if (req.method === 'GET' && p === '/api/v1/media/download') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const mediaId = url.searchParams.get('id');
        const userId = url.searchParams.get('uid');
        const exp = url.searchParams.get('exp');
        const sig = url.searchParams.get('sig');
        const check = verifySignedMediaUrl({
          mediaId, userId, exp, sig, requestUserId: auth.user.id, secret: config.mediaSignSecret,
        });
        if (!check.ok) {
          audit.log({ eventType: 'MEDIA_DOWNLOAD_DENIED', severity: 'WARN', actorId: auth.user.id, targetId: mediaId, ip, meta: { reason: check.reason } });
          return sendJson(res, 403, { error: check.reason });
        }
        const item = mediaStore.get(mediaId);
        if (!item || !assertMediaAccess(item, auth.user.id)) return sendJson(res, 403, { error: 'forbidden' });
        res.statusCode = 200;
        res.setHeader('Content-Type', item.mime);
        res.setHeader('Content-Disposition', 'inline; filename="media"');
        res.end(item.buffer);
        return;
      }

      /* 5. WEBRTC VOICE / VIDEO SIGNALING TOKEN (DTLS-SRTP required) */
      if (req.method === 'POST' && p.startsWith('/api/v1/voice/rooms/') && p.endsWith('/token')) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const roomId = decodeURIComponent(p.slice('/api/v1/voice/rooms/'.length, -'/token'.length));
        const room = voiceRooms.get(roomId);
        if (!room) return sendJson(res, 404, { error: 'room_not_found' });
        if (room.locked && !room.allowedUserIds.has(auth.user.id)) {
          audit.log({ eventType: 'VOICE_ACCESS_DENIED', severity: 'HIGH', actorId: auth.user.id, targetId: roomId, ip });
          return sendJson(res, 403, { error: 'forbidden' });
        }
        const signalingToken = signAccessToken(
          { sub: auth.user.id, roomId, transport: 'DTLS-SRTP', scope: 'voice_join' },
          config.voiceSignSecret,
          { issuer: config.jwtIssuer, audience: 'vexona-rtc', ttlSec: config.voiceTokenTtlSec }
        );
        audit.log({ eventType: 'VOICE_TOKEN_ISSUED', severity: 'INFO', actorId: auth.user.id, targetId: roomId, ip });
        return sendJson(res, 200, { signalingToken, mediaEncryption: 'DTLS-SRTP', expiresIn: config.voiceTokenTtlSec });
      }

      /* 6. ADMIN AUDIT LOG (RBAC + MFA required) */
      if (req.method === 'GET' && p === '/api/v1/admin/audit') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        if (!assertRole(auth.user, 'admin') || !auth.session.mfaVerified) {
          audit.log({ eventType: 'ADMIN_ACCESS_DENIED', severity: 'HIGH', actorId: auth.user.id, ip });
          return sendJson(res, 403, { error: 'admin_mfa_required' });
        }
        return sendJson(res, 200, { integrity: audit.verifyChain(), events: audit.listRecent(50) });
      }

      return sendJson(res, 404, { error: 'not_found' });
    } catch (err) {
      const status = err.status || 500;
      if (status >= 500) {
        audit.log({ eventType: 'SERVER_ERROR', severity: 'HIGH', ip, meta: { path: p } });
      }
      return sendJson(res, status, { error: status >= 500 ? 'internal_error' : err.message });
    }
  });

  return { server, config, audit, usersById, seedVoiceRoom };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { server, config } = createVexonaSecurityServer();
  server.listen(config.port, '127.0.0.1', () => {
    console.log(`VEXONA Security API listening on http://127.0.0.1:${config.port} (pwAlg=${passwordAlgorithm()})`);
  });
}
