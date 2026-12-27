import test from 'node:test';
import assert from 'node:assert/strict';
import { createVexonaSecurityServer } from '../src/server.js';

async function startTestServer() {
  const ctx = createVexonaSecurityServer(null, {
    playBillingVerifier: async ({ purchaseToken, productId }) => {
      if (String(purchaseToken).startsWith('canceled_')) return { ok: false, purchaseState: 1 };
      return { ok: true, orderId: `GPA.${purchaseToken}`, productId, purchaseState: 0 };
    },
  });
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

async function registerAndLogin(base, email, displayName = 'Player', password = 'Strong#Password!2026') {
  const reg = await reqJson(base, 'POST', '/api/v1/auth/register', { body: { email, password, displayName } });
  assert.equal(reg.status, 201);
  const login = await reqJson(base, 'POST', '/api/v1/auth/login', { body: { email, password } });
  assert.equal(login.status, 200);
  return { userId: reg.json.userId, token: login.json.accessToken };
}

test('Unified Lobby Gold: 1:1 legacy migration, Google Play Billing, duplicate/canceled rejection & single balance across all sinks', async () => {
  const t = await startTestServer();
  try {
    const user = await registerAndLogin(t.base, 'lg_user@example.com', 'LobbyPlayer');
    const receiver = await registerAndLogin(t.base, 'lg_recv@example.com', 'Receiver');

    // 1. Simulate legacy split balances: 200 in user:<id> + 300 in legacy gold:<id>
    t.ledger.postEntry({
      debitAccount: 'platform:treasury',
      creditAccount: `user:${user.userId}`,
      amount: 200,
      kind: 'legacy_orb_seed',
      refId: 'seed_orb',
    });
    t.ledger.postEntry({
      debitAccount: 'platform:legacy_gold',
      creditAccount: `gold:${user.userId}`,
      amount: 300,
      kind: 'legacy_gold_seed',
      refId: 'seed_gold',
    });

    // Migrate 1:1 -> MUST equal exactly 500 Lobby Gold, and running twice MUST NOT double-count!
    const mig1 = await reqJson(t.base, 'POST', '/api/v1/wallet/migrate-lobby-gold', { token: user.token });
    assert.equal(mig1.status, 200);
    assert.equal(mig1.json.currency, 'Lobby Gold');
    assert.equal(mig1.json.migratedAmount, 300);
    assert.equal(mig1.json.lobbyGoldBalance, 500);

    const mig2 = await reqJson(t.base, 'POST', '/api/v1/wallet/migrate-lobby-gold', { token: user.token });
    assert.equal(mig2.json.migratedAmount, 0);
    assert.equal(mig2.json.lobbyGoldBalance, 500);

    // 2. Google Play Billing catalog returns Lobby Gold packs
    const cat = await reqJson(t.base, 'GET', '/api/v1/play/billing/catalog');
    assert.equal(cat.status, 200);
    assert.equal(cat.json.currency, 'Lobby Gold');
    assert.ok(cat.json.packs.length >= 4);

    // 3. Canceled/failed Google Play purchase MUST NOT add Lobby Gold
    const canceled = await reqJson(t.base, 'POST', '/api/v1/play/billing/verify', {
      token: user.token,
      body: { purchaseToken: 'canceled_tok_1234567890', productId: 'pack_starter' },
    });
    assert.equal(canceled.status, 400);
    assert.equal((await reqJson(t.base, 'GET', '/api/v1/wallet/lobby-gold', { token: user.token })).json.lobbyGoldBalance, 500);

    // 4. Verified Google Play purchase credits +500 Lobby Gold -> 1000
    const buyPlay = await reqJson(t.base, 'POST', '/api/v1/play/billing/verify', {
      token: user.token,
      body: { purchaseToken: 'valid_lobby_gold_tok_001', productId: 'pack_starter' },
    });
    assert.equal(buyPlay.status, 201);
    assert.equal(buyPlay.json.currency, 'Lobby Gold');
    assert.equal(buyPlay.json.creditedLobbyGold, 500);
    assert.equal(buyPlay.json.lobbyGoldBalance, 1000);

    // 5. Duplicate purchaseToken MUST be rejected (no double credit)
    const dupPlay = await reqJson(t.base, 'POST', '/api/v1/play/billing/verify', {
      token: user.token,
      body: { purchaseToken: 'valid_lobby_gold_tok_001', productId: 'pack_starter' },
    });
    assert.equal(dupPlay.status, 409);

    // 6. ALL sinks spend from the EXACT SAME single Lobby Gold balance (1000):
    //    - Create room (-10) -> 990
    const rm = await reqJson(t.base, 'POST', '/api/v1/rooms', {
      token: user.token,
      body: { categoryId: 'okey', roomName: 'Lobby Gold Okey' },
    });
    assert.equal(rm.status, 201);
    assert.equal(rm.json.goldBalance, 990);

    //    - Buy room background bg_sunset (-50) -> 940
    const bg = await reqJson(t.base, 'POST', '/api/v1/rooms/backgrounds/buy', {
      token: user.token,
      body: { backgroundId: 'bg_sunset' },
    });
    assert.equal(bg.status, 201);
    assert.equal(bg.json.goldBalance, 940);

    //    - Buy avatar clothing pants_cargo (-180) -> 760
    const av = await reqJson(t.base, 'POST', '/api/v1/avatar/buy', {
      token: user.token,
      body: { productId: 'pants_cargo' },
    });
    assert.equal(av.status, 201);
    assert.equal(av.json.goldBalance, 760);

    //    - Send Gift gw_single_heart (-1) -> 759
    const gf = await reqJson(t.base, 'POST', '/api/v1/gifts/send', {
      token: user.token,
      headers: { 'idempotency-key': 'lg-gift-1' },
      body: { giftId: 'gw_single_heart', recipientId: receiver.userId, qty: 1 },
    });
    assert.equal(gf.status, 201);
    assert.equal(gf.json.balanceCoins, 759);

    // Final unified wallet balance matches EVERY subsystem identically!
    const wallet = await reqJson(t.base, 'GET', '/api/v1/wallet/lobby-gold', { token: user.token });
    assert.equal(wallet.status, 200);
    assert.equal(wallet.json.lobbyGoldBalance, 759);
  } finally {
    await new Promise(resolve => t.server.close(resolve));
  }
});
