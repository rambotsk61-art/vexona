import test from 'node:test';
import assert from 'node:assert/strict';
import { createVexonaSecurityServer } from '../src/server.js';
import { loadConfig } from '../src/config.js';
import { GIFT_MIN_COINS, GIFT_MAX_COINS } from '../src/gifts/catalog.js';

async function startTestServer() {
  const config = loadConfig({ NODE_ENV: 'development' });
  const app = createVexonaSecurityServer(config);
  await new Promise(resolve => app.server.listen(0, '127.0.0.1', resolve));
  const { port } = app.server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  return { ...app, baseUrl, close: () => new Promise(r => app.server.close(r)) };
}

async function regLogin(baseUrl, email, password, displayName) {
  const reg = await fetch(`${baseUrl}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password, displayName }),
  }).then(r => r.json());
  const login = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  }).then(r => r.json());
  return { userId: reg.userId, accessToken: login.accessToken };
}

test('Gift World: 16 categories, 1-100k coin bounds, 10 rings, idempotent ledger send & insufficient funds', async () => {
  const app = await startTestServer();
  try {
    const catRes = await (await fetch(`${app.baseUrl}/api/v1/gifts/catalog`)).json();
    assert.equal(catRes.categories.length, 16);
    assert.ok(catRes.gifts.length >= 60);
    assert.equal(catRes.gifts.filter(g => g.isRing).length, 10);
    assert.ok(catRes.gifts.every(g => g.cost >= GIFT_MIN_COINS && g.cost <= GIFT_MAX_COINS));

    const alice = await regLogin(app.baseUrl, 'alice@lobi.test', 'Str0ng!Pass#2026', 'Alice');
    const bob = await regLogin(app.baseUrl, 'bob@lobi.test', 'Str0ng!Pass#2026', 'Bob');

    // Insufficient balance must fail with 409
    const failSend = await fetch(`${app.baseUrl}/api/v1/gifts/send`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${alice.accessToken}`, 'idempotency-key': 'gift-fail-0001' },
      body: JSON.stringify({ recipientId: bob.userId, giftId: 'gw_red_rose', quantity: 1 }),
    });
    assert.equal(failSend.status, 409);

    // Credit Alice with 1000 LOBI Coins via ledger
    app.ledger.postEntry({ debitAccount: 'platform:revenue', creditAccount: `user:${alice.userId}`, amount: 1000, kind: 'test_topup', refId: 'topup_1' });

    // Send 2 Red Roses (150 each = 300), ignoring any client-supplied tampered cost
    const ok1 = await fetch(`${app.baseUrl}/api/v1/gifts/send`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${alice.accessToken}`, 'idempotency-key': 'gift-ok-0001' },
      body: JSON.stringify({ recipientId: bob.userId, giftId: 'gw_red_rose', quantity: 2, cost: 1 }),
    });
    assert.equal(ok1.status, 201);
    const j1 = await ok1.json();
    assert.equal(j1.transaction.totalCost, 300);
    assert.equal(j1.balanceCoins, 700);

    // Duplicate idempotency key must NOT double charge
    const dup = await fetch(`${app.baseUrl}/api/v1/gifts/send`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${alice.accessToken}`, 'idempotency-key': 'gift-ok-0001' },
      body: JSON.stringify({ recipientId: bob.userId, giftId: 'gw_red_rose', quantity: 2, cost: 1 }),
    });
    assert.equal(dup.status, 201);
    const jDup = await dup.json();
    assert.equal(jDup.duplicate, true);
    assert.equal(app.ledger.getBalance(`user:${alice.userId}`), 700);

    // History check for sender & receiver
    const aliceHist = await (await fetch(`${app.baseUrl}/api/v1/gifts/history`, { headers: { authorization: `Bearer ${alice.accessToken}` } })).json();
    const bobHist = await (await fetch(`${app.baseUrl}/api/v1/gifts/history`, { headers: { authorization: `Bearer ${bob.accessToken}` } })).json();
    assert.equal(aliceHist.sent.length, 1);
    assert.equal(bobHist.received.length, 1);
  } finally {
    await app.close();
  }
});

