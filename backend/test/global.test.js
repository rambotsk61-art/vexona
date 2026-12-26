import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createVexonaSecurityServer } from '../src/server.js';
import { loadConfig } from '../src/config.js';

function signWebhook(rawBody, secret, ts = Math.floor(Date.now() / 1000)) {
  const sig = crypto.createHmac('sha256', secret).update(`${ts}.${rawBody}`).digest('hex');
  return { 'x-webhook-timestamp': String(ts), 'x-webhook-signature': `sha256=${sig}` };
}

async function startTestServer() {
  const config = loadConfig({ NODE_ENV: 'development' });
  const app = createVexonaSecurityServer(config);
  await new Promise(resolve => app.server.listen(0, '127.0.0.1', resolve));
  const { port } = app.server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  return { ...app, baseUrl, close: () => new Promise(r => app.server.close(r)) };
}

async function registerAndLogin(baseUrl, email, password, displayName) {
  const reg = await fetch(`${baseUrl}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password, displayName }),
  });
  assert.equal(reg.status, 201);
  const regJson = await reg.json();
  const login = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(login.status, 200);
  const loginJson = await login.json();
  return { ...loginJson, userId: regJson.userId };
}

test('1-6: Auto-detection for TR, DE, US, GB, JP (0 decimals) and AR (RTL)', async () => {
  const app = await startTestServer();
  try {
    const tr = await (await fetch(`${app.baseUrl}/api/v1/global/bootstrap?locale=tr-TR`, { headers: { 'x-country-code': 'TR' } })).json();
    assert.equal(tr.detected.lang, 'tr');
    assert.equal(tr.detected.currency, 'TRY');
    assert.equal(tr.detected.dir, 'ltr');

    const de = await (await fetch(`${app.baseUrl}/api/v1/global/bootstrap?locale=de-DE`, { headers: { 'x-country-code': 'DE' } })).json();
    assert.equal(de.detected.lang, 'de');
    assert.equal(de.detected.currency, 'EUR');

    const us = await (await fetch(`${app.baseUrl}/api/v1/global/bootstrap?locale=en-US`, { headers: { 'x-country-code': 'US' } })).json();
    assert.equal(us.detected.lang, 'en');
    assert.equal(us.detected.currency, 'USD');

    const gb = await (await fetch(`${app.baseUrl}/api/v1/global/bootstrap?locale=en-GB`, { headers: { 'x-country-code': 'GB' } })).json();
    assert.equal(gb.detected.currency, 'GBP');

    const jp = await (await fetch(`${app.baseUrl}/api/v1/global/bootstrap?locale=ja-JP`, { headers: { 'x-country-code': 'JP' } })).json();
    assert.equal(jp.detected.currency, 'JPY');
    assert.equal(jp.detected.minorUnits, 0);
    assert.equal(jp.packages[0].minorUnits, 0);
    assert.equal(jp.packages[0].currency, 'JPY');

    const ar = await (await fetch(`${app.baseUrl}/api/v1/global/bootstrap?lang=ar&country=SA`)).json();
    assert.equal(ar.detected.lang, 'ar');
    assert.equal(ar.detected.dir, 'rtl');
  } finally {
    await app.close();
  }
});

test('7-8: Manual preference changes persist across new login sessions', async () => {
  const app = await startTestServer();
  try {
    const s1 = await registerAndLogin(app.baseUrl, 'global1@example.com', 'Str0ng!Pass#2026', 'GlobalUser');
    const save = await fetch(`${app.baseUrl}/api/v1/global/preferences`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${s1.accessToken}` },
      body: JSON.stringify({ lang: 'ar', currency: 'EUR', country: 'DE', clock24h: false, nativeLang: 'tr', learningLangs: ['de', 'en'] }),
    });
    assert.equal(save.status, 200);

    // Simulate logging in from a second device
    const s2 = await fetch(`${app.baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-device-name': 'SecondPhone' },
      body: JSON.stringify({ email: 'global1@example.com', password: 'Str0ng!Pass#2026' }),
    }).then(r => r.json());
    const prefs = await (await fetch(`${app.baseUrl}/api/v1/global/preferences`, {
      headers: { authorization: `Bearer ${s2.accessToken}` },
    })).json();
    assert.equal(prefs.preferences.lang, 'ar');
    assert.equal(prefs.preferences.currency, 'EUR');
    assert.equal(prefs.preferences.country, 'DE');
    assert.equal(prefs.preferences.clock24h, false);
  } finally {
    await app.close();
  }
});

test('9-11: Server-side quote, verified webhook credit, failed no-credit, and duplicate idempotency', async () => {
  const app = await startTestServer();
  try {
    const s1 = await registerAndLogin(app.baseUrl, 'buyer@example.com', 'Str0ng!Pass#2026', 'Buyer');
    const userId = s1.userId;

    const quoteRes = await fetch(`${app.baseUrl}/api/v1/payments/quote`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${s1.accessToken}` },
      body: JSON.stringify({ packageId: 'lobi_500', country: 'TR', currency: 'TRY', bcp47: 'tr-TR' }),
    });
    assert.equal(quoteRes.status, 200);
    const { quote } = await quoteRes.json();
    assert.equal(quote.totalCoins, 550);
    assert.equal(quote.currency, 'TRY');

    // 10a. Unverified webhook rejected (401)
    const rawBad = JSON.stringify({ eventId: 'evt_bad_1', quoteId: quote.quoteId, userId, status: 'succeeded' });
    const badRes = await fetch(`${app.baseUrl}/api/v1/payments/webhook/global`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-webhook-timestamp': String(Math.floor(Date.now() / 1000)), 'x-webhook-signature': 'sha256=deadbeef' },
      body: rawBad,
    });
    assert.equal(badRes.status, 401);
    assert.equal(app.ledger.getBalance(`user:${userId}`), 0);

    // 10b. Failed payment webhook does NOT credit coins
    const rawFail = JSON.stringify({ eventId: 'evt_fail_1', quoteId: quote.quoteId, userId, status: 'failed' });
    const failRes = await fetch(`${app.baseUrl}/api/v1/payments/webhook/global`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...signWebhook(rawFail, app.config.webhookSecret) },
      body: rawFail,
    });
    assert.equal(failRes.status, 200);
    assert.equal(app.ledger.getBalance(`user:${userId}`), 0);

    // 9. Valid succeeded webhook credits exact coins
    const rawOk = JSON.stringify({ eventId: 'evt_ok_1', quoteId: quote.quoteId, userId, status: 'succeeded' });
    const okRes = await fetch(`${app.baseUrl}/api/v1/payments/webhook/global`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...signWebhook(rawOk, app.config.webhookSecret) },
      body: rawOk,
    });
    assert.equal(okRes.status, 201);
    assert.equal(app.ledger.getBalance(`user:${userId}`), 550);

    // 11. Duplicate webhook delivery does NOT double-credit
    const dupRes = await fetch(`${app.baseUrl}/api/v1/payments/webhook/global`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...signWebhook(rawOk, app.config.webhookSecret) },
      body: rawOk,
    });
    assert.equal(dupRes.status, 200);
    const dupJson = await dupRes.json();
    assert.equal(dupJson.duplicate, true);
    assert.equal(app.ledger.getBalance(`user:${userId}`), 550);
  } finally {
    await app.close();
  }
});

