import test from 'node:test';
import assert from 'node:assert/strict';
import { createVexonaSecurityServer } from '../src/server.js';

async function startTestServer() {
  const ctx = createVexonaSecurityServer();
  await new Promise(resolve => ctx.server.listen(0, '127.0.0.1', resolve));
  const { port } = ctx.server.address();
  return { ...ctx, base: `http://127.0.0.1:${port}` };
}

async function reqJson(base, method, p, { token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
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

test('Full moderation lifecycle: reports, ID validation, auto-priority, auto-assign, transfer, RBAC, no auto-ban, backend ban enforcement, ticket tracking, app issues & suggestions', async () => {
  const t = await startTestServer();
  try {
    const admin = await registerAndLogin(t.base, 'admin_mod@example.com', 'Admin');
    t.usersById.get(admin.userId).role = 'admin';
    t.moderation.registerAdmin(admin.userId);

    const mod1 = await registerAndLogin(t.base, 'mod1@example.com', 'Mod1');
    const mod2 = await registerAndLogin(t.base, 'mod2@example.com', 'Mod2');
    const reporter = await registerAndLogin(t.base, 'reporter@example.com', 'Reporter');
    const offender = await registerAndLogin(t.base, 'offender@example.com', 'Offender');

    // Admin sets up mod1 (canHandlePriority, NO permBan) & mod2 (no priority, NO permBan)
    assert.equal((await reqJson(t.base, 'POST', '/api/v1/admin/moderation/roles', {
      token: admin.token,
      body: { targetUserId: mod1.userId, role: 'moderator', isOnline: true, permissions: { canHandlePriority: true, canTempBan: true } },
    })).status, 200);
    assert.equal((await reqJson(t.base, 'POST', '/api/v1/admin/moderation/roles', {
      token: admin.token,
      body: { targetUserId: mod2.userId, role: 'moderator', isOnline: true, permissions: { canHandlePriority: false, canTempBan: false } },
    })).status, 200);

    // 3. Invalid reported user ID MUST be rejected
    const badId = await reqJson(t.base, 'POST', '/api/v1/reports', {
      token: reporter.token,
      body: { reportType: 'user_report', reportedUserId: 'does-not-exist', reasons: ['spam'], description: 'test' },
    });
    assert.equal(badId.status, 404);

    // 2, 4, 5 & 8. Submit priority report with evidence -> auto-assigned to mod1 (only priority-eligible mod)
    const prio = await reqJson(t.base, 'POST', '/api/v1/reports', {
      token: reporter.token,
      body: {
        reportType: 'user_report',
        reportedUserId: offender.userId,
        reasons: ['threat_intimidation', 'fraud'],
        description: 'Tehdit ve dolandırıcılık girişimi.',
        evidenceFiles: [{ name: 'kanit.png', mime: 'image/png', sizeBytes: 12345, ref: 'priv/kanit1' }],
      },
    });
    assert.equal(prio.status, 201);
    assert.equal(prio.json.ticket.priority_level, 'critical');
    const prioId = prio.json.ticket.report_id;

    // 17. Report NEVER triggers auto-ban
    assert.equal(t.moderation.isUserBanned(offender.userId).banned, false);

    // 9. Mod1 & Admin received notifications
    const mod1Notifs = await reqJson(t.base, 'GET', '/api/v1/moderation/notifications', { token: mod1.token });
    assert.ok(mod1Notifs.json.unreadCount >= 1);
    const adminNotifs = await reqJson(t.base, 'GET', '/api/v1/moderation/notifications', { token: admin.token });
    assert.ok(adminNotifs.json.unreadCount >= 1);

    // 14. Mod2 CANNOT view Mod1's private assigned report or evidence
    const mod2List = await reqJson(t.base, 'GET', '/api/v1/moderation/reports?section=assigned_to_others', { token: mod2.token });
    assert.equal(mod2List.json.reports.length, 0);
    const mod2Ev = await reqJson(t.base, 'GET', `/api/v1/moderation/reports/${prioId}/evidence`, { token: mod2.token });
    assert.equal(mod2Ev.status, 403);

    // 4. Mod1 CAN view evidence
    const mod1Ev = await reqJson(t.base, 'GET', `/api/v1/moderation/reports/${prioId}/evidence`, { token: mod1.token });
    assert.equal(mod1Ev.status, 200);
    assert.equal(mod1Ev.json.evidence_files.length, 1);

    // 10. Mod1 accepts & starts review
    assert.equal((await reqJson(t.base, 'POST', `/api/v1/moderation/reports/${prioId}/accept`, { token: mod1.token })).status, 200);
    assert.equal((await reqJson(t.base, 'POST', `/api/v1/moderation/reports/${prioId}/start`, { token: mod1.token })).status, 200);

    // 11 & 12. Admin reassigns report to Mod2 -> assignment history preserved
    assert.equal((await reqJson(t.base, 'POST', `/api/v1/moderation/reports/${prioId}/assign`, {
      token: admin.token,
      body: { moderatorUserId: mod2.userId, reason: 'İş yükü dengeleme' },
    })).status, 200);
    const hist = await reqJson(t.base, 'GET', '/api/v1/admin/moderation/history', { token: admin.token });
    assert.ok(hist.json.assignments.length >= 2);
    assert.equal(hist.json.assignments[0].previous_moderator_id, mod1.userId);
    assert.equal(hist.json.assignments[0].moderator_user_id, mod2.userId);

    // 15. Mod1 CANNOT apply perm_ban (default false)
    const modPermFail = await reqJson(t.base, 'POST', '/api/v1/moderation/actions', {
      token: mod1.token,
      body: { reportId: prioId, targetUserId: offender.userId, actionType: 'perm_ban', reason: 'deneme' },
    });
    assert.equal(modPermFail.status, 403);

    // 16. Normal user CANNOT ban or mute anyone
    const userBanFail = await reqJson(t.base, 'POST', '/api/v1/moderation/actions', {
      token: reporter.token,
      body: { targetUserId: offender.userId, actionType: 'warning', reason: 'deneme' },
    });
    assert.equal(userBanFail.status, 403);

    // 18. Admin bans offender for 24h -> backend ban enforced!
    const banRes = await reqJson(t.base, 'POST', '/api/v1/moderation/actions', {
      token: admin.token,
      body: { reportId: prioId, targetUserId: offender.userId, actionType: 'temp_ban', durationKey: '24h', reason: 'Kanıtlı tehdit' },
    });
    assert.equal(banRes.status, 201);
    assert.equal(t.moderation.isUserBanned(offender.userId).banned, true);
    assert.equal(t.moderation.isUserBanned(offender.userId).type, 'temp_ban');

    // Admin unbans offender -> ban cleared cleanly
    assert.equal((await reqJson(t.base, 'POST', '/api/v1/moderation/actions', {
      token: admin.token,
      body: { targetUserId: offender.userId, actionType: 'unban', reason: 'İtiraz kabul edildi' },
    })).status, 201);
    assert.equal(t.moderation.isUserBanned(offender.userId).banned, false);

    // 19. Reporter tracks own ticket (privacy-safe: no notes/actions exposed)
    const myTickets = await reqJson(t.base, 'GET', '/api/v1/reports/mine', { token: reporter.token });
    assert.equal(myTickets.json.tickets.length, 1);
    assert.equal(myTickets.json.tickets[0].report_id, prioId);
    assert.equal(myTickets.json.tickets[0].notes, undefined);

    // 22. App technical issue & Suggestion saved to separate sections
    assert.equal((await reqJson(t.base, 'POST', '/api/v1/reports', {
      token: reporter.token,
      body: { reportType: 'app_issue', category: 'crash', description: 'Oda değiştirirken dondu', appMeta: { appVersion: '1.0.65', os: 'Android 15' } },
    })).status, 201);
    assert.equal((await reqJson(t.base, 'POST', '/api/v1/reports', {
      token: reporter.token,
      body: { reportType: 'suggestion', category: 'new_games', title: 'Tavla Oyunu', description: 'Okey yanına tavla da eklensin!' },
    })).status, 201);

    const appIssues = await reqJson(t.base, 'GET', '/api/v1/moderation/reports?section=app_issues', { token: admin.token });
    const suggestions = await reqJson(t.base, 'GET', '/api/v1/moderation/reports?section=suggestions', { token: admin.token });
    assert.equal(appIssues.json.reports.length, 1);
    assert.equal(suggestions.json.reports.length, 1);

    // 6. Overview stats accurate
    const overview = await reqJson(t.base, 'GET', '/api/v1/moderation/overview', { token: admin.token });
    assert.equal(overview.status, 200);
    assert.equal(overview.json.totalReports, 3);
    assert.equal(overview.json.activeModeratorCount, 2);
  } finally {
    await new Promise(resolve => t.server.close(resolve));
  }
});
