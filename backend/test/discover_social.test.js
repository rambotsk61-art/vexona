import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createVexonaSecurityServer } from '../src/server.js';

function req(port, method, path, body = null, token = null) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : null;
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (payload) headers['Content-Length'] = Buffer.byteLength(payload);
    const r = http.request({ host: '127.0.0.1', port, method, path, headers }, res => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => {
        try { resolve({ status: res.statusCode, json: JSON.parse(data || '{}') }); }
        catch { resolve({ status: res.statusCode, raw: data }); }
      });
    });
    r.on('error', reject);
    if (payload) r.write(payload);
    r.end();
  });
}

async function registerUser(port, email, username, displayName) {
  const res = await req(port, 'POST', '/api/v1/auth/register', {
    email,
    password: 'StrongPassword!123',
    displayName,
    username,
  });
  assert.equal(res.status, 201, `register failed for ${email}: ${JSON.stringify(res.json)}`);
  const login = await req(port, 'POST', '/api/v1/auth/login', { email, password: 'StrongPassword!123' });
  assert.equal(login.status, 200, `login failed for ${email}: ${JSON.stringify(login.json)}`);
  return { user: { id: res.json.userId, displayName, username }, token: login.json.accessToken };
}

test('Discover, Social Compatibility, Chat Invite & Meet Friend end-to-end', async () => {
  const { server, roomSvc, socialSvc, discoverSvc, usersById, securityNotifications } = createVexonaSecurityServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    // 1. Register 4 users
    const alice = await registerUser(port, 'alice_disc@test.local', 'alice_pubg', 'Alice Kaya');
    const bob = await registerUser(port, 'bob_disc@test.local', 'bob_arena', 'Bob Demir');
    const carol = await registerUser(port, 'carol_disc@test.local', 'carol_craft', 'Carol Yilmaz');
    const blocked = await registerUser(port, 'blk_disc@test.local', 'blk_user', 'Blocked User');

    // Give Alice & Bob unique profileIds, displayNames & usernames for search tests
    Object.assign(usersById.get(alice.user.id), { uniqueUserId: 'VX-200001', displayName: 'Alice Kaya', username: 'alice_pubg' });
    Object.assign(usersById.get(bob.user.id), { uniqueUserId: 'VX-200002', displayName: 'Bob Demir', username: 'bob_arena' });
    Object.assign(usersById.get(carol.user.id), { uniqueUserId: 'VX-200003', displayName: 'Carol Yilmaz', username: 'carol_craft' });
    Object.assign(usersById.get(blocked.user.id), { uniqueUserId: 'VX-200004', displayName: 'Blocked User', username: 'blk_user' });

    // Auth enforcement
    const unauth = await req(port, 'GET', '/api/v1/discover/users');
    assert.equal(unauth.status, 401);

    // 2. Set real game & interest preferences
    await req(port, 'PUT', '/api/v1/discover/preferences', {
      games: ['pubg', 'minecraft', 'mlbb'],
      interests: ['gece_sohbeti', 'arkadaslik'],
    }, alice.token);
    await req(port, 'PUT', '/api/v1/discover/preferences', {
      games: ['pubg', 'minecraft', 'chess'],
      interests: ['gece_sohbeti', 'strateji'],
    }, bob.token);
    // Carol intentionally left EMPTY to verify honest null compatibility
    await req(port, 'PUT', '/api/v1/discover/preferences', {
      games: ['pubg'],
      interests: ['arkadaslik'],
    }, blocked.token);

    // Mutual friend: Alice & Bob both follow Carol
    await req(port, 'POST', '/api/v1/social/follow', { targetId: carol.user.id }, alice.token);
    await req(port, 'POST', '/api/v1/social/follow', { targetId: carol.user.id }, bob.token);
    await req(port, 'POST', '/api/v1/social/follow', { targetId: bob.user.id }, alice.token);

    // Create a public PUBG (battle_royale) chat room
    roomSvc.creditGold(alice.user.id, 100, 'test_seed');
    const room = roomSvc.createRoom({
      ownerUserId: alice.user.id,
      roomName: 'PUBG Gece Sohbeti',
      categoryId: 'battle_royale',
      maxUsers: 10,
      isPrivate: false,
    });
    const roomId = room.room_id || room.id;
    discoverSvc.recordRoomVisit(alice.user.id, roomId);
    discoverSvc.recordRoomVisit(bob.user.id, roomId);

    // Test 1: Search by ID, display name, and @username
    const byId = await req(port, 'GET', '/api/v1/discover/users?q=VX-200002', null, alice.token);
    assert.equal(byId.status, 200);
    assert.equal(byId.json.items.length, 1);
    assert.equal(byId.json.items[0].id, bob.user.id);

    const byName = await req(port, 'GET', '/api/v1/discover/users?q=Bob+Demir', null, alice.token);
    assert.equal(byName.json.items.length, 1);
    assert.equal(byName.json.items[0].id, bob.user.id);

    const byHandle = await req(port, 'GET', '/api/v1/discover/users?q=@bob_arena', null, alice.token);
    assert.equal(byHandle.json.items.length, 1);
    assert.equal(byHandle.json.items[0].id, bob.user.id);

    // Test 2 & 3: Honest compatibility score + common games + null for insufficient data
    const compatBob = await req(port, 'GET', `/api/v1/discover/compatibility/${bob.user.id}`, null, alice.token);
    assert.equal(compatBob.status, 200);
    assert.equal(compatBob.json.compatible, true);
    assert.ok(compatBob.json.percent > 0 && compatBob.json.percent <= 100);
    assert.deepEqual(compatBob.json.commonGames.sort(), ['minecraft', 'pubg']);
    assert.ok(compatBob.json.reasonText.includes('2 ortak oyununuz'));

    const compatCarol = await req(port, 'GET', `/api/v1/discover/compatibility/${carol.user.id}`, null, alice.token);
    assert.equal(compatCarol.status, 200);
    assert.equal(compatCarol.json.compatible, false);
    assert.equal(compatCarol.json.percent, null);

    // Test 4: Meet Friend suggestions & accessible room list
    const meet = await req(port, 'GET', `/api/v1/discover/meet/${bob.user.id}`, null, alice.token);
    assert.equal(meet.status, 200);
    const pubgGame = meet.json.commonGames.find(g => g.id === 'pubg');
    assert.ok(pubgGame);
    assert.equal(pubgGame.rooms.length, 1);
    assert.equal(pubgGame.rooms[0].id, roomId);

    // Test 5: Send Meet Friend invite & duplicate spam prevention
    const invRes = await req(port, 'POST', '/api/v1/discover/invites', {
      toUserId: bob.user.id,
      gameId: 'pubg',
      roomId,
      type: 'meet_friend',
    }, alice.token);
    assert.equal(invRes.status, 201);
    assert.ok(invRes.json.invite.message.includes('PUBG sohbet odasında buluşmak istiyor!'));

    const dupRes = await req(port, 'POST', '/api/v1/discover/invites', {
      toUserId: bob.user.id,
      gameId: 'pubg',
      roomId,
      type: 'meet_friend',
    }, alice.token);
    assert.equal(dupRes.status, 409);

    // Notification delivered to Bob
    const bobNotifs = securityNotifications.get(bob.user.id) || [];
    assert.ok(bobNotifs.some(n => n.type === 'CHAT_ROOM_INVITE'));

    // Sender cannot respond to own invite
    const selfResp = await req(port, 'POST', `/api/v1/discover/invites/${invRes.json.invite.id}/respond`, { action: 'accept' }, alice.token);
    assert.equal(selfResp.status, 403);

    // Test 6: Bob accepts invite → returns joinTarget roomId
    const acceptRes = await req(port, 'POST', `/api/v1/discover/invites/${invRes.json.invite.id}/respond`, { action: 'accept' }, bob.token);
    assert.equal(acceptRes.status, 200);
    assert.equal(acceptRes.json.invite.status, 'accepted');
    assert.equal(acceptRes.json.joinTarget.roomId, roomId);

    // Test 7: Reject invite never forces join
    const inv2 = await req(port, 'POST', '/api/v1/discover/invites', {
      toUserId: bob.user.id,
      gameId: 'pubg',
      roomId,
      type: 'discover_invite',
    }, alice.token);
    assert.equal(inv2.status, 201);
    const rejRes = await req(port, 'POST', `/api/v1/discover/invites/${inv2.json.invite.id}/respond`, { action: 'reject' }, bob.token);
    assert.equal(rejRes.status, 200);
    assert.equal(rejRes.json.invite.status, 'rejected');
    assert.equal(rejRes.json.joinTarget, null);

    // Test 8: Blocked user excluded from discover/search AND blocked from invites
    socialSvc.blockUser({ userId: alice.user.id, targetId: blocked.user.id });
    const searchBlk = await req(port, 'GET', '/api/v1/discover/users?q=VX-200004', null, alice.token);
    assert.equal(searchBlk.json.items.length, 0);

    const invBlk = await req(port, 'POST', '/api/v1/discover/invites', {
      toUserId: blocked.user.id,
      gameId: 'pubg',
      roomId,
    }, alice.token);
    assert.equal(invBlk.status, 403);

    const invBlkReverse = await req(port, 'POST', '/api/v1/discover/invites', {
      toUserId: alice.user.id,
      gameId: 'pubg',
      roomId,
    }, blocked.token);
    assert.equal(invBlkReverse.status, 403);
  } finally {
    server.close();
  }
});
