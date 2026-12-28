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
import { DoubleEntryLedger, ORB_CATALOG, verifyWebhookSignature } from './security/ledger.js';
import { verifyPlayIntegrityToken, verifyPlayBillingPurchase, verifyRtdnSignature } from './security/play.js';
import { GlobalService } from './global/service.js';
import { GiftWorldService } from './gifts/service.js';
import { SocialLeagueService } from './league/service.js';
import { RoomService } from './rooms/service.js';
import { ModerationService } from './moderation/service.js';
import { getModCatalog } from './moderation/catalog.js';
import { AvatarProfileService } from './avatar/service.js';
import { SocialFeedService } from './social/service.js';
import { createPhotoCreditService } from './social/photo_credits.js';
import { DiscoverSocialService } from './discover/service.js';
import { MarketplaceService } from './marketplace/service.js';
import {
  SlidingWindowRateLimiter,
  applySecurityHeaders,
  readJsonBody,
  assertParticipant,
  assertMediaAccess,
  assertRole,
} from './security/guards.js';

function readRawBody(req, maxBytes = 64 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', chunk => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(Object.assign(new Error('Payload too large'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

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

export function createVexonaSecurityServer(customConfig = null, { scanBuffer = null, playIntegrityDecoder = null, playBillingVerifier = null } = {}) {
  const config = customConfig || loadConfig();
  const audit = new AuditLogger();
  const limiter = new SlidingWindowRateLimiter();
  const ledger = new DoubleEntryLedger();
  const globalSvc = new GlobalService(process.env);
  const giftWorld = new GiftWorldService(ledger);
  const league = new SocialLeagueService();
  const roomSvc = new RoomService(ledger);
  const moderation = new ModerationService({
    userExists: id => usersById.has(id),
    findUserById: id => usersById.get(id) || null,
  });
  const avatarSvc = new AvatarProfileService(roomSvc);
  const socialSvc = new SocialFeedService();

  // In-memory store simulating parameterized PostgreSQL tables (see backend/sql/schema.sql)
  const usersById = new Map();
  const discoverSvc = new DiscoverSocialService({
    usersById,
    socialSvc,
    roomSvc,
    pushNotification: (...args) => pushNotification(...args),
    audit,
  });
  const marketplaceSvc = new MarketplaceService({
    ledger,
    socialSvc,
    pushNotification: (...args) => pushNotification(...args),
    audit,
  });
  const photoCreditsSvc = createPhotoCreditService({ autoScheduleMs: 60 * 60 * 1000 });
  const usersByEmail = new Map();
  const sessions = new Map(); // sid -> { sid, userId, familyId, refreshHash, ipHash, userAgentHash, createdAt, revoked, mfaVerified }
  const refreshIndex = new Map(); // refreshHash -> sid
  const totpUsedSteps = new Map(); // userId -> Set<number>
  const conversations = new Map(); // convId -> { id, participants: [], messages: [] }
  const mediaStore = new Map(); // mediaId -> { id, ownerId, allowedUserIds, format, mime, buffer, createdAt }
  const voiceRooms = new Map(); // roomId -> { id, allowedUserIds: Set<string>, locked: boolean }
  const playPurchases = new Map(); // purchaseTokenHash -> { userId, productId, orderId, ledgerEntryId, status }
  const verificationTokens = new Map(); // tokenHash -> { userId, channel, target, expiresAt, used }
  const resetTokens = new Map(); // tokenHash -> { userId, expiresAt, used }
  const recoveryCodes = new Map(); // userId -> Set<codeHash>
  const passkeyChallenges = new Map(); // challenge -> { userId, type, origin, expiresAt, used }
  const passkeys = new Map(); // credId -> { credId, userId, publicKey, createdAt }
  const securityNotifications = new Map(); // userId -> [{ id, ts, type, summary }]
  const e2eeDevices = new Map(); // deviceId -> { deviceId, userId, label, identityKeyPub, signedPreKey, oneTimePreKeys: [], revoked, registeredAt }
  const encryptedAttachments = new Map(); // attachmentId -> { id, uploaderId, allowedUserIds: Set, ciphertextBuf, sizeBytes, createdAt }
  const MAX_FAILED_LOGINS = 5;
  const LOCKOUT_MS = 15 * 60 * 1000; // 15 min temporary account lockout

  function pushNotification(userId, type, summary) {
    if (!userId) return;
    const list = securityNotifications.get(userId) || [];
    list.unshift({ id: crypto.randomUUID(), ts: new Date().toISOString(), type, summary });
    if (list.length > 50) list.pop();
    securityNotifications.set(userId, list);
  }

  function revokeAllUserSessions(userId) {
    let count = 0;
    for (const s of sessions.values()) {
      if (s.userId === userId && !s.revoked) {
        s.revoked = true;
        count++;
      }
    }
    return count;
  }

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
      deviceName: String(req.headers['x-device-name'] || req.headers['user-agent'] || 'Unknown Device').slice(0, 64),
      ipHash: sha256Hex(getClientIp(req)).slice(0, 16),
      userAgentHash: sha256Hex(String(req.headers['user-agent'] || '')).slice(0, 16),
      createdAt: Date.now(),
      lastSeenAt: Date.now(),
      expiresAt: Date.now() + config.refreshTokenTtlSec * 1000,
      revoked: false,
      trusted: mfaVerified,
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

  let dummyPasswordHashPromise = null;
  const getDummyPasswordHash = () => {
    if (!dummyPasswordHashPromise) dummyPasswordHashPromise = hashPassword('vexona-dummy-timing-guard');
    return dummyPasswordHashPromise;
  };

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

    // CSRF defense-in-depth: reject non-JSON POST bodies (blocks simple HTML form CSRF)
    if (req.method === 'POST') {
      const len = Number(req.headers['content-length'] || 0);
      const ct = String(req.headers['content-type'] || '').toLowerCase();
      if (len > 0 && !ct.includes('application/json')) {
        return sendJson(res, 415, { error: 'unsupported_media_type' });
      }
    }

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
          emailVerified: false,
          phoneVerified: false,
          failedLoginCount: 0,
          lockedUntil: 0,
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
          emailVerified: false,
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

        // Temporary per-account lockout check (generic error avoids enumeration)
        if (user && user.lockedUntil && Date.now() < user.lockedUntil) {
          audit.log({ eventType: 'LOGIN_BLOCKED_TEMP_LOCK', severity: 'HIGH', actorId: user.id, ip });
          return sendJson(res, 401, { error: 'invalid_credentials' });
        }

        const ok = user
          ? await verifyPassword(password, user.passwordHash)
          : (await verifyPassword(password, await getDummyPasswordHash()), false);

        if (!ok || !user) {
          if (user) {
            user.failedLoginCount = (user.failedLoginCount || 0) + 1;
            if (user.failedLoginCount >= MAX_FAILED_LOGINS) {
              user.lockedUntil = Date.now() + LOCKOUT_MS;
              user.failedLoginCount = 0;
              pushNotification(user.id, 'ACCOUNT_TEMP_LOCKED', 'Çok fazla başarısız giriş nedeniyle hesabın geçici olarak korundu (15 dk).');
              audit.log({ eventType: 'ACCOUNT_TEMP_LOCKED', severity: 'HIGH', actorId: user.id, ip });
            }
          }
          audit.log({ eventType: 'LOGIN_FAILED', severity: 'WARN', actorId: uid || null, ip });
          // Generic error prevents user enumeration
          return sendJson(res, 401, { error: 'invalid_credentials' });
        }

        // Reset failure counters on successful password check
        user.failedLoginCount = 0;
        user.lockedUntil = 0;

        // Enforce active temporary/permanent moderation ban on the backend
        const banState = moderation.isUserBanned(user.id);
        if (banState.banned) {
          audit.log({ eventType: 'LOGIN_BLOCKED_BANNED', severity: 'HIGH', actorId: user.id, ip, meta: { banType: banState.type } });
          return sendJson(res, 403, { error: 'account_banned', banType: banState.type, reason: banState.reason, expiresAt: banState.expiresAt });
        }

        // Suspicious login heuristic (new IP / UA compared to existing sessions)
        const curIpHash = sha256Hex(ip).slice(0, 16);
        const curUaHash = sha256Hex(String(req.headers['user-agent'] || '')).slice(0, 16);
        const prior = [...sessions.values()].filter(s => s.userId === user.id && !s.revoked);
        const suspicious = prior.length > 0 && prior.every(s => s.ipHash !== curIpHash || s.userAgentHash !== curUaHash);
        if (suspicious) {
          pushNotification(user.id, 'SUSPICIOUS_LOGIN', 'Yeni bir cihaz veya IP adresinden giriş algılandı.');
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
          .map(s => ({
            sid: s.sid,
            deviceName: s.deviceName,
            current: s.sid === auth.session.sid,
            trusted: s.trusted,
            createdAt: s.createdAt,
            lastSeenAt: s.lastSeenAt,
            mfaVerified: s.mfaVerified,
          }));
        return sendJson(res, 200, { sessions: list });
      }

      if (req.method === 'DELETE' && p === '/api/v1/auth/sessions/others') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        let count = 0;
        for (const s of sessions.values()) {
          if (s.userId === auth.user.id && s.sid !== auth.session.sid && !s.revoked) {
            s.revoked = true;
            count++;
          }
        }
        audit.log({ eventType: 'SESSIONS_REVOKED_OTHERS', severity: 'INFO', actorId: auth.user.id, ip, meta: { count } });
        return sendJson(res, 200, { ok: true, revoked: count });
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

      if (req.method === 'GET' && p === '/api/v1/auth/notifications') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        return sendJson(res, 200, { notifications: securityNotifications.get(auth.user.id) || [] });
      }

      /* Email / Phone Verification (single-use, 15m TTL, stored SHA-256 hashed) */
      if (req.method === 'POST' && p === '/api/v1/auth/verify/request') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, config.maxJsonBytes);
        const channel = body.channel === 'phone' ? 'phone' : 'email';
        const rawTok = randomToken(24);
        verificationTokens.set(sha256Hex(rawTok), {
          userId: auth.user.id,
          channel,
          expiresAt: Date.now() + 15 * 60 * 1000,
          used: false,
        });
        audit.log({ eventType: 'VERIFICATION_REQUESTED', severity: 'INFO', actorId: auth.user.id, ip, meta: { channel } });
        // Production: dispatch rawTok via email/SMS provider, never return it in HTTP response
        return sendJson(res, 202, { status: 'verification_sent', channel });
      }

      if (req.method === 'POST' && p === '/api/v1/auth/verify/confirm') {
        const body = await readJsonBody(req, config.maxJsonBytes);
        const rawTok = String(body.token || '');
        const rec = rawTok ? verificationTokens.get(sha256Hex(rawTok)) : null;
        if (!rec || rec.used || Date.now() >= rec.expiresAt) {
          return sendJson(res, 400, { error: 'invalid_or_expired_token' });
        }
        const user = usersById.get(rec.userId);
        if (!user) return sendJson(res, 400, { error: 'invalid_or_expired_token' });
        rec.used = true;
        if (rec.channel === 'phone') user.phoneVerified = true;
        else user.emailVerified = true;
        audit.log({ eventType: 'CONTACT_VERIFIED', severity: 'INFO', actorId: user.id, ip, meta: { channel: rec.channel } });
        return sendJson(res, 200, { ok: true, channel: rec.channel });
      }

      /* Password Reset (enumeration-safe, single-use hashed token, 15m TTL, revokes all sessions) */
      if (req.method === 'POST' && p === '/api/v1/auth/password-reset/request') {
        const rl = limiter.check(`pwreset:${ip}`, { max: 5, windowMs: 60_000 });
        if (!rl.allowed) return sendJson(res, 429, { error: 'too_many_attempts' });
        const body = await readJsonBody(req, config.maxJsonBytes);
        const email = String(body.email || '').trim().toLowerCase();
        const uid = usersByEmail.get(email);
        if (uid) {
          const rawTok = randomToken(32);
          resetTokens.set(sha256Hex(rawTok), {
            userId: uid,
            expiresAt: Date.now() + 15 * 60 * 1000,
            used: false,
          });
          pushNotification(uid, 'PASSWORD_RESET_REQUESTED', 'Parola sıfırlama bağlantısı talep edildi.');
          audit.log({ eventType: 'PASSWORD_RESET_REQUESTED', severity: 'INFO', actorId: uid, ip });
        }
        // Always return identical generic 202 response to prevent account enumeration
        return sendJson(res, 202, { status: 'if_account_exists_reset_sent' });
      }

      if (req.method === 'POST' && p === '/api/v1/auth/password-reset/confirm') {
        const body = await readJsonBody(req, config.maxJsonBytes);
        const rawTok = String(body.token || '');
        const newPassword = String(body.newPassword || '');
        const pwCheck = validatePasswordPolicy(newPassword);
        if (!pwCheck.ok) return sendJson(res, 400, { error: 'weak_password', issues: pwCheck.issues });

        const rec = rawTok ? resetTokens.get(sha256Hex(rawTok)) : null;
        if (!rec || rec.used || Date.now() >= rec.expiresAt) {
          return sendJson(res, 400, { error: 'invalid_or_expired_token' });
        }
        const user = usersById.get(rec.userId);
        if (!user) return sendJson(res, 400, { error: 'invalid_or_expired_token' });

        rec.used = true;
        user.passwordHash = await hashPassword(newPassword);
        user.failedLoginCount = 0;
        user.lockedUntil = 0;
        const revoked = revokeAllUserSessions(user.id);
        pushNotification(user.id, 'PASSWORD_CHANGED', 'Parolan sıfırlandı ve tüm aktif oturumlar kapatıldı.');
        audit.log({ eventType: 'PASSWORD_RESET_COMPLETED', severity: 'HIGH', actorId: user.id, ip, meta: { revokedSessions: revoked } });
        return sendJson(res, 200, { ok: true, revokedSessions: revoked });
      }

      /* Step-up Re-Authentication (required before sensitive account changes) */
      if (req.method === 'POST' && p === '/api/v1/auth/reauth') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, config.maxJsonBytes);
        const pwOk = await verifyPassword(String(body.password || ''), auth.user.passwordHash);
        if (!pwOk) {
          audit.log({ eventType: 'REAUTH_FAILED', severity: 'HIGH', actorId: auth.user.id, ip });
          return sendJson(res, 401, { error: 'reauth_failed' });
        }
        if (auth.user.mfaEnabled && auth.user.totpSecretEnc) {
          const secret = decryptAtRest(auth.user.totpSecretEnc, config.dataEncKey, `user:${auth.user.id}:totp`);
          const usedSteps = totpUsedSteps.get(auth.user.id) || new Set();
          totpUsedSteps.set(auth.user.id, usedSteps);
          const totpRes = verifyTotp(secret, body.totpCode, { usedSteps });
          if (!totpRes.ok) {
            audit.log({ eventType: 'REAUTH_MFA_FAILED', severity: 'HIGH', actorId: auth.user.id, ip });
            return sendJson(res, 401, { error: 'invalid_mfa_code' });
          }
        }
        const reauthToken = signAccessToken(
          { sub: auth.user.id, sid: auth.session.sid, scope: 'reauth_verified' },
          config.jwtSecret,
          { issuer: config.jwtIssuer, audience: config.jwtAudience, ttlSec: 300 }
        );
        audit.log({ eventType: 'REAUTH_SUCCEEDED', severity: 'INFO', actorId: auth.user.id, ip });
        return sendJson(res, 200, { reauthToken, expiresIn: 300 });
      }

      function verifyReauth(req, auth) {
        const rt = req.headers['x-reauth-token'];
        const v = verifyAccessToken(rt, config.jwtSecret, { issuer: config.jwtIssuer, audience: config.jwtAudience });
        return v.ok && v.payload.scope === 'reauth_verified' && v.payload.sub === auth.user.id && v.payload.sid === auth.session.sid;
      }

      if (req.method === 'POST' && p === '/api/v1/auth/password/change') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        if (!verifyReauth(req, auth)) return sendJson(res, 403, { error: 'reauth_required' });
        const body = await readJsonBody(req, config.maxJsonBytes);
        const pwCheck = validatePasswordPolicy(body.newPassword);
        if (!pwCheck.ok) return sendJson(res, 400, { error: 'weak_password', issues: pwCheck.issues });
        auth.user.passwordHash = await hashPassword(String(body.newPassword));
        for (const s of sessions.values()) {
          if (s.userId === auth.user.id && s.sid !== auth.session.sid) s.revoked = true;
        }
        pushNotification(auth.user.id, 'PASSWORD_CHANGED', 'Parolan değiştirildi; diğer cihaz oturumları kapatıldı.');
        audit.log({ eventType: 'PASSWORD_CHANGED', severity: 'HIGH', actorId: auth.user.id, ip });
        return sendJson(res, 200, { ok: true });
      }

      /* Secure Account Recovery Codes (single-use, stored SHA-256 hashed) */
      if (req.method === 'POST' && p === '/api/v1/account/recovery-codes/regenerate') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        if (!verifyReauth(req, auth)) return sendJson(res, 403, { error: 'reauth_required' });
        const plainCodes = [];
        const hashes = new Set();
        for (let i = 0; i < 8; i++) {
          const raw = crypto.randomBytes(6).toString('hex').toUpperCase();
          const code = `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
          plainCodes.push(code);
          hashes.add(sha256Hex(code));
        }
        recoveryCodes.set(auth.user.id, hashes);
        audit.log({ eventType: 'RECOVERY_CODES_REGENERATED', severity: 'HIGH', actorId: auth.user.id, ip });
        return sendJson(res, 200, { codes: plainCodes });
      }

      if (req.method === 'POST' && p === '/api/v1/auth/recover') {
        const rl = limiter.check(`recover:${ip}`, { max: 5, windowMs: 60_000 });
        if (!rl.allowed) return sendJson(res, 429, { error: 'too_many_attempts' });
        const body = await readJsonBody(req, config.maxJsonBytes);
        const email = String(body.email || '').trim().toLowerCase();
        const code = String(body.recoveryCode || '').trim().toUpperCase();
        const uid = usersByEmail.get(email);
        const user = uid ? usersById.get(uid) : null;
        const set = user ? recoveryCodes.get(user.id) : null;
        const codeHash = sha256Hex(code);
        if (!user || !set || !set.has(codeHash)) {
          audit.log({ eventType: 'ACCOUNT_RECOVERY_FAILED', severity: 'HIGH', actorId: uid || null, ip });
          return sendJson(res, 401, { error: 'invalid_recovery_credentials' });
        }
        // Consume single-use code, revoke all old sessions, unlock account, issue recovery session
        set.delete(codeHash);
        revokeAllUserSessions(user.id);
        user.failedLoginCount = 0;
        user.lockedUntil = 0;
        const issued = createSession(user, req, true);
        pushNotification(user.id, 'ACCOUNT_RECOVERED', 'Kurtarma kodu kullanılarak hesap erişimi sağlandı; tüm eski oturumlar kapatıldı.');
        audit.log({ eventType: 'ACCOUNT_RECOVERED', severity: 'HIGH', actorId: user.id, ip, meta: { remainingCodes: set.size } });
        return sendJson(res, 200, { ...issued, remainingRecoveryCodes: set.size });
      }

      /* Optional Passkeys (WebAuthn challenge lifecycle — full CBOR/COSE requires @simplewebauthn/server in prod) */
      if (req.method === 'POST' && p === '/api/v1/auth/passkeys/register-challenge') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const challenge = randomToken(32);
        passkeyChallenges.set(challenge, {
          userId: auth.user.id,
          type: 'register',
          origin: origin || config.allowedOrigins[0],
          expiresAt: Date.now() + 120_000,
          used: false,
        });
        return sendJson(res, 200, { challenge, rpId: 'vexona.app', timeout: 120000 });
      }

      if (req.method === 'POST' && p === '/api/v1/auth/passkeys/register') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, config.maxJsonBytes);
        const ch = passkeyChallenges.get(String(body.challenge || ''));
        if (!ch || ch.used || ch.type !== 'register' || ch.userId !== auth.user.id || Date.now() >= ch.expiresAt) {
          return sendJson(res, 400, { error: 'invalid_passkey_challenge' });
        }
        if (origin && ch.origin && origin !== ch.origin) {
          return sendJson(res, 403, { error: 'origin_mismatch' });
        }
        const credentialId = String(body.credentialId || '');
        const publicKey = String(body.publicKey || '');
        if (!credentialId || !publicKey) return sendJson(res, 400, { error: 'invalid_credential' });
        ch.used = true;
        passkeys.set(credentialId, { credentialId, userId: auth.user.id, publicKey, createdAt: new Date().toISOString() });
        audit.log({ eventType: 'PASSKEY_REGISTERED', severity: 'INFO', actorId: auth.user.id, ip });
        return sendJson(res, 201, { ok: true, credentialId });
      }

      if (req.method === 'POST' && p === '/api/v1/auth/passkeys/login-challenge') {
        const challenge = randomToken(32);
        passkeyChallenges.set(challenge, {
          userId: null,
          type: 'login',
          origin: origin || config.allowedOrigins[0],
          expiresAt: Date.now() + 120_000,
          used: false,
        });
        return sendJson(res, 200, { challenge, rpId: 'vexona.app', timeout: 120000 });
      }

      /* 2. PRIVACY / ACCOUNT DELETION (requires re-auth; purges all keys, devices, media & tokens) */
      if (req.method === 'DELETE' && p === '/api/v1/account') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        if (!verifyReauth(req, auth)) return sendJson(res, 403, { error: 'reauth_required' });
        const uid = auth.user.id;
        for (const s of sessions.values()) if (s.userId === uid) s.revoked = true;
        for (const [email, id] of usersByEmail.entries()) if (id === uid) usersByEmail.delete(email);
        for (const [mid, m] of mediaStore.entries()) if (m.ownerId === uid) mediaStore.delete(mid);
        for (const [did, d] of e2eeDevices.entries()) if (d.userId === uid) e2eeDevices.delete(did);
        for (const [aid, a] of encryptedAttachments.entries()) if (a.uploaderId === uid) encryptedAttachments.delete(aid);
        for (const [cid, c] of passkeys.entries()) if (c.userId === uid) passkeys.delete(cid);
        for (const [th, rec] of verificationTokens.entries()) if (rec.userId === uid) verificationTokens.delete(th);
        for (const [th, rec] of resetTokens.entries()) if (rec.userId === uid) resetTokens.delete(th);
        recoveryCodes.delete(uid);
        securityNotifications.delete(uid);
        totpUsedSteps.delete(uid);
        usersById.delete(uid);
        audit.log({ eventType: 'ACCOUNT_DELETED', severity: 'INFO', actorId: uid, ip });
        return sendJson(res, 200, { deleted: true });
      }

      /* 3. E2EE PRIVATE MESSAGING (Signal X3DH/DR key server + ciphertext-only relay) */
      if (req.method === 'POST' && p === '/api/v1/e2ee/devices/register') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, config.maxJsonBytes);
        // Never allow private keys to be uploaded to the server
        if (body.privateKey || body.secretKey || body.identityPrivateKey || body.signedPreKeyPrivate) {
          audit.log({ eventType: 'E2EE_PRIVATE_KEY_REJECTED', severity: 'HIGH', actorId: auth.user.id, ip });
          return sendJson(res, 400, { error: 'private_key_rejected' });
        }
        const deviceId = String(body.deviceId || '').trim().slice(0, 64);
        const identityKeyPub = String(body.identityKeyPub || '').trim();
        const signedPreKey = body.signedPreKey && typeof body.signedPreKey === 'object' ? body.signedPreKey : null;
        const oneTimePreKeys = Array.isArray(body.oneTimePreKeys) ? body.oneTimePreKeys.slice(0, 100) : [];
        if (!deviceId || !identityKeyPub || !signedPreKey?.publicKey || !signedPreKey?.signature) {
          return sendJson(res, 400, { error: 'invalid_key_bundle' });
        }
        const existing = e2eeDevices.get(deviceId);
        if (existing && existing.userId !== auth.user.id) {
          return sendJson(res, 403, { error: 'forbidden' });
        }
        e2eeDevices.set(deviceId, {
          deviceId,
          userId: auth.user.id,
          label: String(body.label || 'Authorized Device').slice(0, 48),
          identityKeyPub,
          signedPreKey: {
            keyId: Number(signedPreKey.keyId || 1),
            publicKey: String(signedPreKey.publicKey),
            signature: String(signedPreKey.signature),
          },
          oneTimePreKeys: oneTimePreKeys
            .filter(k => k && k.publicKey)
            .map(k => ({ keyId: Number(k.keyId || 0), publicKey: String(k.publicKey) })),
          revoked: false,
          registeredAt: new Date().toISOString(),
        });
        audit.log({ eventType: 'E2EE_DEVICE_REGISTERED', severity: 'INFO', actorId: auth.user.id, targetId: deviceId, ip });
        return sendJson(res, 201, { ok: true, deviceId, oneTimePreKeyCount: e2eeDevices.get(deviceId).oneTimePreKeys.length });
      }

      if (req.method === 'GET' && p.startsWith('/api/v1/e2ee/devices/')) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const targetUserId = decodeURIComponent(p.slice('/api/v1/e2ee/devices/'.length));
        if (!usersById.has(targetUserId)) return sendJson(res, 404, { error: 'user_not_found' });
        const bundles = [];
        for (const dev of e2eeDevices.values()) {
          if (dev.userId !== targetUserId || dev.revoked) continue;
          // Atomically consume ONE one-time pre-key per session initiation (forward secrecy)
          const otpk = dev.oneTimePreKeys.length ? dev.oneTimePreKeys.shift() : null;
          bundles.push({
            deviceId: dev.deviceId,
            label: dev.label,
            identityKeyPub: dev.identityKeyPub,
            signedPreKey: dev.signedPreKey,
            oneTimePreKey: otpk,
            remainingOneTimePreKeys: dev.oneTimePreKeys.length,
          });
        }
        return sendJson(res, 200, { userId: targetUserId, devices: bundles });
      }

      if (req.method === 'POST' && p === '/api/v1/e2ee/prekeys/replenish') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, config.maxJsonBytes);
        const dev = e2eeDevices.get(String(body.deviceId || ''));
        if (!dev || dev.revoked || dev.userId !== auth.user.id) return sendJson(res, 403, { error: 'forbidden' });
        const added = (Array.isArray(body.oneTimePreKeys) ? body.oneTimePreKeys : [])
          .filter(k => k && k.publicKey)
          .slice(0, 100)
          .map(k => ({ keyId: Number(k.keyId || 0), publicKey: String(k.publicKey) }));
        dev.oneTimePreKeys.push(...added);
        return sendJson(res, 200, { ok: true, count: dev.oneTimePreKeys.length });
      }

      if (req.method === 'DELETE' && p.startsWith('/api/v1/e2ee/devices/')) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const deviceId = decodeURIComponent(p.slice('/api/v1/e2ee/devices/'.length));
        const dev = e2eeDevices.get(deviceId);
        if (!dev || dev.userId !== auth.user.id) {
          audit.log({ eventType: 'IDOR_DEVICE_REVOKE_DENIED', severity: 'HIGH', actorId: auth.user.id, targetId: deviceId, ip });
          return sendJson(res, 403, { error: 'forbidden' });
        }
        dev.revoked = true;
        dev.oneTimePreKeys = [];
        pushNotification(auth.user.id, 'E2EE_DEVICE_REVOKED', `Yetkili cihaz kaldırıldı: ${dev.label}`);
        audit.log({ eventType: 'E2EE_DEVICE_REVOKED', severity: 'WARN', actorId: auth.user.id, targetId: deviceId, ip });
        return sendJson(res, 200, { ok: true });
      }

      /* Encrypted E2EE Attachments (opaque ciphertext blob; server cannot decrypt) */
      if (req.method === 'POST' && p === '/api/v1/e2ee/attachments') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, Math.ceil(config.maxMediaBytes * 1.4) + 4096);
        if (body.rawKey || body.plaintext) return sendJson(res, 400, { error: 'plaintext_attachment_rejected' });
        const buf = Buffer.from(String(body.ciphertextBase64 || ''), 'base64');
        if (!buf.length || buf.length > config.maxMediaBytes) return sendJson(res, 400, { error: 'invalid_attachment_size' });
        const attachmentId = crypto.randomUUID();
        const allowed = new Set([auth.user.id, ...(Array.isArray(body.recipientIds) ? body.recipientIds.map(String) : [])]);
        encryptedAttachments.set(attachmentId, {
          id: attachmentId,
          uploaderId: auth.user.id,
          allowedUserIds: allowed,
          ciphertextBuf: buf,
          ciphertextSha256: sha256Hex(buf),
          sizeBytes: buf.length,
          createdAt: new Date().toISOString(),
        });
        audit.log({ eventType: 'E2EE_ATTACHMENT_STORED', severity: 'INFO', actorId: auth.user.id, targetId: attachmentId, ip, meta: { sizeBytes: buf.length } });
        return sendJson(res, 201, { attachmentId, ciphertextSha256: sha256Hex(buf), sizeBytes: buf.length });
      }

      if (req.method === 'GET' && p.startsWith('/api/v1/e2ee/attachments/')) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const attId = decodeURIComponent(p.slice('/api/v1/e2ee/attachments/'.length));
        const att = encryptedAttachments.get(attId);
        if (!att) return sendJson(res, 404, { error: 'not_found' });
        if (!att.allowedUserIds.has(auth.user.id)) {
          audit.log({ eventType: 'IDOR_ATTACHMENT_DENIED', severity: 'HIGH', actorId: auth.user.id, targetId: attId, ip });
          return sendJson(res, 403, { error: 'forbidden' });
        }
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/octet-stream');
        res.setHeader('Content-Disposition', 'attachment; filename="encrypted.bin"');
        res.setHeader('X-Ciphertext-SHA256', att.ciphertextSha256);
        res.end(att.ciphertextBuf);
        return;
      }

      if (req.method === 'POST' && p === '/api/v1/messages') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, config.maxJsonBytes);
        const recipientId = String(body.recipientId || '');
        const protocol = String(body.protocol || '');
        const ciphertext = String(body.ciphertext || '');
        const senderKeyId = String(body.senderKeyId || '');
        const envelopes = Array.isArray(body.envelopes) ? body.envelopes : null;
        const attachments = Array.isArray(body.attachments) ? body.attachments : [];

        if (!usersById.has(recipientId)) return sendJson(res, 404, { error: 'recipient_not_found' });
        // Reject unencrypted plaintext submissions or raw keys — require explicit E2EE envelope
        const hasSingle = ciphertext && protocol === 'signal-x3dh-dr-v1' && senderKeyId;
        const hasFanout = envelopes && envelopes.length > 0 && envelopes.every(e => e && e.recipientDeviceId && e.ciphertext && e.protocol === 'signal-x3dh-dr-v1' && e.senderKeyId);
        if (body.plaintext || body.text || body.body || body.attachmentKey || body.privateKey || (!hasSingle && !hasFanout)) {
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
          protocol: hasFanout ? 'signal-x3dh-dr-v1' : protocol,
          senderKeyId: hasFanout ? envelopes[0].senderKeyId : senderKeyId,
          ciphertext: hasFanout ? null : ciphertext, // Opaque E2EE ciphertext — server never inspects or logs
          envelopes: hasFanout ? envelopes.map(e => ({
            recipientDeviceId: String(e.recipientDeviceId),
            protocol: String(e.protocol),
            senderKeyId: String(e.senderKeyId),
            ciphertext: String(e.ciphertext),
            mac: e.mac ? String(e.mac) : null,
          })) : null,
          attachments: attachments.map(a => ({
            attachmentId: String(a.attachmentId || ''),
            ciphertextSha256: String(a.ciphertextSha256 || ''),
            wrappedKey: String(a.wrappedKey || ''),
            nonce: String(a.nonce || ''),
          })),
          sentAt: new Date().toISOString(),
        };
        conv.messages.push(msg);
        // Privacy-preserving push notification: NEVER includes message content or sender plaintext preview
        pushNotification(recipientId, 'NEW_ENCRYPTED_MESSAGE', 'Yeni şifreli mesaj');
        audit.log({ eventType: 'E2EE_MESSAGE_RELAYED', severity: 'INFO', actorId: auth.user.id, targetId: recipientId, ip, meta: { convId, protocol: msg.protocol, deviceCount: hasFanout ? envelopes.length : 1, attachmentCount: attachments.length } });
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
        const voiceMuted = roomSvc.isVoiceMuted(roomId, auth.user.id);
        const signalingToken = signAccessToken(
          { sub: auth.user.id, roomId, transport: 'DTLS-SRTP', scope: voiceMuted ? 'voice_listen' : 'voice_join', voiceMuted },
          config.voiceSignSecret,
          { issuer: config.jwtIssuer, audience: 'vexona-rtc', ttlSec: config.voiceTokenTtlSec }
        );
        audit.log({ eventType: 'VOICE_TOKEN_ISSUED', severity: 'INFO', actorId: auth.user.id, targetId: roomId, ip, meta: { voiceMuted } });
        return sendJson(res, 200, { signalingToken, mediaEncryption: 'DTLS-SRTP', voiceMuted, expiresIn: config.voiceTokenTtlSec });
      }

      /* 6. ADMIN AUDIT LOG (RBAC + MFA required) */
      if (req.method === 'GET' && p === '/api/v1/admin/audit') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        if (!assertRole(auth.user, 'admin') || !auth.session.mfaVerified) {
          audit.log({ eventType: 'ADMIN_ACCESS_DENIED', severity: 'HIGH', actorId: auth.user.id, ip });
          return sendJson(res, 403, { error: 'admin_mfa_required' });
        }
        return sendJson(res, 200, { integrity: audit.verifyChain(), ledgerIntegrity: ledger.verifyLedgerChain(), events: audit.listRecent(50) });
      }

      /* 7. PAYMENTS, MONEY INFLOW/OUTFLOW, DOUBLE-ENTRY LEDGER & DUAL-CONTROL */
      if (req.method === 'GET' && p === '/api/v1/wallet/balance') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const acct = `user:${auth.user.id}`;
        return sendJson(res, 200, {
          balanceOrbs: ledger.getBalance(acct),
          dailyWithdrawnOrbs: ledger.getDailyWithdrawalTotal(auth.user.id),
          dailyLimitOrbs: config.dailyWithdrawalLimitOrbs,
          entries: ledger.getAccountEntries(acct, 20),
        });
      }

      // Signed payment provider webhook (Stripe/iyzico/Play/StoreKit style HMAC + timestamp replay check)
      if (req.method === 'POST' && p === '/api/v1/payments/webhook') {
        const rawBody = await readRawBody(req, config.maxJsonBytes);
        const sigCheck = verifyWebhookSignature({
          rawBody,
          signatureHeader: req.headers['x-webhook-signature'],
          timestampHeader: req.headers['x-webhook-timestamp'],
          secret: config.webhookSecret,
        });
        if (!sigCheck.ok) {
          audit.log({ eventType: 'PAYMENT_WEBHOOK_REJECTED', severity: 'HIGH', ip, meta: { reason: sigCheck.reason } });
          return sendJson(res, 401, { error: sigCheck.reason });
        }
        let body;
        try { body = JSON.parse(rawBody); } catch { return sendJson(res, 400, { error: 'invalid_json' }); }
        const eventId = String(body.eventId || '');
        const userId = String(body.userId || '');
        const pack = ORB_CATALOG[String(body.packId || '')];
        if (!eventId || !usersById.has(userId) || !pack) {
          return sendJson(res, 400, { error: 'invalid_webhook_payload' });
        }
        // Replay / duplicate credit prevention
        if (ledger.processedWebhookEvents.has(eventId)) {
          return sendJson(res, 200, { ok: true, duplicate: true });
        }
        // Ignore any client/body price overrides — ALWAYS use server-side catalog values
        if (body.priceCents !== undefined && Number(body.priceCents) !== pack.priceCents) {
          audit.log({ eventType: 'PAYMENT_PRICE_MISMATCH', severity: 'CRITICAL', actorId: userId, ip, meta: { eventId, packId: pack.id } });
          return sendJson(res, 400, { error: 'price_mismatch' });
        }
        ledger.processedWebhookEvents.add(eventId);
        const entry = ledger.postEntry({
          debitAccount: 'platform:treasury',
          creditAccount: `user:${userId}`,
          amount: pack.orbs,
          kind: 'deposit',
          refId: eventId,
          meta: { packId: pack.id, priceCents: pack.priceCents, currency: pack.currency },
        });
        pushNotification(userId, 'WALLET_DEPOSIT', `${pack.orbs} Orb hesabına yüklendi.`);
        audit.log({ eventType: 'WALLET_DEPOSIT', severity: 'INFO', actorId: userId, targetId: entry.id, ip, meta: { eventId, orbs: pack.orbs } });
        return sendJson(res, 201, { ok: true, entryId: entry.id, creditedOrbs: pack.orbs, balanceOrbs: ledger.getBalance(`user:${userId}`) });
      }

      // Idempotent spend / gift debit (prevents double-spending & race conditions)
      if (req.method === 'POST' && p === '/api/v1/wallet/spend') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, config.maxJsonBytes);
        const idemKey = req.headers['idempotency-key'];
        const idem = ledger.checkIdempotency(`spend:${auth.user.id}`, idemKey, body);
        if (!idem.ok) return sendJson(res, 400, { error: idem.error });
        if (idem.hit) return sendJson(res, 200, { ...idem.result, replayed: true });

        const amount = Number(body.amountOrbs);
        if (!Number.isInteger(amount) || amount <= 0 || amount > 100000) {
          return sendJson(res, 400, { error: 'invalid_amount' });
        }
        const entry = ledger.postEntry({
          debitAccount: `user:${auth.user.id}`,
          creditAccount: 'platform:revenue',
          amount,
          kind: 'spend',
          refId: String(body.itemId || 'gift').slice(0, 64),
        });
        const result = { ok: true, entryId: entry.id, balanceOrbs: ledger.getBalance(`user:${auth.user.id}`) };
        ledger.saveIdempotency(idem.cacheKey, idem.reqHash, result);
        audit.log({ eventType: 'WALLET_SPEND', severity: 'INFO', actorId: auth.user.id, targetId: entry.id, ip, meta: { amount } });
        return sendJson(res, 201, result);
      }

      // Withdrawal request (requires re-auth + idempotency key + daily limit + dual-control above threshold)
      if (req.method === 'POST' && p === '/api/v1/wallet/withdraw') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        if (!verifyReauth(req, auth)) return sendJson(res, 403, { error: 'reauth_required' });
        const body = await readJsonBody(req, config.maxJsonBytes);
        const idemKey = req.headers['idempotency-key'];
        const idem = ledger.checkIdempotency(`withdraw:${auth.user.id}`, idemKey, body);
        if (!idem.ok) return sendJson(res, 400, { error: idem.error });
        if (idem.hit) return sendJson(res, 200, { ...idem.result, replayed: true });

        const amount = Number(body.amountOrbs);
        if (!Number.isInteger(amount) || amount <= 0) return sendJson(res, 400, { error: 'invalid_amount' });
        if (ledger.getDailyWithdrawalTotal(auth.user.id) + amount > config.dailyWithdrawalLimitOrbs) {
          audit.log({ eventType: 'WITHDRAWAL_LIMIT_BLOCK', severity: 'WARN', actorId: auth.user.id, ip, meta: { amount } });
          return sendJson(res, 429, { error: 'daily_withdrawal_limit_exceeded' });
        }

        // Hold funds immediately in escrow account to prevent concurrent double-withdrawal
        const escrowEntry = ledger.postEntry({
          debitAccount: `user:${auth.user.id}`,
          creditAccount: 'platform:payout_escrow',
          amount,
          kind: 'withdrawal_hold',
          refId: crypto.randomUUID(),
        });
        const needsDualControl = amount >= config.dualControlThresholdOrbs;
        const withdrawal = {
          id: crypto.randomUUID(),
          userId: auth.user.id,
          amountOrbs: amount,
          escrowEntryId: escrowEntry.id,
          status: needsDualControl ? 'pending_dual_approval' : 'approved',
          approvals: [],
          createdAt: new Date().toISOString(),
        };
        ledger.withdrawals.set(withdrawal.id, withdrawal);
        if (needsDualControl) {
          ledger.adminApprovals.set(withdrawal.id, {
            id: withdrawal.id,
            type: 'high_value_withdrawal',
            targetUserId: auth.user.id,
            amountOrbs: amount,
            approvers: [],
            status: 'pending',
          });
        }
        const result = { ok: true, withdrawalId: withdrawal.id, status: withdrawal.status, needsDualControl, balanceOrbs: ledger.getBalance(`user:${auth.user.id}`) };
        ledger.saveIdempotency(idem.cacheKey, idem.reqHash, result);
        pushNotification(auth.user.id, 'WITHDRAWAL_REQUESTED', `${amount} Orb çekim talebi oluşturuldu (${withdrawal.status}).`);
        audit.log({ eventType: 'WITHDRAWAL_REQUESTED', severity: needsDualControl ? 'HIGH' : 'INFO', actorId: auth.user.id, targetId: withdrawal.id, ip, meta: { amount, needsDualControl } });
        return sendJson(res, 201, result);
      }

      // Admin Dual-Control (Maker-Checker): high-value withdrawal needs TWO DISTINCT MFA-verified admins
      if (req.method === 'POST' && p.startsWith('/api/v1/admin/approvals/') && p.endsWith('/decide')) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        if (!assertRole(auth.user, 'admin') || !auth.session.mfaVerified) {
          audit.log({ eventType: 'ADMIN_APPROVAL_DENIED', severity: 'HIGH', actorId: auth.user.id, ip });
          return sendJson(res, 403, { error: 'admin_mfa_required' });
        }
        const id = decodeURIComponent(p.slice('/api/v1/admin/approvals/'.length, -'/decide'.length));
        const approval = ledger.adminApprovals.get(id);
        const withdrawal = ledger.withdrawals.get(id);
        if (!approval || !withdrawal) return sendJson(res, 404, { error: 'not_found' });
        if (approval.status !== 'pending') return sendJson(res, 409, { error: 'already_decided' });
        const body = await readJsonBody(req, config.maxJsonBytes);
        if (body.decision === 'reject') {
          approval.status = 'rejected';
          withdrawal.status = 'rejected';
          ledger.reverseEntry(withdrawal.escrowEntryId, 'withdrawal_rejected', auth.user.id);
          audit.log({ eventType: 'DUAL_CONTROL_REJECTED', severity: 'WARN', actorId: auth.user.id, targetId: id, ip });
          return sendJson(res, 200, { ok: true, status: 'rejected' });
        }
        if (approval.approvers.includes(auth.user.id)) {
          audit.log({ eventType: 'DUAL_CONTROL_SELF_APPROVE_BLOCK', severity: 'HIGH', actorId: auth.user.id, targetId: id, ip });
          return sendJson(res, 409, { error: 'distinct_second_admin_required' });
        }
        approval.approvers.push(auth.user.id);
        if (approval.approvers.length >= 2) {
          approval.status = 'approved';
          withdrawal.status = 'approved';
          ledger.postEntry({
            debitAccount: 'platform:payout_escrow',
            creditAccount: 'platform:external_payout',
            amount: withdrawal.amountOrbs,
            kind: 'payout_settled',
            refId: id,
          });
          audit.log({ eventType: 'DUAL_CONTROL_APPROVED', severity: 'HIGH', actorId: auth.user.id, targetId: id, ip });
          return sendJson(res, 200, { ok: true, status: 'approved', approversCount: 2 });
        }
        audit.log({ eventType: 'DUAL_CONTROL_FIRST_APPROVAL', severity: 'INFO', actorId: auth.user.id, targetId: id, ip });
        return sendJson(res, 200, { ok: true, status: 'awaiting_second_admin', approversCount: 1 });
      }

      // Chargeback / Reversal (immutable counter-entry; admin + MFA + re-auth required)
      if (req.method === 'POST' && p === '/api/v1/admin/ledger/reverse') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        if (!assertRole(auth.user, 'admin') || !auth.session.mfaVerified) {
          return sendJson(res, 403, { error: 'admin_mfa_required' });
        }
        if (!verifyReauth(req, auth)) return sendJson(res, 403, { error: 'reauth_required' });
        const body = await readJsonBody(req, config.maxJsonBytes);
        const rev = ledger.reverseEntry(String(body.entryId || ''), body.reason || 'chargeback', auth.user.id);
        audit.log({ eventType: 'LEDGER_REVERSAL', severity: 'HIGH', actorId: auth.user.id, targetId: rev.id, ip, meta: { origId: body.entryId } });
        return sendJson(res, 201, { ok: true, reversalEntryId: rev.id });
      }

      /* 8. GOOGLE PLAY INTEGRITY, BILLING & RTDN */
      if (req.method === 'POST' && p === '/api/v1/play/integrity/verify') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, config.maxJsonBytes);
        const check = await verifyPlayIntegrityToken({
          integrityToken: body.integrityToken,
          expectedNonce: body.expectedNonce,
          decodeVerdict: playIntegrityDecoder,
        });
        if (!check.ok) {
          audit.log({ eventType: 'PLAY_INTEGRITY_FAILED', severity: 'HIGH', actorId: auth.user.id, ip, meta: { reason: check.reason } });
          return sendJson(res, 403, { error: check.reason });
        }
        audit.log({ eventType: 'PLAY_INTEGRITY_VERIFIED', severity: 'INFO', actorId: auth.user.id, ip });
        return sendJson(res, 200, { ok: true, verdict: check.verdict, deviceLabels: check.deviceLabels });
      }

      if (req.method === 'POST' && p === '/api/v1/play/billing/verify') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, config.maxJsonBytes);
        const check = await verifyPlayBillingPurchase({
          purchaseToken: body.purchaseToken,
          productId: body.productId,
          verifyWithGoogleApi: playBillingVerifier,
        });
        if (!check.ok) {
          audit.log({ eventType: 'PLAY_BILLING_REJECTED', severity: 'HIGH', actorId: auth.user.id, ip, meta: { reason: check.reason } });
          return sendJson(res, 400, { error: check.reason });
        }
        // Prevent duplicate purchaseToken credit
        if (playPurchases.has(check.purchaseTokenHash)) {
          return sendJson(res, 409, { error: 'purchase_token_already_redeemed' });
        }
        const entry = ledger.postEntry({
          debitAccount: 'platform:play_store_receivable',
          creditAccount: `user:${auth.user.id}`,
          amount: check.pack.orbs,
          kind: 'play_deposit',
          refId: check.orderId,
          meta: { productId: check.pack.id, priceCents: check.pack.priceCents },
        });
        playPurchases.set(check.purchaseTokenHash, {
          userId: auth.user.id,
          productId: check.pack.id,
          orderId: check.orderId,
          ledgerEntryId: entry.id,
          status: 'purchased',
        });
        pushNotification(auth.user.id, 'WALLET_DEPOSIT', `Google Play ile ${check.pack.orbs} Loby Gold yüklendi.`);
        audit.log({ eventType: 'PLAY_BILLING_CREDITED', severity: 'INFO', actorId: auth.user.id, targetId: entry.id, ip, meta: { productId: check.pack.id, lobbyGold: check.pack.orbs, currency: 'Loby Gold' } });
        const bal = ledger.getBalance(`user:${auth.user.id}`);
        return sendJson(res, 201, { ok: true, currency: 'Loby Gold', entryId: entry.id, creditedLobbyGold: check.pack.orbs, lobbyGoldBalance: bal, creditedOrbs: check.pack.orbs, balanceOrbs: bal });
      }

      if (req.method === 'POST' && p === '/api/v1/play/rtdn') {
        const rawBody = await readRawBody(req, config.maxJsonBytes);
        const sigCheck = verifyRtdnSignature({
          rawBody,
          signatureHeader: req.headers['x-rtdn-signature'],
          timestampHeader: req.headers['x-rtdn-timestamp'],
          secret: config.webhookSecret,
        });
        if (!sigCheck.ok) {
          audit.log({ eventType: 'PLAY_RTDN_REJECTED', severity: 'HIGH', ip, meta: { reason: sigCheck.reason } });
          return sendJson(res, 401, { error: sigCheck.reason });
        }
        let body;
        try { body = JSON.parse(rawBody); } catch { return sendJson(res, 400, { error: 'invalid_json' }); }
        const tokHash = sha256Hex(String(body.purchaseToken || ''));
        const rec = playPurchases.get(tokHash);
        if (!rec) return sendJson(res, 404, { error: 'purchase_not_found' });
        if (body.notificationType === 'refund' || body.notificationType === 'revoked') {
          if (rec.status !== 'purchased') return sendJson(res, 200, { ok: true, duplicate: true });
          rec.status = body.notificationType === 'refund' ? 'refunded' : 'revoked';
          const rev = ledger.reverseEntry(rec.ledgerEntryId, `play_${rec.status}`, 'google_rtdn');
          pushNotification(rec.userId, 'WALLET_REVERSAL', `Google Play işlemi iptal/iade edildi.`);
          audit.log({ eventType: 'PLAY_RTDN_REVERSED', severity: 'HIGH', actorId: rec.userId, targetId: rev.id, ip, meta: { status: rec.status } });
          return sendJson(res, 200, { ok: true, status: rec.status, reversalEntryId: rev.id });
        }
        return sendJson(res, 200, { ok: true, status: rec.status });
      }

      /* 10. GLOBAL LANGUAGE, CURRENCY, FX, PRICING, TRANSLATION & INTERNATIONAL PAYMENTS */
      if (req.method === 'GET' && p === '/api/v1/global/bootstrap') {
        const auth = authenticate(req);
        const ipCountry = String(req.headers['x-country-code'] || '').toUpperCase();
        const deviceLocale = String(url.searchParams.get('locale') || req.headers['accept-language'] || '').split(',')[0].trim();
        const platform = String(url.searchParams.get('platform') || 'web');
        const detected = globalSvc.detectLocale({
          userId: auth.ok ? auth.user.id : null,
          selectedLang: url.searchParams.get('lang') || null,
          selectedCurrency: url.searchParams.get('currency') || null,
          selectedCountry: url.searchParams.get('country') || null,
          deviceLocale,
          ipCountry,
        });
        const packages = globalSvc.listPackagesForLocale({ country: detected.country, currency: detected.currency, bcp47: detected.bcp47 });
        const paymentMethods = globalSvc.getSupportedPaymentMethods(detected.country, detected.currency, platform);
        return sendJson(res, 200, {
          detected,
          languagesCount: globalSvc.listLanguages().length,
          currenciesCount: globalSvc.listCurrencies().length,
          fx: globalSvc.getFxStatus(),
          packages,
          paymentMethods,
        });
      }

      if (req.method === 'GET' && p === '/api/v1/global/languages') {
        return sendJson(res, 200, { languages: globalSvc.listLanguages({ includeDisabled: false }) });
      }

      if (req.method === 'GET' && p === '/api/v1/global/currencies') {
        return sendJson(res, 200, { currencies: globalSvc.listCurrencies({ includeDeprecated: false }), fx: globalSvc.getFxStatus() });
      }

      if (req.method === 'GET' && p === '/api/v1/global/packages') {
        const country = String(url.searchParams.get('country') || req.headers['x-country-code'] || 'TR').toUpperCase();
        const currency = url.searchParams.get('currency') || null;
        const bcp47 = String(url.searchParams.get('bcp47') || 'tr-TR');
        try {
          const packages = globalSvc.listPackagesForLocale({ country, currency, bcp47 });
          return sendJson(res, 200, { packages, fx: globalSvc.getFxStatus() });
        } catch (err) {
          return sendJson(res, err.status || 400, { error: err.message });
        }
      }

      if (req.method === 'GET' && p === '/api/v1/global/preferences') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        return sendJson(res, 200, { preferences: globalSvc.getUserPrefs(auth.user.id) });
      }

      if (req.method === 'POST' && p === '/api/v1/global/preferences') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, config.maxJsonBytes);
        const preferences = globalSvc.setUserPrefs(auth.user.id, body);
        audit.log({ eventType: 'GLOBAL_PREFS_UPDATED', severity: 'INFO', actorId: auth.user.id, ip, meta: { lang: preferences.lang, currency: preferences.currency, country: preferences.country } });
        return sendJson(res, 200, { ok: true, preferences });
      }

      if (req.method === 'POST' && p === '/api/v1/i18n/translate') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const rl = limiter.check(`tr:${auth.user.id}`, { max: 40, windowMs: 60_000 });
        if (!rl.allowed) return sendJson(res, 429, { error: 'too_many_requests' });
        const body = await readJsonBody(req, config.maxJsonBytes);
        const result = globalSvc.translateText({ text: body.text, sourceLang: body.sourceLang || 'auto', targetLang: body.targetLang || 'en' });
        return sendJson(res, 200, result);
      }

      if (req.method === 'POST' && p === '/api/v1/payments/quote') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, config.maxJsonBytes);
        const quote = globalSvc.quotePackage(String(body.packageId || ''), {
          country: body.country || 'TR',
          currency: body.currency || null,
          bcp47: body.bcp47 || 'tr-TR',
        });
        const methods = globalSvc.getSupportedPaymentMethods(quote.country, quote.currency, body.platform || 'web');
        return sendJson(res, 200, { quote, paymentMethods: methods });
      }

      if (req.method === 'POST' && p === '/api/v1/payments/webhook/global') {
        const rawBody = await readRawBody(req, config.maxJsonBytes);
        const sigCheck = verifyWebhookSignature({
          rawBody,
          signatureHeader: req.headers['x-webhook-signature'],
          timestampHeader: req.headers['x-webhook-timestamp'],
          secret: config.webhookSecret,
        });
        if (!sigCheck.ok) {
          audit.log({ eventType: 'GLOBAL_WEBHOOK_REJECTED', severity: 'HIGH', ip, meta: { reason: sigCheck.reason } });
          return sendJson(res, 401, { error: sigCheck.reason });
        }
        let body;
        try { body = JSON.parse(rawBody); } catch { return sendJson(res, 400, { error: 'invalid_json' }); }
        const eventId = String(body.eventId || '');
        if (!eventId) return sendJson(res, 400, { error: 'event_id_required' });
        if (ledger.processedWebhookEvents.has(eventId)) {
          return sendJson(res, 200, { ok: true, duplicate: true });
        }
        const quote = globalSvc.quotes.get(String(body.quoteId || ''));
        if (!quote) return sendJson(res, 404, { error: 'quote_not_found' });
        const userId = String(body.userId || '');
        if (!usersById.has(userId)) return sendJson(res, 404, { error: 'user_not_found' });
        ledger.processedWebhookEvents.add(eventId);
        if (body.status !== 'succeeded') {
          globalSvc.orders.set(eventId, { orderId: eventId, userId, quoteId: quote.quoteId, currency: quote.currency, totalMinor: quote.totalMinor, coins: 0, status: 'failed', ts: new Date().toISOString() });
          audit.log({ eventType: 'GLOBAL_PAYMENT_FAILED', severity: 'WARN', actorId: userId, targetId: eventId, ip, meta: { currency: quote.currency } });
          return sendJson(res, 200, { ok: true, status: 'failed', creditedCoins: 0 });
        }
        const entry = ledger.postEntry({
          debitAccount: 'platform:revenue',
          creditAccount: `user:${userId}`,
          amount: quote.totalCoins,
          kind: 'global_coin_purchase',
          refId: eventId,
          meta: { quoteId: quote.quoteId, currency: quote.currency, totalMinor: quote.totalMinor, country: quote.country },
        });
        globalSvc.orders.set(eventId, { orderId: eventId, userId, quoteId: quote.quoteId, currency: quote.currency, totalMinor: quote.totalMinor, coins: quote.totalCoins, status: 'paid', ledgerEntryId: entry.id, ts: new Date().toISOString() });
        pushNotification(userId, 'WALLET_DEPOSIT', `${quote.totalCoins} Loby Gold hesabına eklendi (${quote.displayTotal}).`);
        audit.log({ eventType: 'GLOBAL_PAYMENT_CREDITED', severity: 'INFO', actorId: userId, targetId: entry.id, ip, meta: { currency: quote.currency, coins: quote.totalCoins } });
        return sendJson(res, 201, { ok: true, status: 'paid', entryId: entry.id, creditedCoins: quote.totalCoins, balanceOrbs: ledger.getBalance(`user:${userId}`) });
      }

      if (req.method === 'GET' && p === '/api/v1/admin/global/overview') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        if (!assertRole(auth.user, 'admin')) return sendJson(res, 403, { error: 'forbidden' });
        return sendJson(res, 200, globalSvc.getAdminOverview());
      }

      /* 11. LOBI GIFT WORLD & VIRTUAL COUPLE / MARRIAGE SYSTEM */
      if (req.method === 'GET' && p === '/api/v1/gifts/catalog') {
        const category = url.searchParams.get('category') || 'all';
        const search = url.searchParams.get('search') || '';
        const sort = url.searchParams.get('sort') || 'default';
        return sendJson(res, 200, { categories: giftWorld.categories, gifts: giftWorld.listCatalog({ category, search, sort }) });
      }

      if (req.method === 'POST' && p === '/api/v1/gifts/send') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, config.maxJsonBytes);
        const result = giftWorld.sendGift({
          senderId: auth.user.id,
          recipientId: String(body.recipientId || ''),
          giftId: String(body.giftId || ''),
          quantity: body.quantity ?? 1,
          context: String(body.context || 'profile'),
          roomId: body.roomId ? String(body.roomId) : null,
          idempotencyKey: req.headers['idempotency-key'] || body.idempotencyKey,
        });
        audit.log({ eventType: 'GIFT_SENT', severity: 'INFO', actorId: auth.user.id, targetId: String(body.recipientId || ''), ip, meta: { giftId: body.giftId, qty: body.quantity ?? 1, totalCost: result.transaction.totalCost } });
        return sendJson(res, 201, result);
      }

      if (req.method === 'GET' && p === '/api/v1/gifts/history') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        return sendJson(res, 200, giftWorld.getHistoryForUser(auth.user.id));
      }

      if (req.method === 'POST' && p === '/api/v1/couples/propose') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, config.maxJsonBytes);
        const proposal = giftWorld.proposeCouple({
          fromUserId: auth.user.id,
          toUserId: String(body.toUserId || ''),
          ringId: body.ringId,
          stage: body.stage,
          message: body.message,
        });
        return sendJson(res, 201, { ok: true, proposal });
      }

      if (req.method === 'POST' && p === '/api/v1/couples/respond') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, config.maxJsonBytes);
        const out = giftWorld.respondProposal({ userId: auth.user.id, proposalId: body.proposalId, accept: Boolean(body.accept) });
        return sendJson(res, 200, out);
      }

      if (req.method === 'POST' && p === '/api/v1/couples/upgrade') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, config.maxJsonBytes);
        const out = giftWorld.upgradeCoupleStage({ userId: auth.user.id, coupleId: body.coupleId, targetStage: body.targetStage });
        return sendJson(res, 200, out);
      }

      if (req.method === 'POST' && p === '/api/v1/couples/end') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, config.maxJsonBytes);
        const out = giftWorld.endCouple({ userId: auth.user.id, coupleId: body.coupleId });
        return sendJson(res, 200, out);
      }

      if (req.method === 'GET' && p === '/api/v1/admin/gifts/stats') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        if (!assertRole(auth.user, 'admin')) return sendJson(res, 403, { error: 'forbidden' });
        return sendJson(res, 200, giftWorld.adminStats());
      }

      if (req.method === 'POST' && p === '/api/v1/admin/gifts') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        if (!assertRole(auth.user, 'admin')) return sendJson(res, 403, { error: 'forbidden' });
        const body = await readJsonBody(req, config.maxJsonBytes);
        const gift = giftWorld.adminUpsertGift(body);
        return sendJson(res, 201, { ok: true, gift });
      }

      /* 12. LOBIYOGO – GLOBAL SOCIAL LEAGUE */
      if (req.method === 'GET' && p === '/api/v1/league/rankings') {
        return sendJson(res, 200, league.getRankings({
          category: url.searchParams.get('category') || 'popularity',
          geoLevel: url.searchParams.get('geoLevel') || 'global',
          period: url.searchParams.get('period') || 'today',
          country: url.searchParams.get('country') || '',
          city: url.searchParams.get('city') || '',
          district: url.searchParams.get('district') || '',
        }));
      }

      if (req.method === 'GET' && p === '/api/v1/league/events') {
        return sendJson(res, 200, { events: league.events });
      }

      if (req.method === 'GET' && p === '/api/v1/league/clubs') {
        return sendJson(res, 200, { clubs: [...league.clubs.values()] });
      }

      if (req.method === 'POST' && p === '/api/v1/league/clubs') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, config.maxJsonBytes);
        const club = league.createClub({ ownerId: auth.user.id, name: body.name, description: body.description });
        return sendJson(res, 201, { ok: true, club });
      }

      if (req.method === 'GET' && p === '/api/v1/admin/league/overview') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        if (!assertRole(auth.user, 'admin')) return sendJson(res, 403, { error: 'forbidden' });
        return sendJson(res, 200, league.getAdminOverview());
      }

      if (req.method === 'POST' && p === '/api/v1/admin/league/weights') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        if (!assertRole(auth.user, 'admin')) return sendJson(res, 403, { error: 'forbidden' });
        const body = await readJsonBody(req, config.maxJsonBytes);
        const weights = league.updateWeights(body);
        return sendJson(res, 200, { ok: true, weights });
      }

      /* 13. CATEGORY-ISOLATED CHAT ROOMS, OWNER AUTHORITY, DESIGN STORE & GOLD ECONOMY */
      if (req.method === 'GET' && p === '/api/v1/rooms/categories') {
        return sendJson(res, 200, { categories: roomSvc.getCategories() });
      }

      if (req.method === 'GET' && p === '/api/v1/rooms/backgrounds') {
        const auth = authenticate(req);
        const userId = auth.ok ? auth.user.id : null;
        return sendJson(res, 200, { backgrounds: roomSvc.listBackgrounds(userId) });
      }

      if (req.method === 'GET' && p === '/api/v1/rooms/backgrounds/mine') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        return sendJson(res, 200, { backgrounds: roomSvc.getUserBackgrounds(auth.user.id) });
      }

      if (req.method === 'POST' && p === '/api/v1/rooms/backgrounds/buy') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, config.maxJsonBytes);
        const out = roomSvc.buyBackground({
          userId: auth.user.id,
          backgroundId: String(body.backgroundId || ''),
          idempotencyKey: req.headers['idempotency-key'] || body.idempotencyKey || null,
        });
        audit.log({ eventType: 'ROOM_BG_PURCHASED', severity: 'INFO', actorId: auth.user.id, targetId: out.background.id, ip, meta: { priceGold: out.background.priceGold } });
        return sendJson(res, 201, out);
      }

      if (req.method === 'GET' && p === '/api/v1/wallet/lobby-gold') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const bal = ledger.getBalance(`user:${auth.user.id}`);
        return sendJson(res, 200, {
          currency: 'Loby Gold',
          lobbyGoldBalance: bal,
          roomCreationFeeLobbyGold: 10,
          entries: ledger.getAccountEntries(`user:${auth.user.id}`, 50),
          transactions: roomSvc.listGoldTransactions(auth.user.id, 50),
        });
      }

      if (req.method === 'GET' && p === '/api/v1/play/billing/catalog') {
        return sendJson(res, 200, {
          currency: 'Loby Gold',
          provider: 'google_play_billing',
          packs: Object.values(ORB_CATALOG).map(pk => ({
            productId: pk.id,
            lobbyGold: pk.orbs,
            priceCents: pk.priceCents,
            fiatCurrency: pk.currency,
          })),
        });
      }

      if (req.method === 'POST' && p === '/api/v1/wallet/migrate-lobby-gold') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        return sendJson(res, 200, { currency: 'Loby Gold', ...roomSvc.migrateLegacyGoldToLobbyGold(auth.user.id) });
      }

      if (req.method === 'GET' && p === '/api/v1/wallet/gold') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        return sendJson(res, 200, {
          currency: 'Loby Gold',
          lobbyGoldBalance: roomSvc.getGoldBalance(auth.user.id),
          goldBalance: roomSvc.getGoldBalance(auth.user.id),
          roomCreationFeeGold: 10,
          transactions: roomSvc.listGoldTransactions(auth.user.id, 50),
        });
      }

      if (req.method === 'GET' && p === '/api/v1/rooms/mine') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const rooms = roomSvc.getOwnerActiveRooms(auth.user.id);
        return sendJson(res, 200, { count: rooms.length, maxPerUser: 4, rooms });
      }

      if (req.method === 'GET' && p === '/api/v1/rooms') {
        const categoryId = String(url.searchParams.get('categoryId') || '');
        const page = url.searchParams.get('page') || '1';
        const pageSize = url.searchParams.get('pageSize') || '20';
        const result = roomSvc.listRooms({ categoryId, page, pageSize });
        return sendJson(res, 200, result);
      }

      if (req.method === 'POST' && p === '/api/v1/rooms') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, config.maxJsonBytes);
        const room = roomSvc.createRoom({
          ownerUserId: auth.user.id,
          categoryId: String(body.categoryId || ''),
          roomName: body.roomName || body.name,
          description: body.description || body.desc,
          maxUsers: body.maxUsers,
          isPrivate: Boolean(body.isPrivate),
          passwordHash: body.passwordHash || '',
          autoMatch: body.autoMatch !== undefined ? Boolean(body.autoMatch) : true,
          rules: body.rules,
          startEmpty: Boolean(body.startEmpty),
          chargeFee: true,
          idempotencyKey: req.headers['idempotency-key'] || body.idempotencyKey || null,
        });
        audit.log({ eventType: 'ROOM_CREATED', severity: 'INFO', actorId: auth.user.id, targetId: room.room_id, ip, meta: { categoryId: room.category_id, code: room.public_room_code, feeGold: 10 } });
        return sendJson(res, 201, { ok: true, room, goldBalance: roomSvc.getGoldBalance(auth.user.id) });
      }

      if (req.method === 'POST' && p === '/api/v1/rooms/match') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, config.maxJsonBytes);
        const result = roomSvc.matchmake({ userId: auth.user.id, categoryId: String(body.categoryId || '') });
        return sendJson(res, 200, result);
      }

      if (req.method === 'POST' && p === '/api/v1/rooms/join-by-code') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, config.maxJsonBytes);
        const result = roomSvc.joinRoom({
          userId: auth.user.id,
          categoryId: String(body.categoryId || ''),
          publicRoomCode: String(body.publicRoomCode || body.roomCode || body.code || ''),
        });
        return sendJson(res, 200, result);
      }

      if (req.method === 'POST' && p.startsWith('/api/v1/rooms/') && p.endsWith('/moderate')) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const roomId = decodeURIComponent(p.slice('/api/v1/rooms/'.length, -'/moderate'.length));
        const body = await readJsonBody(req, config.maxJsonBytes);
        const out = roomSvc.moderateUser({
          ownerUserId: auth.user.id,
          roomId,
          targetUserId: body.targetUserId,
          action: body.action,
        });
        audit.log({ eventType: 'ROOM_MODERATION', severity: 'INFO', actorId: auth.user.id, targetId: roomId, ip, meta: { action: body.action, targetUserId: body.targetUserId } });
        return sendJson(res, 200, out);
      }

      if (req.method === 'POST' && p.startsWith('/api/v1/rooms/') && p.endsWith('/messages')) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const roomId = decodeURIComponent(p.slice('/api/v1/rooms/'.length, -'/messages'.length));
        const body = await readJsonBody(req, config.maxJsonBytes);
        const out = roomSvc.postRoomMessage({
          userId: auth.user.id,
          roomId,
          channel: body.channel || 'chat',
          text: body.text,
        });
        return sendJson(res, 201, out);
      }

      if (req.method === 'POST' && p.startsWith('/api/v1/rooms/') && p.endsWith('/seats/toggle-lock')) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const roomId = decodeURIComponent(p.slice('/api/v1/rooms/'.length, -'/seats/toggle-lock'.length));
        const body = await readJsonBody(req, config.maxJsonBytes);
        return sendJson(res, 200, roomSvc.toggleSeatLock({ ownerUserId: auth.user.id, roomId, seatIndex: body.seatIndex }));
      }

      if (req.method === 'POST' && p.startsWith('/api/v1/rooms/') && p.endsWith('/seats/resize')) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const roomId = decodeURIComponent(p.slice('/api/v1/rooms/'.length, -'/seats/resize'.length));
        const body = await readJsonBody(req, config.maxJsonBytes);
        return sendJson(res, 200, roomSvc.resizeSeats({ ownerUserId: auth.user.id, roomId, newMaxUsers: body.newMaxUsers ?? body.maxUsers }));
      }

      if (req.method === 'POST' && p.startsWith('/api/v1/rooms/') && p.endsWith('/background')) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const roomId = decodeURIComponent(p.slice('/api/v1/rooms/'.length, -'/background'.length));
        const body = await readJsonBody(req, config.maxJsonBytes);
        return sendJson(res, 200, roomSvc.setRoomBackground({ ownerUserId: auth.user.id, roomId, backgroundId: body.backgroundId }));
      }

      if (req.method === 'POST' && p.startsWith('/api/v1/rooms/') && p.endsWith('/join')) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const roomId = decodeURIComponent(p.slice('/api/v1/rooms/'.length, -'/join'.length));
        const body = await readJsonBody(req, config.maxJsonBytes);
        const result = roomSvc.joinRoom({
          userId: auth.user.id,
          categoryId: String(body.categoryId || ''),
          roomId,
        });
        return sendJson(res, 200, result);
      }

      if (req.method === 'POST' && p.startsWith('/api/v1/rooms/') && p.endsWith('/leave')) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const roomId = decodeURIComponent(p.slice('/api/v1/rooms/'.length, -'/leave'.length));
        const result = roomSvc.leaveRoom({ userId: auth.user.id, roomId });
        return sendJson(res, 200, result);
      }

      if (req.method === 'DELETE' && p.startsWith('/api/v1/rooms/')) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const roomId = decodeURIComponent(p.slice('/api/v1/rooms/'.length));
        const isAdmin = assertRole(auth.user, 'admin');
        const result = roomSvc.deleteRoom({ userId: auth.user.id, isAdmin, roomId });
        audit.log({ eventType: 'ROOM_DELETED', severity: 'INFO', actorId: auth.user.id, targetId: roomId, ip });
        return sendJson(res, 200, result);
      }

      if (req.method === 'POST' && p === '/api/v1/admin/rooms/cleanup') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        if (!assertRole(auth.user, 'admin')) return sendJson(res, 403, { error: 'forbidden' });
        return sendJson(res, 200, roomSvc.runCleanup());
      }

      if (req.method === 'POST' && p === '/api/v1/admin/rooms/backgrounds/price') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        if (!assertRole(auth.user, 'admin')) return sendJson(res, 403, { error: 'forbidden' });
        const body = await readJsonBody(req, config.maxJsonBytes);
        return sendJson(res, 200, { ok: true, background: roomSvc.adminUpdateBackgroundPrice(body.backgroundId, body.priceGold) });
      }

      /* 15. REPORT, MODERATION, ASSIGNMENT & ADMIN MANAGEMENT SYSTEM */
      if (req.method === 'GET' && p === '/api/v1/moderation/catalog') {
        return sendJson(res, 200, getModCatalog());
      }

      if (req.method === 'POST' && p === '/api/v1/reports') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, config.maxJsonBytes);
        const ticket = moderation.submitReport({
          reporterUserId: auth.user.id,
          reportType: body.reportType,
          reportedUserId: body.reportedUserId,
          category: body.category,
          reasons: body.reasons,
          title: body.title,
          description: body.description,
          evidenceFiles: body.evidenceFiles,
          appMeta: body.appMeta,
        });
        return sendJson(res, 201, { ok: true, ticket });
      }

      if (req.method === 'GET' && p === '/api/v1/reports/mine') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        return sendJson(res, 200, { tickets: moderation.getMyTickets(auth.user.id) });
      }

      if (req.method === 'GET' && p === '/api/v1/moderation/notifications') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        return sendJson(res, 200, moderation.getNotificationsForUser(auth.user.id));
      }

      if (req.method === 'POST' && p === '/api/v1/moderation/notifications/read') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        return sendJson(res, 200, moderation.markNotificationsRead(auth.user.id));
      }

      if (req.method === 'GET' && p === '/api/v1/moderation/overview') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        if (!assertRole(auth.user, 'admin')) return sendJson(res, 403, { error: 'forbidden' });
        return sendJson(res, 200, moderation.getOverviewStats());
      }

      if (req.method === 'GET' && p === '/api/v1/moderation/reports') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const section = String(url.searchParams.get('section') || 'all');
        const actorIsAdmin = assertRole(auth.user, 'admin');
        return sendJson(res, 200, { reports: moderation.listReportsForActor({ actorUserId: auth.user.id, actorIsAdmin, section }) });
      }

      if (req.method === 'GET' && p.startsWith('/api/v1/moderation/reports/') && p.endsWith('/evidence')) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const reportId = decodeURIComponent(p.slice('/api/v1/moderation/reports/'.length, -'/evidence'.length));
        return sendJson(res, 200, moderation.getEvidence({ actorUserId: auth.user.id, actorIsAdmin: assertRole(auth.user, 'admin'), reportId }));
      }

      if (req.method === 'POST' && p.startsWith('/api/v1/moderation/reports/') && p.endsWith('/assign')) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const reportId = decodeURIComponent(p.slice('/api/v1/moderation/reports/'.length, -'/assign'.length));
        const body = await readJsonBody(req, config.maxJsonBytes);
        return sendJson(res, 200, moderation.assignReport({
          actorUserId: auth.user.id,
          actorIsAdmin: assertRole(auth.user, 'admin'),
          reportId,
          moderatorUserId: body.moderatorUserId,
          reason: body.reason,
        }));
      }

      if (req.method === 'POST' && p.startsWith('/api/v1/moderation/reports/') && p.endsWith('/accept')) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const reportId = decodeURIComponent(p.slice('/api/v1/moderation/reports/'.length, -'/accept'.length));
        return sendJson(res, 200, moderation.acceptAssignment({ actorUserId: auth.user.id, actorIsAdmin: assertRole(auth.user, 'admin'), reportId }));
      }

      if (req.method === 'POST' && p.startsWith('/api/v1/moderation/reports/') && p.endsWith('/start')) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const reportId = decodeURIComponent(p.slice('/api/v1/moderation/reports/'.length, -'/start'.length));
        return sendJson(res, 200, moderation.startReview({ actorUserId: auth.user.id, actorIsAdmin: assertRole(auth.user, 'admin'), reportId }));
      }

      if (req.method === 'POST' && p.startsWith('/api/v1/moderation/reports/') && p.endsWith('/request-reassign')) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const reportId = decodeURIComponent(p.slice('/api/v1/moderation/reports/'.length, -'/request-reassign'.length));
        const body = await readJsonBody(req, config.maxJsonBytes);
        return sendJson(res, 200, moderation.requestReassignment({ actorUserId: auth.user.id, reportId, reason: body.reason }));
      }

      if (req.method === 'POST' && p.startsWith('/api/v1/moderation/reports/') && p.endsWith('/request-admin')) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const reportId = decodeURIComponent(p.slice('/api/v1/moderation/reports/'.length, -'/request-admin'.length));
        const body = await readJsonBody(req, config.maxJsonBytes);
        return sendJson(res, 200, moderation.requestAdminReview({ actorUserId: auth.user.id, reportId, reason: body.reason }));
      }

      if (req.method === 'POST' && p.startsWith('/api/v1/moderation/reports/') && p.endsWith('/notes')) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const reportId = decodeURIComponent(p.slice('/api/v1/moderation/reports/'.length, -'/notes'.length));
        const body = await readJsonBody(req, config.maxJsonBytes);
        return sendJson(res, 201, moderation.addNote({ actorUserId: auth.user.id, actorIsAdmin: assertRole(auth.user, 'admin'), reportId, noteContent: body.noteContent, visibility: body.visibility }));
      }

      if (req.method === 'POST' && p.startsWith('/api/v1/moderation/reports/') && p.endsWith('/priority')) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const reportId = decodeURIComponent(p.slice('/api/v1/moderation/reports/'.length, -'/priority'.length));
        const body = await readJsonBody(req, config.maxJsonBytes);
        return sendJson(res, 200, moderation.updatePriority({ actorUserId: auth.user.id, actorIsAdmin: assertRole(auth.user, 'admin'), reportId, priorityLevel: body.priorityLevel }));
      }

      if (req.method === 'POST' && p.startsWith('/api/v1/moderation/reports/') && p.endsWith('/status')) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const reportId = decodeURIComponent(p.slice('/api/v1/moderation/reports/'.length, -'/status'.length));
        const body = await readJsonBody(req, config.maxJsonBytes);
        return sendJson(res, 200, moderation.updateReportStatus({ actorUserId: auth.user.id, actorIsAdmin: assertRole(auth.user, 'admin'), reportId, status: body.status }));
      }

      if (req.method === 'POST' && p === '/api/v1/moderation/actions') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, config.maxJsonBytes);
        return sendJson(res, 201, moderation.applySanction({
          actorUserId: auth.user.id,
          actorIsAdmin: assertRole(auth.user, 'admin'),
          reportId: body.reportId || null,
          targetUserId: body.targetUserId,
          actionType: body.actionType,
          reason: body.reason,
          durationKey: body.durationKey || null,
        }));
      }

      if (req.method === 'POST' && p === '/api/v1/admin/moderation/roles') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, config.maxJsonBytes);
        const rec = moderation.setModeratorRole({
          actorUserId: auth.user.id,
          actorIsAdmin: assertRole(auth.user, 'admin'),
          targetUserId: body.targetUserId,
          role: body.role,
          permissions: body.permissions,
          isActive: body.isActive !== undefined ? body.isActive : true,
          isOnline: body.isOnline !== undefined ? body.isOnline : true,
          maxActiveTasks: body.maxActiveTasks,
        });
        return sendJson(res, 200, { ok: true, role: rec });
      }

      if (req.method === 'POST' && p === '/api/v1/admin/moderation/auto-assign') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, config.maxJsonBytes);
        return sendJson(res, 200, moderation.setAutoAssign({ actorUserId: auth.user.id, actorIsAdmin: assertRole(auth.user, 'admin'), enabled: body.enabled }));
      }

      if (req.method === 'GET' && p === '/api/v1/admin/moderation/history') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        if (!assertRole(auth.user, 'admin')) return sendJson(res, 403, { error: 'forbidden' });
        return sendJson(res, 200, {
          assignments: moderation.assignments.slice(0, 100),
          actions: moderation.actions.slice(0, 100),
          auditLogs: moderation.auditLogs.slice(0, 100),
        });
      }

      /* 16. ADVANCED USER PROFILE, UNIQUE ID, AVATAR STUDIO, INVENTORY & LEVEL REWARDS */
      if (req.method === 'GET' && p === '/api/v1/profile/search') {
        const publicId = String(url.searchParams.get('publicId') || '');
        return sendJson(res, 200, { profile: avatarSvc.searchByPublicId(publicId) });
      }

      if (req.method === 'GET' && p === '/api/v1/avatar/catalog') {
        const auth = authenticate(req);
        return sendJson(res, 200, avatarSvc.getCatalog({
          userId: auth.ok ? auth.user.id : null,
          category: url.searchParams.get('category') || '',
          accessType: url.searchParams.get('accessType') || '',
          rarity: url.searchParams.get('rarity') || '',
          search: url.searchParams.get('search') || '',
          ownedOnly: url.searchParams.get('ownedOnly') === 'true',
        }));
      }

      if (req.method === 'GET' && p === '/api/v1/avatar/me') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        return sendJson(res, 200, avatarSvc.getMyState(auth.user.id));
      }

      if (req.method === 'POST' && p === '/api/v1/avatar/save') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, config.maxJsonBytes);
        return sendJson(res, 200, avatarSvc.saveAvatar({ userId: auth.user.id, config: body.config || {} }));
      }

      if (req.method === 'POST' && p === '/api/v1/avatar/buy') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, config.maxJsonBytes);
        return sendJson(res, 201, avatarSvc.purchaseProduct({
          userId: auth.user.id,
          productId: body.productId,
          idempotencyKey: req.headers['idempotency-key'] || body.idempotencyKey || null,
        }));
      }

      if (req.method === 'POST' && p === '/api/v1/avatar/combinations') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, config.maxJsonBytes);
        return sendJson(res, 201, avatarSvc.saveCombination({ userId: auth.user.id, name: body.name, config: body.config || {} }));
      }

      if (req.method === 'POST' && p.startsWith('/api/v1/avatar/combinations/') && p.endsWith('/apply')) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const combinationId = decodeURIComponent(p.slice('/api/v1/avatar/combinations/'.length, -'/apply'.length));
        return sendJson(res, 200, avatarSvc.applyCombination({ userId: auth.user.id, combinationId }));
      }

      if (req.method === 'DELETE' && p.startsWith('/api/v1/avatar/combinations/')) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const combinationId = decodeURIComponent(p.slice('/api/v1/avatar/combinations/'.length));
        return sendJson(res, 200, avatarSvc.deleteCombination({ userId: auth.user.id, combinationId }));
      }

      if (req.method === 'POST' && p === '/api/v1/profile/photo') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, config.maxJsonBytes);
        return sendJson(res, 200, avatarSvc.setProfilePhoto({ userId: auth.user.id, photoUrl: body.photoUrl }));
      }

      if (req.method === 'POST' && p === '/api/v1/profile/mode') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, config.maxJsonBytes);
        return sendJson(res, 200, avatarSvc.setActiveProfileType({ userId: auth.user.id, type: body.type }));
      }

      if (req.method === 'DELETE' && p === '/api/v1/profile/photo') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        return sendJson(res, 200, avatarSvc.removeProfilePhoto({ userId: auth.user.id }));
      }

      if (req.method === 'POST' && p === '/api/v1/xp/award') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        if (!assertRole(auth.user, 'admin')) return sendJson(res, 403, { error: 'forbidden' });
        const body = await readJsonBody(req, config.maxJsonBytes);
        return sendJson(res, 200, avatarSvc.awardXp({ userId: body.userId || auth.user.id, amount: body.amount, source: body.source }));
      }

      if (req.method === 'POST' && p === '/api/v1/admin/avatar/products') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, config.maxJsonBytes);
        return sendJson(res, 201, avatarSvc.adminUpsertProduct({ actorIsAdmin: assertRole(auth.user, 'admin'), product: body }));
      }

      /* 17. FOLLOWER-ONLY SOCIAL FEED, STORIES, STATUSES & ADVANCED PRIVACY */
      if (req.method === 'POST' && p === '/api/v1/social/follow') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, config.maxJsonBytes);
        return sendJson(res, 200, socialSvc.follow({ followerId: auth.user.id, targetId: String(body.targetId || '') }));
      }

      if (req.method === 'POST' && p === '/api/v1/social/unfollow') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, config.maxJsonBytes);
        return sendJson(res, 200, socialSvc.unfollow({ followerId: auth.user.id, targetId: String(body.targetId || '') }));
      }

      if (req.method === 'POST' && p === '/api/v1/social/follow-request/respond') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, config.maxJsonBytes);
        return sendJson(res, 200, socialSvc.respondFollowRequest({ targetId: auth.user.id, requesterId: String(body.requesterId || ''), accept: Boolean(body.accept) }));
      }

      if (req.method === 'GET' && p === '/api/v1/social/privacy') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        return sendJson(res, 200, { privacy: socialSvc.getPrivacy(auth.user.id) });
      }

      if (req.method === 'POST' && p === '/api/v1/social/privacy') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, config.maxJsonBytes);
        return sendJson(res, 200, socialSvc.updatePrivacy({ userId: auth.user.id, settings: body }));
      }

      if (req.method === 'POST' && p === '/api/v1/social/block') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, config.maxJsonBytes);
        return sendJson(res, 200, body.unblock ? socialSvc.unblockUser({ userId: auth.user.id, targetId: body.targetId }) : socialSvc.blockUser({ userId: auth.user.id, targetId: body.targetId }));
      }

      if (req.method === 'POST' && p === '/api/v1/social/mute') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, config.maxJsonBytes);
        return sendJson(res, 200, socialSvc.muteUser({ userId: auth.user.id, targetId: body.targetId, mutePosts: body.mutePosts, muteStories: body.muteStories, muteStatuses: body.muteStatuses }));
      }

      if (req.method === 'POST' && p === '/api/v1/social/close-friends') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, config.maxJsonBytes);
        return sendJson(res, 200, socialSvc.setCloseFriends({ userId: auth.user.id, friendIds: body.friendIds }));
      }

      if (req.method === 'GET' && p === '/api/v1/social/feed') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        return sendJson(res, 200, { posts: socialSvc.getFeed({ viewerId: auth.user.id }) });
      }

      if (req.method === 'POST' && p === '/api/v1/social/posts') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, config.maxJsonBytes);
        return sendJson(res, 201, { ok: true, post: socialSvc.createPost({ userId: auth.user.id, content: body.content, mediaFiles: body.mediaFiles, postType: body.postType, visibility: body.visibility || 'followers', allowedUserIds: body.allowedUserIds }) });
      }

      if (req.method === 'GET' && p.startsWith('/api/v1/social/posts/') && !p.endsWith('/interact') && !p.endsWith('/likers')) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const postId = decodeURIComponent(p.slice('/api/v1/social/posts/'.length));
        return sendJson(res, 200, { post: socialSvc.getPostById({ viewerId: auth.user.id, postId }) });
      }

      if (req.method === 'PATCH' && p.startsWith('/api/v1/social/posts/')) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const postId = decodeURIComponent(p.slice('/api/v1/social/posts/'.length));
        const body = await readJsonBody(req, config.maxJsonBytes);
        return sendJson(res, 200, { ok: true, post: socialSvc.editPost({ userId: auth.user.id, postId, content: body.content, visibility: body.visibility }) });
      }

      if (req.method === 'DELETE' && p.startsWith('/api/v1/social/posts/') && !p.includes('/comments/')) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const postId = decodeURIComponent(p.slice('/api/v1/social/posts/'.length));
        return sendJson(res, 200, socialSvc.deletePost({ userId: auth.user.id, postId }));
      }

      if (req.method === 'POST' && p.startsWith('/api/v1/social/posts/') && p.endsWith('/interact')) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const postId = decodeURIComponent(p.slice('/api/v1/social/posts/'.length, -'/interact'.length));
        const body = await readJsonBody(req, config.maxJsonBytes);
        return sendJson(res, 201, socialSvc.interactPost({ viewerId: auth.user.id, postId, type: body.type, text: body.text }));
      }

      if (req.method === 'GET' && p === '/api/v1/social/stories') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        return sendJson(res, 200, { stories: socialSvc.getStoriesFeed({ viewerId: auth.user.id }) });
      }

      if (req.method === 'POST' && p === '/api/v1/social/stories') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, config.maxJsonBytes);
        return sendJson(res, 201, { ok: true, story: socialSvc.createStory({ userId: auth.user.id, mediaUrl: body.mediaUrl, content: body.content, visibility: body.visibility || 'followers', allowedUserIds: body.allowedUserIds }) });
      }

      if (req.method === 'GET' && p.startsWith('/api/v1/social/stories/') && p.endsWith('/view')) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const storyId = decodeURIComponent(p.slice('/api/v1/social/stories/'.length, -'/view'.length));
        return sendJson(res, 200, socialSvc.viewStory({ viewerId: auth.user.id, storyId }));
      }

      if (req.method === 'GET' && p === '/api/v1/social/statuses') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        return sendJson(res, 200, { statuses: socialSvc.getVisibleStatuses({ viewerId: auth.user.id }) });
      }

      if (req.method === 'POST' && p === '/api/v1/social/statuses') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, config.maxJsonBytes);
        return sendJson(res, 201, { ok: true, status: socialSvc.setStatus({ userId: auth.user.id, text: body.text, emoji: body.emoji, mediaUrl: body.mediaUrl, visibility: body.visibility || 'followers', allowedUserIds: body.allowedUserIds }) });
      }

      if (req.method === 'GET' && p === '/api/v1/social/notifications') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        return sendJson(res, 200, { notifications: socialSvc.getNotifications(auth.user.id) });
      }

      if (req.method === 'GET' && p === '/api/v1/admin/social/stats') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        if (!assertRole(auth.user, 'admin')) return sendJson(res, 403, { error: 'forbidden' });
        return sendJson(res, 200, socialSvc.getAdminStats());
      }

      /* ─── SOCIAL ECOSYSTEM: HASHTAGS, LIKES, REPLIES, MEET REQUESTS & STATUS VIEWS ─── */
      if (req.method === 'PUT' && p === '/api/v1/social/hashtags/me') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req);
        return sendJson(res, 200, socialSvc.setUserHashtags({ userId: auth.user.id, hashtags: body.hashtags }));
      }

      if (req.method === 'GET' && p === '/api/v1/social/hashtags/search') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const q = url.searchParams.get('q') || '';
        return sendJson(res, 200, { hashtags: socialSvc.searchHashtags({ query: q }) });
      }

      const mTag = p.match(/^\/api\/v1\/social\/hashtags\/([^/]+)$/);
      if (req.method === 'GET' && mTag) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const tag = decodeURIComponent(mTag[1]);
        return sendJson(res, 200, socialSvc.exploreHashtag({ viewerId: auth.user.id, tag, usersById }));
      }

      const mLike = p.match(/^\/api\/v1\/social\/posts\/([^/]+)\/like$/);
      if (req.method === 'POST' && mLike) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        return sendJson(res, 200, socialSvc.toggleLike({ viewerId: auth.user.id, postId: decodeURIComponent(mLike[1]) }));
      }

      const mLikers = p.match(/^\/api\/v1\/social\/posts\/([^/]+)\/likers$/);
      if (req.method === 'GET' && mLikers) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        return sendJson(res, 200, { likers: socialSvc.getPostLikers({ viewerId: auth.user.id, postId: decodeURIComponent(mLikers[1]) }) });
      }

      const mComment = p.match(/^\/api\/v1\/social\/posts\/([^/]+)\/comments$/);
      if (req.method === 'POST' && mComment) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req);
        return sendJson(res, 201, socialSvc.addComment({
          viewerId: auth.user.id,
          postId: decodeURIComponent(mComment[1]),
          text: body.text,
          parentCommentId: body.parentCommentId || null,
        }));
      }

      const mCommentDel = p.match(/^\/api\/v1\/social\/posts\/([^/]+)\/comments\/([^/]+)$/);
      if (req.method === 'DELETE' && mCommentDel) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        return sendJson(res, 200, socialSvc.deleteComment({
          viewerId: auth.user.id,
          postId: decodeURIComponent(mCommentDel[1]),
          commentId: decodeURIComponent(mCommentDel[2]),
        }));
      }

      if (req.method === 'POST' && p === '/api/v1/social/meet-requests') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req);
        const r = socialSvc.sendMeetRequest({
          fromUserId: auth.user.id,
          toUserId: String(body.toUserId || ''),
          postId: body.postId || null,
          message: body.message || '',
        });
        return sendJson(res, 201, { ok: true, request: r });
      }

      if (req.method === 'GET' && p === '/api/v1/social/meet-requests') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const box = url.searchParams.get('box') || 'all';
        return sendJson(res, 200, { requests: socialSvc.listMeetRequests(auth.user.id, box) });
      }

      const mMeetResp = p.match(/^\/api\/v1\/social\/meet-requests\/([^/]+)\/respond$/);
      if (req.method === 'POST' && mMeetResp) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req);
        return sendJson(res, 200, socialSvc.respondMeetRequest({
          userId: auth.user.id,
          requestId: decodeURIComponent(mMeetResp[1]),
          action: body.action,
        }));
      }

      const mStatusDel = p.match(/^\/api\/v1\/social\/statuses\/([^/]+)$/);
      if (req.method === 'DELETE' && mStatusDel) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        return sendJson(res, 200, socialSvc.deleteStatus({ userId: auth.user.id, statusId: decodeURIComponent(mStatusDel[1]) }));
      }

      const mStatusView = p.match(/^\/api\/v1\/social\/statuses\/([^/]+)\/view$/);
      if (req.method === 'POST' && mStatusView) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        return sendJson(res, 200, socialSvc.viewStatus({ viewerId: auth.user.id, statusId: decodeURIComponent(mStatusView[1]) }));
      }

      if (req.method === 'GET' && p === '/api/v1/social/stories/grouped') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        return sendJson(res, 200, { groups: socialSvc.getGroupedStoriesFeed({ viewerId: auth.user.id }) });
      }

      const mStoryReact = p.match(/^\/api\/v1\/social\/stories\/([^/]+)\/react$/);
      if (req.method === 'POST' && mStoryReact) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req);
        return sendJson(res, 200, socialSvc.reactToStory({ viewerId: auth.user.id, storyId: decodeURIComponent(mStoryReact[1]), emoji: body.emoji }));
      }

      const mStoryReply = p.match(/^\/api\/v1\/social\/stories\/([^/]+)\/reply$/);
      if (req.method === 'POST' && mStoryReply) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req);
        return sendJson(res, 201, socialSvc.replyToStory({ viewerId: auth.user.id, storyId: decodeURIComponent(mStoryReply[1]), text: body.text }));
      }

      const mStoryDel = p.match(/^\/api\/v1\/social\/stories\/([^/]+)$/);
      if (req.method === 'DELETE' && mStoryDel) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        return sendJson(res, 200, socialSvc.deleteStory({ userId: auth.user.id, storyId: decodeURIComponent(mStoryDel[1]) }));
      }

      /* ─── DISCOVER, SOCIAL COMPATIBILITY, CHAT INVITE & MEET FRIEND ─── */
      if (req.method === 'GET' && p === '/api/v1/discover/games') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        return sendJson(res, 200, discoverSvc.getCatalog());
      }

      if (req.method === 'PUT' && p === '/api/v1/discover/preferences') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req);
        const prefs = discoverSvc.setPreferences(auth.user.id, {
          games: body.games,
          interests: body.interests,
          roomIds: body.roomIds,
        });
        return sendJson(res, 200, { ok: true, preferences: prefs });
      }

      if (req.method === 'GET' && p === '/api/v1/discover/users') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const query = url.searchParams.get('q') || '';
        const category = url.searchParams.get('category') || 'recommended';
        const page = Number(url.searchParams.get('page') || 1);
        const limit = Number(url.searchParams.get('limit') || 20);
        return sendJson(res, 200, discoverSvc.discoverUsers(auth.user.id, { query, category, page, limit }));
      }

      const mCompat = p.match(/^\/api\/v1\/discover\/compatibility\/([^/]+)$/);
      if (req.method === 'GET' && mCompat) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const targetId = decodeURIComponent(mCompat[1]);
        if (!usersById.has(targetId)) return sendJson(res, 404, { error: 'user_not_found' });
        if (discoverSvc._isBlockedEitherWay(auth.user.id, targetId)) return sendJson(res, 403, { error: 'blocked_user' });
        return sendJson(res, 200, discoverSvc.computeCompatibility(auth.user.id, targetId));
      }

      const mMeet = p.match(/^\/api\/v1\/discover\/meet\/([^/]+)$/);
      if (req.method === 'GET' && mMeet) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const friendId = decodeURIComponent(mMeet[1]);
        return sendJson(res, 200, discoverSvc.getMeetFriendSuggestions(auth.user.id, friendId));
      }

      if (req.method === 'POST' && p === '/api/v1/discover/invites') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req);
        const invite = discoverSvc.createInvite(auth.user.id, {
          toUserId: String(body.toUserId || ''),
          gameId: String(body.gameId || ''),
          roomId: String(body.roomId || ''),
          type: body.type === 'meet_friend' ? 'meet_friend' : 'discover_invite',
        });
        return sendJson(res, 201, { ok: true, invite });
      }

      if (req.method === 'GET' && p === '/api/v1/discover/invites') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const box = url.searchParams.get('box') || 'all';
        return sendJson(res, 200, { invites: discoverSvc.listInvites(auth.user.id, box) });
      }

      const mInvResp = p.match(/^\/api\/v1\/discover\/invites\/([^/]+)\/respond$/);
      if (req.method === 'POST' && mInvResp) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req);
        const out = discoverSvc.respondInvite(auth.user.id, decodeURIComponent(mInvResp[1]), body.action);
        return sendJson(res, 200, { ok: true, ...out });
      }

      /* ─── GAME ACCOUNT LISTING MARKETPLACE (NO PRICE FIELD, LOBY GOLD FEE ONLY) ─── */
      if (req.method === 'GET' && p === '/api/v1/marketplace/catalog') {
        return sendJson(res, 200, marketplaceSvc.getCatalog());
      }

      if (req.method === 'GET' && p === '/api/v1/marketplace/listings') {
        const auth = authenticate(req);
        const viewerId = auth.ok ? auth.user.id : null;
        return sendJson(res, 200, marketplaceSvc.listListings(viewerId, {
          q: url.searchParams.get('q') || '',
          gameId: url.searchParams.get('gameId') || '',
          hashtag: url.searchParams.get('hashtag') || '',
          sort: url.searchParams.get('sort') || 'newest',
          page: Number(url.searchParams.get('page') || 1),
          limit: Number(url.searchParams.get('limit') || 20),
        }));
      }

      if (req.method === 'GET' && p === '/api/v1/marketplace/my-listings') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        return sendJson(res, 200, marketplaceSvc.getMyListings(auth.user.id));
      }

      if (req.method === 'POST' && p === '/api/v1/marketplace/listings') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, 8 * 1024 * 1024);
        const out = marketplaceSvc.createListing(auth.user.id, body);
        return sendJson(res, out.idempotentReplay ? 200 : 201, { ok: true, ...out, balance: ledger.getBalance(`user:${auth.user.id}`) });
      }

      const mMktRepub = p.match(/^\/api\/v1\/marketplace\/listings\/([^/]+)\/republish$/);
      if (req.method === 'POST' && mMktRepub) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req);
        const out = marketplaceSvc.republishListing(auth.user.id, decodeURIComponent(mMktRepub[1]), body);
        return sendJson(res, 200, { ok: true, ...out, balance: ledger.getBalance(`user:${auth.user.id}`) });
      }

      const mMktUnpub = p.match(/^\/api\/v1\/marketplace\/listings\/([^/]+)\/unpublish$/);
      if (req.method === 'POST' && mMktUnpub) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        return sendJson(res, 200, { ok: true, listing: marketplaceSvc.unpublishListing(auth.user.id, decodeURIComponent(mMktUnpub[1])) });
      }

      const mMktReport = p.match(/^\/api\/v1\/marketplace\/listings\/([^/]+)\/report$/);
      if (req.method === 'POST' && mMktReport) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req);
        return sendJson(res, 201, { ok: true, report: marketplaceSvc.reportListing(auth.user.id, decodeURIComponent(mMktReport[1]), body) });
      }

      const mMktItem = p.match(/^\/api\/v1\/marketplace\/listings\/([^/]+)$/);
      if (mMktItem) {
        const lid = decodeURIComponent(mMktItem[1]);
        if (req.method === 'GET') {
          const auth = authenticate(req);
          return sendJson(res, 200, { listing: marketplaceSvc.getListingDetail(auth.ok ? auth.user.id : null, lid) });
        }
        if (req.method === 'PUT' || req.method === 'PATCH') {
          const auth = authenticate(req);
          if (!auth.ok) return sendJson(res, 401, { error: auth.error });
          const body = await readJsonBody(req, 8 * 1024 * 1024);
          return sendJson(res, 200, { ok: true, listing: marketplaceSvc.updateListing(auth.user.id, lid, body) });
        }
        if (req.method === 'DELETE') {
          const auth = authenticate(req);
          if (!auth.ok) return sendJson(res, 401, { error: auth.error });
          return sendJson(res, 200, marketplaceSvc.deleteListing(auth.user.id, lid));
        }
      }

      if (req.method === 'GET' && p === '/api/v1/marketplace/drafts') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        return sendJson(res, 200, { drafts: marketplaceSvc.listDrafts(auth.user.id) });
      }

      if (req.method === 'POST' && p === '/api/v1/marketplace/drafts') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, 8 * 1024 * 1024);
        return sendJson(res, 200, { ok: true, draft: marketplaceSvc.upsertDraft(auth.user.id, body) });
      }

      const mMktDraftPub = p.match(/^\/api\/v1\/marketplace\/drafts\/([^/]+)\/publish$/);
      if (req.method === 'POST' && mMktDraftPub) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req);
        const out = marketplaceSvc.publishDraft(auth.user.id, decodeURIComponent(mMktDraftPub[1]), body);
        return sendJson(res, out.alreadyPublished ? 200 : 201, { ok: true, ...out, balance: ledger.getBalance(`user:${auth.user.id}`) });
      }

      const mMktDraft = p.match(/^\/api\/v1\/marketplace\/drafts\/([^/]+)$/);
      if (mMktDraft) {
        const did = decodeURIComponent(mMktDraft[1]);
        if (req.method === 'GET') {
          const auth = authenticate(req);
          if (!auth.ok) return sendJson(res, 401, { error: auth.error });
          return sendJson(res, 200, { draft: marketplaceSvc.getDraft(auth.user.id, did) });
        }
        if (req.method === 'PUT' || req.method === 'PATCH') {
          const auth = authenticate(req);
          if (!auth.ok) return sendJson(res, 401, { error: auth.error });
          const body = await readJsonBody(req, 8 * 1024 * 1024);
          return sendJson(res, 200, { ok: true, draft: marketplaceSvc.upsertDraft(auth.user.id, { ...body, id: did }) });
        }
        if (req.method === 'DELETE') {
          const auth = authenticate(req);
          if (!auth.ok) return sendJson(res, 401, { error: auth.error });
          return sendJson(res, 200, marketplaceSvc.deleteDraft(auth.user.id, did));
        }
      }

      /* ── Feed Posts & Permanent Photo Credits (50 TL = 5 credits, 30-day photo TTL) ── */
      if (req.method === 'GET' && p === '/api/v1/feed/photo-credits') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        return sendJson(res, 200, {
          pack: photoCreditsSvc.PHOTO_CREDIT_PACK,
          maxPhotosPerPost: photoCreditsSvc.MAX_PHOTOS_PER_POST,
          photoTtlMs: photoCreditsSvc.PHOTO_TTL_MS,
          wallet: photoCreditsSvc.getWallet(auth.user.id),
          ledger: photoCreditsSvc.getLedger(auth.user.id),
        });
      }

      if (req.method === 'POST' && p === '/api/v1/feed/photo-credits/purchase') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req);
        const out = photoCreditsSvc.purchasePhotoPack({
          userId: auth.user.id,
          paymentStatus: body.paymentStatus,
          paymentRef: body.paymentRef,
          idempotencyKey: body.idempotencyKey || req.headers['idempotency-key'],
          amountMinor: body.amountMinor,
          currency: body.currency || 'TRY',
        });
        return sendJson(res, out.ok ? (out.duplicate ? 200 : 201) : (out.status || 400), out);
      }

      if (req.method === 'GET' && p === '/api/v1/feed/posts') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        return sendJson(res, 200, {
          posts: photoCreditsSvc.getFeed({ viewerId: auth.user.id }),
          wallet: photoCreditsSvc.getWallet(auth.user.id),
        });
      }

      if (req.method === 'POST' && p === '/api/v1/feed/posts') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        const body = await readJsonBody(req, 8 * 1024 * 1024);
        const out = photoCreditsSvc.publishPost({
          userId: auth.user.id,
          text: body.text,
          hashtags: body.hashtags,
          visibility: body.visibility,
          photos: body.photos,
          idempotencyKey: body.idempotencyKey || req.headers['idempotency-key'],
        });
        return sendJson(res, out.ok ? (out.duplicate ? 200 : 201) : (out.status || 400), out);
      }

      if (req.method === 'POST' && p === '/api/v1/feed/photos/sweep') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        assertRole(auth.user, ['admin', 'moderator']);
        return sendJson(res, 200, { ok: true, ...photoCreditsSvc.sweepExpiredPhotos(Date.now()) });
      }

      if (req.method === 'GET' && p === '/api/v1/admin/marketplace/stats') {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        assertRole(auth.user, ['admin', 'moderator']);
        return sendJson(res, 200, {
          stats: marketplaceSvc.getAdminStats(),
          reports: marketplaceSvc.reports,
          packages: [...marketplaceSvc.packages.values()],
          games: [...marketplaceSvc.games.values()],
        });
      }

      const mMktMod = p.match(/^\/api\/v1\/admin\/marketplace\/listings\/([^/]+)\/moderate$/);
      if (req.method === 'POST' && mMktMod) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        assertRole(auth.user, ['admin', 'moderator']);
        const body = await readJsonBody(req);
        return sendJson(res, 200, marketplaceSvc.adminModerateListing(auth.user.id, decodeURIComponent(mMktMod[1]), body));
      }

      const mMktPkg = p.match(/^\/api\/v1\/admin\/marketplace\/packages\/([^/]+)$/);
      if (req.method === 'PUT' && mMktPkg) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        assertRole(auth.user, ['admin']);
        const body = await readJsonBody(req);
        return sendJson(res, 200, { ok: true, package: marketplaceSvc.adminUpdatePackage(decodeURIComponent(mMktPkg[1]), body) });
      }

      const mMktGame = p.match(/^\/api\/v1\/admin\/marketplace\/games\/([^/]+)$/);
      if (req.method === 'PUT' && mMktGame) {
        const auth = authenticate(req);
        if (!auth.ok) return sendJson(res, 401, { error: auth.error });
        assertRole(auth.user, ['admin']);
        const body = await readJsonBody(req);
        return sendJson(res, 200, { ok: true, game: marketplaceSvc.adminSetGamePolicy(decodeURIComponent(mMktGame[1]), body) });
      }

      return sendJson(res, 404, { error: 'not_found' });
    } catch (err) {
      const status = err.status || 500;
      if (status >= 500) {
        audit.log({ eventType: 'SERVER_ERROR', severity: 'HIGH', ip, meta: { path: p } });
      }
      return sendJson(res, status, { error: err.code || (status >= 500 ? 'internal_error' : err.message), message: status >= 500 ? 'internal_error' : err.message });
    }
  });

  return { server, config, audit, ledger, globalSvc, giftWorld, league, roomSvc, moderation, avatarSvc, socialSvc, discoverSvc, marketplaceSvc, usersById, seedVoiceRoom, verificationTokens, resetTokens, passkeys, securityNotifications };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { server, config, roomSvc, marketplaceSvc } = createVexonaSecurityServer();
  // Scheduled server-side 24h empty/unused room cleanup & marketplace listing expiry sweep (runs even when apps are closed)
  const cleanupTimer = setInterval(() => {
    const out = roomSvc.runCleanup();
    if (out.closedCount > 0) console.log(`[RoomCleanup] Auto-closed ${out.closedCount} expired room(s).`);
    const mktOut = marketplaceSvc.runExpirySweep();
    if (mktOut.expiredCount > 0 || mktOut.warnedCount > 0) {
      console.log(`[MarketplaceSweep] Expired=${mktOut.expiredCount}, Warned6h=${mktOut.warnedCount}`);
    }
  }, 60 * 60 * 1000);
  cleanupTimer.unref();

  server.listen(config.port, '127.0.0.1', () => {
    console.log(`VEXONA Security API listening on http://127.0.0.1:${config.port} (pwAlg=${passwordAlgorithm()})`);
  });
}
