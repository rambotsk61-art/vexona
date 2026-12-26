import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createVexonaSecurityServer } from '../src/server.js';
import { ROOM_BACKGROUNDS, ROOM_CREATION_FEE_GOLD } from '../src/rooms/backgrounds.js';

async function startTestServer() {
  const ctx = createVexonaSecurityServer();
  await new Promise(resolve => ctx.server.listen(0, '127.0.0.1', resolve));
  const { port } = ctx.server.address();
  return { ...ctx, base: `http://127.0.0.1:${port}` };
}

async function reqJson(base, method, p, { token, body, headers: extra } = {}) {
  const headers = { 'Content-Type': 'application/json', ...(extra || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${base}${p}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

async function registerAndLogin(base, email, displayName = 'User', password = 'Strong#Password!2026') {
  const reg = await reqJson(base, 'POST', '/api/v1/auth/register', { body: { email, password, displayName } });
  assert.equal(reg.status, 201);
  const login = await reqJson(base, 'POST', '/api/v1/auth/login', { body: { email, password } });
  assert.equal(login.status, 200);
  return { userId: reg.json.userId, token: login.json.accessToken };
}

test('30 unique real background JPEG files exist on disk', () => {
  assert.equal(ROOM_BACKGROUNDS.length, 30);
  const seenImages = new Set();
  for (const bg of ROOM_BACKGROUNDS) {
    assert.ok(!seenImages.has(bg.image), `Duplicate image path ${bg.image}`);
    seenImages.add(bg.image);
    const full = path.resolve(process.cwd(), '..', bg.image);
    assert.ok(fs.existsSync(full), `Missing image file: ${full}`);
    assert.ok(fs.statSync(full).size > 2000, `Image unexpectedly tiny: ${full}`);
  }
});

test('Owner authority: kick, independent voice/text/mini-chat mutes, unmute, seat lock/resize, cross-room block', async () => {
  const t = await startTestServer();
  try {
    const owner = await registerAndLogin(t.base, 'owner1@example.com', 'Owner1');
    const otherOwner = await registerAndLogin(t.base, 'owner2@example.com', 'Owner2');
    const guest = await registerAndLogin(t.base, 'guest1@example.com', 'Guest1');

    t.roomSvc.creditGold(owner.userId, 100, 'seed');
    t.roomSvc.creditGold(otherOwner.userId, 100, 'seed');

    const cr = await reqJson(t.base, 'POST', '/api/v1/rooms', {
      token: owner.token,
      body: { categoryId: 'battle_royale', roomName: 'Owner Room', maxUsers: 6 },
    });
    assert.equal(cr.status, 201);
    const roomId = cr.json.room.room_id;

    // Seed voice room for RTC signaling token check
    t.seedVoiceRoom(roomId, [owner.userId, guest.userId], false);

    // Guest joins
    const jn = await reqJson(t.base, 'POST', `/api/v1/rooms/${roomId}/join`, {
      token: guest.token,
      body: { categoryId: 'battle_royale' },
    });
    assert.equal(jn.status, 200);
    assert.equal(jn.json.room.participant_count, 2);

    // Other owner CANNOT moderate this room (15)
    const hijack = await reqJson(t.base, 'POST', `/api/v1/rooms/${roomId}/moderate`, {
      token: otherOwner.token,
      body: { targetUserId: guest.userId, action: 'kick' },
    });
    assert.equal(hijack.status, 403);

    // Owner CANNOT kick self
    const selfKick = await reqJson(t.base, 'POST', `/api/v1/rooms/${roomId}/moderate`, {
      token: owner.token,
      body: { targetUserId: owner.userId, action: 'kick' },
    });
    assert.equal(selfKick.status, 400);

    // 2. Voice mute enforced in WebRTC signaling token
    await reqJson(t.base, 'POST', `/api/v1/rooms/${roomId}/moderate`, {
      token: owner.token,
      body: { targetUserId: guest.userId, action: 'voice_mute' },
    });
    const rtcMuted = await reqJson(t.base, 'POST', `/api/v1/voice/rooms/${roomId}/token`, { token: guest.token });
    assert.equal(rtcMuted.status, 200);
    assert.equal(rtcMuted.json.voiceMuted, true);

    // 3 & 4. Text mute & mini chat block are INDEPENDENT
    const textOkWhileVoiceMuted = await reqJson(t.base, 'POST', `/api/v1/rooms/${roomId}/messages`, {
      token: guest.token,
      body: { channel: 'chat', text: 'Sesim kapalı ama yazabiliyorum!' },
    });
    assert.equal(textOkWhileVoiceMuted.status, 201);

    await reqJson(t.base, 'POST', `/api/v1/rooms/${roomId}/moderate`, {
      token: owner.token,
      body: { targetUserId: guest.userId, action: 'mini_chat_block' },
    });
    const miniBlocked = await reqJson(t.base, 'POST', `/api/v1/rooms/${roomId}/messages`, {
      token: guest.token,
      body: { channel: 'mini_chat', text: 'Engellenmeli' },
    });
    assert.equal(miniBlocked.status, 403);
    assert.equal(miniBlocked.json.error, 'mini_chat_blocked');
    const chatStillOk = await reqJson(t.base, 'POST', `/api/v1/rooms/${roomId}/messages`, {
      token: guest.token,
      body: { channel: 'chat', text: 'Genel sohbet hâlâ açık' },
    });
    assert.equal(chatStillOk.status, 201);

    await reqJson(t.base, 'POST', `/api/v1/rooms/${roomId}/moderate`, {
      token: owner.token,
      body: { targetUserId: guest.userId, action: 'text_mute' },
    });
    const textBlocked = await reqJson(t.base, 'POST', `/api/v1/rooms/${roomId}/messages`, {
      token: guest.token,
      body: { channel: 'chat', text: 'Engellenmeli' },
    });
    assert.equal(textBlocked.status, 403);
    assert.equal(textBlocked.json.error, 'text_muted');

    // 5. Unmute restores permissions
    await reqJson(t.base, 'POST', `/api/v1/rooms/${roomId}/moderate`, {
      token: owner.token,
      body: { targetUserId: guest.userId, action: 'voice_unmute' },
    });
    await reqJson(t.base, 'POST', `/api/v1/rooms/${roomId}/moderate`, {
      token: owner.token,
      body: { targetUserId: guest.userId, action: 'text_unmute' },
    });
    await reqJson(t.base, 'POST', `/api/v1/rooms/${roomId}/moderate`, {
      token: owner.token,
      body: { targetUserId: guest.userId, action: 'mini_chat_unblock' },
    });
    assert.equal((await reqJson(t.base, 'POST', `/api/v1/voice/rooms/${roomId}/token`, { token: guest.token })).json.voiceMuted, false);
    assert.equal((await reqJson(t.base, 'POST', `/api/v1/rooms/${roomId}/messages`, { token: guest.token, body: { channel: 'chat', text: 'Açıldı' } })).status, 201);
    assert.equal((await reqJson(t.base, 'POST', `/api/v1/rooms/${roomId}/messages`, { token: guest.token, body: { channel: 'mini_chat', text: 'Açıldı' } })).status, 201);

    // 6. Toggle seat lock
    const lk = await reqJson(t.base, 'POST', `/api/v1/rooms/${roomId}/seats/toggle-lock`, {
      token: owner.token,
      body: { seatIndex: 3 },
    });
    assert.equal(lk.status, 200);
    assert.equal(lk.json.locked, true);

    // 7 & 8. Seat resize (increase works, decrease below occupied blocked)
    const inc = await reqJson(t.base, 'POST', `/api/v1/rooms/${roomId}/seats/resize`, {
      token: owner.token,
      body: { newMaxUsers: 10 },
    });
    assert.equal(inc.status, 200);
    assert.equal(inc.json.room.max_users, 10);

    // Add 3rd user so occupied = 3, then try shrinking to 2 -> MUST fail
    const g2 = await registerAndLogin(t.base, 'g2@example.com', 'G2');
    await reqJson(t.base, 'POST', `/api/v1/rooms/${roomId}/join`, { token: g2.token, body: { categoryId: 'battle_royale' } });
    const badShrink = await reqJson(t.base, 'POST', `/api/v1/rooms/${roomId}/seats/resize`, {
      token: owner.token,
      body: { newMaxUsers: 2 },
    });
    assert.equal(badShrink.status, 409);

    // 1. Kick guest -> participant_count updates immediately
    const kick = await reqJson(t.base, 'POST', `/api/v1/rooms/${roomId}/moderate`, {
      token: owner.token,
      body: { targetUserId: guest.userId, action: 'kick' },
    });
    assert.equal(kick.status, 200);
    assert.equal(kick.json.room.participant_count, 2);
  } finally {
    await new Promise(resolve => t.server.close(resolve));
  }
});

test('Gold economy: 10 Gold room fee, insufficient block, idempotency, no refund, background store & inventory', async () => {
  const t = await startTestServer();
  try {
    const poor = await registerAndLogin(t.base, 'poor@example.com', 'Poor');
    const rich = await registerAndLogin(t.base, 'rich@example.com', 'Rich');

    // 13. Insufficient gold cannot create room
    const failPoor = await reqJson(t.base, 'POST', '/api/v1/rooms', {
      token: poor.token,
      body: { categoryId: 'okey', roomName: 'No Gold' },
    });
    assert.equal(failPoor.status, 402);
    assert.equal(failPoor.json.error, 'insufficient_gold');

    // 12. Exact 10 Gold deducted + idempotency key prevents double charge
    t.roomSvc.creditGold(rich.userId, 100, 'seed');
    const idem = 'create-room-idem-1';
    const c1 = await reqJson(t.base, 'POST', '/api/v1/rooms', {
      token: rich.token,
      headers: { 'idempotency-key': idem },
      body: { categoryId: 'okey', roomName: 'Gold Room' },
    });
    assert.equal(c1.status, 201);
    assert.equal(c1.json.goldBalance, 100 - ROOM_CREATION_FEE_GOLD);

    const c1Retry = await reqJson(t.base, 'POST', '/api/v1/rooms', {
      token: rich.token,
      headers: { 'idempotency-key': idem },
      body: { categoryId: 'okey', roomName: 'Gold Room' },
    });
    assert.equal(c1Retry.status, 201);
    assert.equal(c1Retry.json.goldBalance, 90);

    // 14. Failed creation (invalid category) does NOT deduct gold
    const badCat = await reqJson(t.base, 'POST', '/api/v1/rooms', {
      token: rich.token,
      body: { categoryId: 'invalid_cat', roomName: 'Bad' },
    });
    assert.equal(badCat.status, 400);
    assert.equal(t.roomSvc.getGoldBalance(rich.userId), 90);

    // Delete room does NOT refund 10 Gold
    await reqJson(t.base, 'DELETE', `/api/v1/rooms/${c1.json.room.room_id}`, { token: rich.token });
    assert.equal(t.roomSvc.getGoldBalance(rich.userId), 90);

    // 9, 10 & 11. Background store & inventory
    const catalog = await reqJson(t.base, 'GET', '/api/v1/rooms/backgrounds', { token: rich.token });
    assert.equal(catalog.status, 200);
    assert.equal(catalog.json.backgrounds.length, 30);

    const buy = await reqJson(t.base, 'POST', '/api/v1/rooms/backgrounds/buy', {
      token: rich.token,
      body: { backgroundId: 'bg_sunset' },
    });
    assert.equal(buy.status, 201);
    assert.equal(buy.json.goldBalance, 40); // 90 - 50

    // Duplicate purchase blocked
    const dupBuy = await reqJson(t.base, 'POST', '/api/v1/rooms/backgrounds/buy', {
      token: rich.token,
      body: { backgroundId: 'bg_sunset' },
    });
    assert.equal(dupBuy.status, 409);

    // Cannot buy expensive background with insufficient gold
    const tooExp = await reqJson(t.base, 'POST', '/api/v1/rooms/backgrounds/buy', {
      token: rich.token,
      body: { backgroundId: 'bg_diamond' },
    });
    assert.equal(tooExp.status, 402);

    // Apply owned background to new room
    const r2 = await reqJson(t.base, 'POST', '/api/v1/rooms', {
      token: rich.token,
      body: { categoryId: 'chess', roomName: 'Sunset Chess' },
    });
    assert.equal(r2.status, 201);
    const apply = await reqJson(t.base, 'POST', `/api/v1/rooms/${r2.json.room.room_id}/background`, {
      token: rich.token,
      body: { backgroundId: 'bg_sunset' },
    });
    assert.equal(apply.status, 200);
    assert.equal(apply.json.room.cover, 'assets/room_bgs/bg_sunset.jpg');

    // Cannot apply unowned background
    const applyUnowned = await reqJson(t.base, 'POST', `/api/v1/rooms/${r2.json.room.room_id}/background`, {
      token: rich.token,
      body: { backgroundId: 'bg_diamond' },
    });
    assert.equal(applyUnowned.status, 403);

    // Gold ledger transactions recorded
    const wallet = await reqJson(t.base, 'GET', '/api/v1/wallet/gold', { token: rich.token });
    assert.equal(wallet.status, 200);
    assert.equal(wallet.json.goldBalance, 30);
    assert.ok(wallet.json.transactions.length >= 4);
  } finally {
    await new Promise(resolve => t.server.close(resolve));
  }
});