test('12: Deprecated currencies & unsupported payment methods are blocked', async () => {
  const app = await startTestServer();
  try {
    const s1 = await registerAndLogin(app.baseUrl, 'cur@example.com', 'Str0ng!Pass#2026', 'CurUser');
    const dep = await fetch(`${app.baseUrl}/api/v1/global/preferences`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${s1.accessToken}` },
      body: JSON.stringify({ currency: 'TRL' }),
    });
    assert.equal(dep.status, 400);

    const depQuote = await fetch(`${app.baseUrl}/api/v1/payments/quote`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${s1.accessToken}` },
      body: JSON.stringify({ packageId: 'lobi_100', country: 'TR', currency: 'HRK' }),
    });
    assert.equal(depQuote.status, 400);

    const ru = await (await fetch(`${app.baseUrl}/api/v1/global/bootstrap?country=RU&currency=USD`)).json();
    assert.equal(ru.paymentMethods.length, 0);

    const curList = await (await fetch(`${app.baseUrl}/api/v1/global/currencies`)).json();
    assert.equal(curList.currencies.some(c => c.code === 'TRL' || c.code === 'HRK'), false);
    assert.ok(curList.currencies.length >= 50);

    const langList = await (await fetch(`${app.baseUrl}/api/v1/global/languages`)).json();
    assert.ok(langList.languages.length >= 50);
  } finally {
    await app.close();
  }
});
