import test from 'node:test';
import assert from 'node:assert/strict';
import { createVexonaSecurityServer } from '../src/server.js';
import { RoomService } from '../src/rooms/service.js';
import { EMPTY_ROOM_TTL_MS, MAX_ROOMS_PER_USER } from '../src/rooms/catalog.js';

async function startTestServer() {
  const ctx = createVexonaSecurityServer();
  await new Promise(resolve => ctx.server.listen(0, '127.0.0.1', resolve));
  const { port } = ctx.server.address();
  return { ...ctx, base: `http://127.0.0.1:${port}` };
}

async function reqJson(base, method, path, { token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${base}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

async function registerAndLogin(base, email, password = 'Strong#Password!2026', displayName = 'Tester') {
  const reg = await reqJson(base, 'POST', '/api/v1/auth/register', { body: { email, password, displayName } });
  assert.equal(reg.status, 201, `register failed: ${JSON.stringify(reg.json)}`);
  const login = await reqJson(base, 'POST', '/api/v1/auth/login', { body: { email, password } });
  assert.equal(login.status, 200, `login failed: ${JSON.stringify(login.json)}`);
  return { userId: reg.json.userId, token: login.json.accessToken };
}

test('1 & 2. Strict category isolation (Battle Royale, MOBA, Okey, etc.)', () => {
  const svc = new RoomService();
  const br = svc.createRoom({ ownerUserId: 'u1', categoryId: 'battle_royale', roomName: 'BR Squad' });
  const mo = svc.createRoom({ ownerUserId: 'u1', categoryId: 'moba_arena', roomName: 'MOBA Ranked' });
  const ok = svc.createRoom({ ownerUserId: 'u1', categoryId: 'okey', roomName: 'Okey Masa' });

  const brList = svc.listRooms({ categoryId: 'battle_royale' }).rooms;
  const moList = svc.listRooms({ categoryId: 'moba_arena' }).rooms;
  const okList = svc.listRooms({ categoryId: 'okey' }).rooms;

  assert.equal(brList.length, 1);
  assert.equal(brList[0].room_id, br.room_id);
  assert.ok(!moList.some(r => r.room_id === br.room_id), 'BR room must not appear in MOBA');
  assert.ok(!okList.some(r => r.room_id === mo.room_id), 'MOBA room must not appear in Okey');
  assert.ok(br.public_room_code.startsWith('BR-'));
  assert.ok(mo.public_room_code.startsWith('MO-'));
  assert.ok(ok.public_room_code.startsWith('OK-'));
});

test('3, 4 & 5. Unique room IDs, join-by-code, and cross-category access block', () => {
  const svc = new RoomService();
  const codes = new Set();
  const ids = new Set();
  for (let i = 0; i < 400; i++) {
    const r = svc.createRoom({ ownerUserId: `owner_${i}`, categoryId: 'battle_royale', roomName: `BR ${i}` });
    assert.ok(!codes.has(r.public_room_code), 'Duplicate public_room_code detected');
    assert.ok(!ids.has(r.room_id), 'Duplicate room_id detected');
    codes.add(r.public_room_code);
    ids.add(r.room_id);
  }

  const target = svc.createRoom({ ownerUserId: 'owner_x', categoryId: 'okey', roomName: 'Özel Okey' });
  // Wrong category MUST be rejected even with exact code
  assert.throws(
    () => svc.joinRoom({ userId: 'guest_1', categoryId: 'battle_royale', publicRoomCode: target.public_room_code }),
    err => err.status === 403 && err.code === 'category_mismatch'
  );
  // Correct category MUST succeed
  const joined = svc.joinRoom({ userId: 'guest_1', categoryId: 'okey', publicRoomCode: target.public_room_code.toLowerCase() });
  assert.equal(joined.ok, true);
  assert.equal(joined.room.participant_count, 2);
  // Duplicate join MUST NOT inflate participant_count
  const rejoined = svc.joinRoom({ userId: 'guest_1', categoryId: 'okey', publicRoomCode: target.public_room_code });
  assert.equal(rejoined.alreadyMember, true);
  assert.equal(rejoined.room.participant_count, 2);
});

test('6 & 7. Max 4 active rooms per user across all categories + delete restores quota', () => {
  const svc = new RoomService();
  const r1 = svc.createRoom({ ownerUserId: 'u_cap', categoryId: 'battle_royale', roomName: 'BR 1' });
  svc.createRoom({ ownerUserId: 'u_cap', categoryId: 'battle_royale', roomName: 'BR 2' });
  svc.createRoom({ ownerUserId: 'u_cap', categoryId: 'moba_arena', roomName: 'MOBA 1' });
  svc.createRoom({ ownerUserId: 'u_cap', categoryId: 'okey', roomName: 'Okey 1' });

  assert.equal(svc.getOwnerActiveRooms('u_cap').length, MAX_ROOMS_PER_USER);
  assert.throws(
    () => svc.createRoom({ ownerUserId: 'u_cap', categoryId: 'chess', roomName: 'Chess 5th' }),
    err => err.status === 409 && err.code === 'max_rooms_reached'
  );

  // Other user cannot delete r1
  assert.throws(
    () => svc.deleteRoom({ userId: 'u_other', roomId: r1.room_id }),
    err => err.status === 403 && err.code === 'forbidden'
  );

  // Owner deletes r1 -> can open a new room
  svc.deleteRoom({ userId: 'u_cap', roomId: r1.room_id });
  const r5 = svc.createRoom({ ownerUserId: 'u_cap', categoryId: 'chess', roomName: 'Chess Allowed' });
  assert.equal(r5.category_id, 'chess');
  assert.equal(svc.getOwnerActiveRooms('u_cap').length, MAX_ROOMS_PER_USER);
});

test('8. Thousands of rooms remain strictly isolated with pagination', () => {
  const svc = new RoomService();
  const cats = ['battle_royale', 'moba_arena', 'okey', 'chess', 'goose_deduction', 'brawl_5v5'];
  for (let i = 0; i < 1200; i++) {
    const cat = cats[i % cats.length];
    svc.createRoom({ ownerUserId: `scale_u_${i}`, categoryId: cat, roomName: `Room ${i}` });
  }
  assert.equal(svc.getStats().totalActiveRooms, 1200);
  for (const cat of cats) {
    const page1 = svc.listRooms({ categoryId: cat, page: 1, pageSize: 50 });
    assert.equal(page1.total, 200);
    assert.equal(page1.rooms.length, 50);
    assert.equal(page1.total_pages, 4);
    assert.ok(page1.rooms.every(r => r.category_id === cat), `Category leak in ${cat}`);
  }
});

test('9, 10, 11, 12 & 13. 24h auto-close for unused/empty rooms, timer reset on join, active preserved, closed blocked', () => {
  const svc = new RoomService();
  const t0 = Date.UTC(2026, 11, 26, 12, 0, 0);

  // Room A: never used (no join after creation)
  const unused = svc.createRoom({ ownerUserId: 'u_a', categoryId: 'battle_royale', roomName: 'Unused', nowMs: t0 });
  // Room B: owner joins & leaves -> empty_since starts
  const emptied = svc.createRoom({ ownerUserId: 'u_b', categoryId: 'moba_arena', roomName: 'Emptied', nowMs: t0 });
  svc.leaveRoom({ userId: 'u_b', roomId: emptied.room_id, nowMs: t0 + 1000 });
  // Room C: emptied then rejoined -> timer resets & stays open
  const revived = svc.createRoom({ ownerUserId: 'u_c', categoryId: 'okey', roomName: 'Revived', nowMs: t0 });
  svc.leaveRoom({ userId: 'u_c', roomId: revived.room_id, nowMs: t0 + 1000 });
  const rejoined = svc.joinRoom({ userId: 'u_guest', categoryId: 'okey', roomId: revived.room_id, nowMs: t0 + 20 * 3600 * 1000 });
  assert.equal(rejoined.room.empty_since, null);
  assert.equal(rejoined.room.room_status, 'active');
  // Room D: active user present -> never auto-closed
  const active = svc.createRoom({ ownerUserId: 'u_d', categoryId: 'chess', roomName: 'Active', nowMs: t0 });
  svc.joinRoom({ userId: 'u_d2', categoryId: 'chess', roomId: active.room_id, nowMs: t0 + 1000 });

  // Advance 24h + 2s
  const cleanup = svc.runCleanup(t0 + EMPTY_ROOM_TTL_MS + 2000);
  assert.equal(cleanup.closedCount, 2);
  assert.ok(cleanup.closedRoomIds.includes(unused.room_id));
  assert.ok(cleanup.closedRoomIds.includes(emptied.room_id));
  assert.ok(!cleanup.closedRoomIds.includes(revived.room_id));
  assert.ok(!cleanup.closedRoomIds.includes(active.room_id));

  // Closed room cannot be joined by code
  assert.throws(
    () => svc.joinRoom({ userId: 'u_late', categoryId: 'battle_royale', publicRoomCode: unused.public_room_code, nowMs: t0 + EMPTY_ROOM_TTL_MS + 3000 }),
    err => err.status === 410 && err.code === 'room_inactive'
  );
  // Quota freed for u_a
  assert.equal(svc.getOwnerActiveRooms('u_a', t0 + EMPTY_ROOM_TTL_MS + 3000).length, 0);
});

test('14. Concurrent HTTP requests cannot bypass the 4-room-per-user limit', async () => {
  const t = await startTestServer();
  try {
    const user = await registerAndLogin(t.base, 'race_rooms@example.com');
    t.roomSvc.creditGold(user.userId, 100, 'test_seed');
    const results = await Promise.all(
      Array.from({ length: 8 }, (_, i) =>
        reqJson(t.base, 'POST', '/api/v1/rooms', {
          token: user.token,
          body: { categoryId: i % 2 === 0 ? 'battle_royale' : 'okey', roomName: `Race ${i}` },
        })
      )
    );
    const created = results.filter(r => r.status === 201);
    const rejected = results.filter(r => r.status === 409 && r.json.error === 'max_rooms_reached');
    assert.equal(created.length, 4, 'Exactly 4 concurrent rooms should succeed');
    assert.equal(rejected.length, 4, 'Remaining 4 concurrent requests must be rejected');

    // Cross-category matchmaking check
    const bob = await registerAndLogin(t.base, 'bob_match@example.com');
    const matched = await reqJson(t.base, 'POST', '/api/v1/rooms/match', {
      token: bob.token,
      body: { categoryId: 'okey' },
    });
    assert.equal(matched.status, 200);
    assert.equal(matched.json.room.category_id, 'okey');

    const noChess = await reqJson(t.base, 'POST', '/api/v1/rooms/match', {
      token: bob.token,
      body: { categoryId: 'chess' },
    });
    assert.equal(noChess.status, 404);
  } finally {
    await new Promise(resolve => t.server.close(resolve));
  }
});
