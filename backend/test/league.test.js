import test from 'node:test';
import assert from 'node:assert/strict';
import { createVexonaSecurityServer } from '../src/server.js';
import { loadConfig } from '../src/config.js';
import { TR_PROVINCES, LEAGUE_TIME_FILTERS, LEAGUE_TIERS, ACHIEVEMENT_BADGES } from '../src/league/catalog.js';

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

test('Social League: 81 TR provinces, 12 periods, 10 tiers, 15 badges, fair scoring & empty-region honesty', async () => {
  const app = await startTestServer();
  try {
    assert.equal(TR_PROVINCES.length, 81);
    assert.equal(LEAGUE_TIME_FILTERS.length, 12);
    assert.equal(LEAGUE_TIERS.length, 10);
    assert.equal(ACHIEVEMENT_BADGES.length, 15);

    // Honest empty region: no fake users invented!
    const empty = await (await fetch(`${app.baseUrl}/api/v1/league/rankings?geoLevel=district&district=Çankaya`)).json();
    assert.equal(empty.emptyRegion, true);
    assert.equal(empty.entries.length, 0);

    // Spending coins / gifts MUST NOT increase general popularity score
    app.league.upsertUserSignals('u_whale', {
      displayName: 'Whale', country: 'TR', city: 'Ankara', district: 'Çankaya',
      qualityInteraction: 100, distinctMutual: 100, consistentActivity: 100,
      communityContribution: 100, organicFeedback: 100, eventParticipation: 100,
      supporterSpendCoins: 500000,
    });
    app.league.upsertUserSignals('u_social', {
      displayName: 'Social', country: 'TR', city: 'Ankara', district: 'Çankaya',
      qualityInteraction: 500, distinctMutual: 400, consistentActivity: 300,
      communityContribution: 200, organicFeedback: 150, eventParticipation: 100,
      supporterSpendCoins: 0,
    });
    app.league.upsertUserSignals('u_bot', {
      displayName: 'BotAccount', country: 'TR', city: 'Ankara', district: 'Çankaya',
      qualityInteraction: 5000, distinctMutual: 5000, consistentActivity: 5000,
      communityContribution: 5000, organicFeedback: 5000, eventParticipation: 5000,
      botRiskScore: 0.9, // heavily damped by anti-spam
    });

    const ranked = await (await fetch(`${app.baseUrl}/api/v1/league/rankings?category=popularity&geoLevel=district&district=Çankaya`)).json();
    assert.equal(ranked.emptyRegion, false);
    assert.equal(ranked.entries[0].userId, 'u_social'); // fair social leader beats whale AND damped bot
  } finally {
    await app.close();
  }
});

test('Social League: clubs creation and admin RBAC scoring weight updates', async () => {
  const app = await startTestServer();
  try {
    const u = await regLogin(app.baseUrl, 'club@lobi.test', 'Str0ng!Pass#2026', 'Leader');
    const clubRes = await fetch(`${app.baseUrl}/api/v1/league/clubs`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${u.accessToken}` },
      body: JSON.stringify({ name: 'Gece Oyuncuları', description: 'Dostluk ve turnuva kulübü' }),
    });
    assert.equal(clubRes.status, 201);

    // Non-admin cannot change scoring weights
    const forb = await fetch(`${app.baseUrl}/api/v1/admin/league/weights`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${u.accessToken}` },
      body: JSON.stringify({ qualityInteraction: 0.5 }),
    });
    assert.equal(forb.status, 403);

    // Admin can update weights (must sum to 1.0)
    app.usersById.get(u.userId).role = 'admin';
    const adm = await fetch(`${app.baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'club@lobi.test', password: 'Str0ng!Pass#2026' }),
    }).then(r => r.json());

    const badSum = await fetch(`${app.baseUrl}/api/v1/admin/league/weights`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${adm.accessToken}` },
      body: JSON.stringify({ qualityInteraction: 0.9 }),
    });
    assert.equal(badSum.status, 400);

    const okSum = await fetch(`${app.baseUrl}/api/v1/admin/league/weights`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${adm.accessToken}` },
      body: JSON.stringify({ qualityInteraction: 0.35, distinctMutual: 0.15, consistentActivity: 0.15, communityContribution: 0.15, organicFeedback: 0.10, eventParticipation: 0.10 }),
    });
    assert.equal(okSum.status, 200);
  } finally {
    await app.close();
  }
});