test('Virtual Couple & Marriage: mutual consent, rejection cooldown anti-spam, upgrade & end', async () => {
  const app = await startTestServer();
  try {
    const a = await regLogin(app.baseUrl, 'a@lobi.test', 'Str0ng!Pass#2026', 'UserA');
    const b = await regLogin(app.baseUrl, 'b@lobi.test', 'Str0ng!Pass#2026', 'UserB');

    // Propose & reject -> triggers cooldown
    const p1 = await (await fetch(`${app.baseUrl}/api/v1/couples/propose`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${a.accessToken}` },
      body: JSON.stringify({ toUserId: b.userId, ringId: 'ring_silver', stage: 'dating' }),
    })).json();
    const rej = await fetch(`${app.baseUrl}/api/v1/couples/respond`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${b.accessToken}` },
      body: JSON.stringify({ proposalId: p1.proposal.id, accept: false }),
    });
    assert.equal(rej.status, 200);

    // Immediate re-proposal must be blocked (429 anti-spam)
    const spam = await fetch(`${app.baseUrl}/api/v1/couples/propose`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${a.accessToken}` },
      body: JSON.stringify({ toUserId: b.userId, ringId: 'ring_gold' }),
    });
    assert.equal(spam.status, 429);

    // Clear cooldown in test & accept mutual proposal
    app.giftWorld.rejectionCooldowns.clear();
    const p2 = await (await fetch(`${app.baseUrl}/api/v1/couples/propose`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${a.accessToken}` },
      body: JSON.stringify({ toUserId: b.userId, ringId: 'ring_heart', stage: 'dating' }),
    })).json();
    const acc = await (await fetch(`${app.baseUrl}/api/v1/couples/respond`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${b.accessToken}` },
      body: JSON.stringify({ proposalId: p2.proposal.id, accept: true }),
    })).json();
    assert.equal(acc.status, 'accepted');
    const cid = acc.couple.id;

    // Upgrade to engaged requires BOTH consents
    const u1 = await (await fetch(`${app.baseUrl}/api/v1/couples/upgrade`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${a.accessToken}` },
      body: JSON.stringify({ coupleId: cid, targetStage: 'engaged' }),
    })).json();
    assert.equal(u1.mutualConfirmed, false);
    const u2 = await (await fetch(`${app.baseUrl}/api/v1/couples/upgrade`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${b.accessToken}` },
      body: JSON.stringify({ coupleId: cid, targetStage: 'engaged' }),
    })).json();
    assert.equal(u2.mutualConfirmed, true);
    assert.equal(u2.couple.stage, 'engaged');

    // Either party can end anytime
    const end = await (await fetch(`${app.baseUrl}/api/v1/couples/end`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${a.accessToken}` },
      body: JSON.stringify({ coupleId: cid }),
    })).json();
    assert.equal(end.couple.status, 'ended');
  } finally {
    await app.close();
  }
});

test('Admin Gift Management: RBAC & 1-100,000 coin bounds enforced', async () => {
  const app = await startTestServer();
  try {
    const u = await regLogin(app.baseUrl, 'norm@lobi.test', 'Str0ng!Pass#2026', 'Norm');
    const forbidden = await fetch(`${app.baseUrl}/api/v1/admin/gifts`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${u.accessToken}` },
      body: JSON.stringify({ name: 'Hack Gift', cost: 50 }),
    });
    assert.equal(forbidden.status, 403);

    // Promote user to admin directly for test verification
    app.usersById.get(u.userId).role = 'admin';
    const admLogin = await fetch(`${app.baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'norm@lobi.test', password: 'Str0ng!Pass#2026' }),
    }).then(r => r.json());

    const tooHigh = await fetch(`${app.baseUrl}/api/v1/admin/gifts`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${admLogin.accessToken}` },
      body: JSON.stringify({ name: 'Too High', cost: 150000 }),
    });
    assert.equal(tooHigh.status, 400);

    const created = await fetch(`${app.baseUrl}/api/v1/admin/gifts`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${admLogin.accessToken}` },
      body: JSON.stringify({ name: 'Bayram Hediyesi', cat: 'seasonal', icon: '🌙', cost: 500, isLimited: true }),
    });
    assert.equal(created.status, 201);
  } finally {
    await app.close();
  }
});
