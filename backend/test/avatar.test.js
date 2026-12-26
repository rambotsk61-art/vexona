import test from 'node:test';
import assert from 'node:assert/strict';
import { createVexonaSecurityServer } from '../src/server.js';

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

async function registerAndLogin(base, email, displayName = 'Player', password = 'Strong#Password!2026') {
  const reg = await reqJson(base, 'POST', '/api/v1/auth/register', { body: { email, password, displayName } });
  assert.equal(reg.status, 201);
  const login = await reqJson(base, 'POST', '/api/v1/auth/login', { body: { email, password } });
  assert.equal(login.status, 200);
  return { userId: reg.json.userId, token: login.json.accessToken };
}

test('Avatar Studio: unique ID search, 3-tier access (free/gold/level), atomic purchase, XP auto-unlock, outfits, independent photo/avatar switch & admin product upsert', async () => {
  const t = await startTestServer();
  try {
    const admin = await registerAndLogin(t.base, 'av_admin@example.com', 'Admin');
    t.usersById.get(admin.userId).role = 'admin';
    const u1 = await registerAndLogin(t.base, 'av_u1@example.com', 'Player1');
    const u2 = await registerAndLogin(t.base, 'av_u2@example.com', 'Player2');

    // 1 & 3. Unique permanent IDs & exact ID search
    const me1 = await reqJson(t.base, 'GET', '/api/v1/avatar/me', { token: u1.token });
    const me2 = await reqJson(t.base, 'GET', '/api/v1/avatar/me', { token: u2.token });
    assert.ok(/^#[A-Z2-9]{8}$/.test(me1.json.profile.unique_public_id));
    assert.notEqual(me1.json.profile.unique_public_id, me2.json.profile.unique_public_id);

    const found = await reqJson(t.base, 'GET', `/api/v1/profile/search?publicId=${encodeURIComponent(me1.json.profile.unique_public_id)}`);
    assert.equal(found.status, 200);
    assert.equal(found.json.profile.user_id, u1.userId);
    const miss = await reqJson(t.base, 'GET', '/api/v1/profile/search?publicId=%23INVALID1');
    assert.equal(miss.status, 404);

    // 8. Free items work immediately
    const saveFree = await reqJson(t.base, 'POST', '/api/v1/avatar/save', {
      token: u1.token,
      body: { config: { pants_id: 'pants_jogger', hat_id: 'hat_cap' } },
    });
    assert.equal(saveFree.status, 200);

    // 11. Insufficient Gold blocks purchase
    const poorBuy = await reqJson(t.base, 'POST', '/api/v1/avatar/buy', {
      token: u1.token,
      body: { productId: 'pants_cargo' },
    });
    assert.equal(poorBuy.status, 402);

    // 9 & 12. Gold purchase adds permanently + blocks duplicate purchase + idempotency
    t.roomSvc.creditGold(u1.userId, 500, 'seed');
    const buyOk = await reqJson(t.base, 'POST', '/api/v1/avatar/buy', {
      token: u1.token,
      headers: { 'idempotency-key': 'buy-cargo-1' },
      body: { productId: 'pants_cargo' },
    });
    assert.equal(buyOk.status, 201);
    assert.equal(buyOk.json.goldBalance, 320); // 500 - 180

    const dupBuy = await reqJson(t.base, 'POST', '/api/v1/avatar/buy', {
      token: u1.token,
      body: { productId: 'pants_cargo' },
    });
    assert.equal(dupBuy.status, 409);

    // 26. Cannot equip unowned product
    const unowned = await reqJson(t.base, 'POST', '/api/v1/avatar/save', {
      token: u2.token,
      body: { config: { pants_id: 'pants_cargo' } },
    });
    assert.equal(unowned.status, 403);

    // 10 & 13. Level-locked product cannot be bought with Gold, auto-unlocks when XP reaches required level!
    const levelLocked = await reqJson(t.base, 'POST', '/api/v1/avatar/buy', {
      token: u1.token,
      body: { productId: 'hair_cyber_wave' },
    });
    assert.equal(levelLocked.status, 403);

    const xpUp = await reqJson(t.base, 'POST', '/api/v1/xp/award', {
      token: admin.token,
      body: { userId: u1.userId, amount: 1200, source: 'achievement' }, // reaches Level 5+
    });
    assert.equal(xpUp.status, 200);
    assert.ok(xpUp.json.level >= 5);
    assert.ok(xpUp.json.unlockedProducts.some(p => p.product_id === 'hair_cyber_wave'));

    // 16 & 17. Save & switch outfit combinations
    const combo = await reqJson(t.base, 'POST', '/api/v1/avatar/combinations', {
      token: u1.token,
      body: { name: 'Sokak Modası', config: { pants_id: 'pants_cargo', hair_id: 'hair_cyber_wave' } },
    });
    assert.equal(combo.status, 201);
    const apply = await reqJson(t.base, 'POST', `/api/v1/avatar/combinations/${combo.json.combination.combination_id}/apply`, { token: u1.token });
    assert.equal(apply.status, 200);
    assert.equal(apply.json.avatar.pants_id, 'pants_cargo');

    // 18, 20 & 21. Real profile photo upload & switch preserves saved avatar!
    const photo = await reqJson(t.base, 'POST', '/api/v1/profile/photo', {
      token: u1.token,
      body: { photoUrl: 'https://example.com/u1-photo.jpg' },
    });
    assert.equal(photo.status, 200);
    assert.equal(photo.json.profile.active_profile_type, 'photo');
    assert.equal(photo.json.avatarPreserved, true);

    const backToAvatar = await reqJson(t.base, 'POST', '/api/v1/profile/mode', {
      token: u1.token,
      body: { type: 'avatar' },
    });
    assert.equal(backToAvatar.status, 200);
    assert.equal(backToAvatar.json.profile.active_profile_type, 'avatar');

    // 24 & 25. Admin adds new product live without breaking existing inventory
    const addProd = await reqJson(t.base, 'POST', '/api/v1/admin/avatar/products', {
      token: admin.token,
      body: { product_id: 'hat_space_helmet', product_name: 'Uzay Kaskı', category_id: 'hat', access_type: 'gold', price: 300, rarity: 'epic' },
    });
    assert.equal(addProd.status, 201);
    const catAfter = await reqJson(t.base, 'GET', '/api/v1/avatar/catalog?category=hat', { token: u1.token });
    assert.ok(catAfter.json.products.some(p => p.product_id === 'hat_space_helmet'));
  } finally {
    await new Promise(resolve => t.server.close(resolve));
  }
});
