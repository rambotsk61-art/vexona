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

async function regLogin(port, email, username) {
  const r = await req(port, 'POST', '/api/v1/auth/register', { email, password: 'StrongPassword!123', username, displayName: username });
  assert.equal(r.status, 201);
  const l = await req(port, 'POST', '/api/v1/auth/login', { email, password: 'StrongPassword!123' });
  assert.equal(l.status, 200);
  return { id: r.json.userId, token: l.json.accessToken };
}

test('Status Studio: photo-only, quick emoji reactions, direct DM reply preview, expiry, delete & blocking', async () => {
  const { server, socialSvc } = createVexonaSecurityServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    const a = await regLogin(port, 'st_a@test.local', 'st_owner');
    const b = await regLogin(port, 'st_b@test.local', 'st_viewer');
    const c = await regLogin(port, 'st_c@test.local', 'st_blocked');

    socialSvc.follow({ followerId: b.id, targetId: a.id });
    socialSvc.follow({ followerId: c.id, targetId: a.id });

    // 1. Video strictly blocked
    assert.throws(
      () => socialSvc.createStory({ userId: a.id, mediaUrl: 'data:video/mp4;base64,AAAA', content: 'video' }),
      err => err.code === 'video_not_supported'
    );

    // 2. Photo status + quick emoji reaction (independent from DM reply)
    const photoSt = socialSvc.createStory({ userId: a.id, mediaUrl: 'assets/cat_futbol.jpg', content: 'Maç başlıyor!', visibility: 'followers' });
    const rx = await req(port, 'POST', `/api/v1/social/stories/${photoSt.story_id}/react`, { emoji: '🔥' }, b.token);
    assert.equal(rx.status, 200);
    assert.equal(rx.json.emoji, '🔥');
    assert.ok(socialSvc.getNotifications(a.id).some(n => n.type === 'STORY_REACTION'));

    // 3. Direct DM text reply with photo preview reference
    const rep = await req(port, 'POST', `/api/v1/social/stories/${photoSt.story_id}/reply`, { text: 'Çok güzel fotoğraf!' }, b.token);
    assert.equal(rep.status, 201);
    assert.equal(rep.json.message.type, 'story_reply');
    assert.equal(rep.json.message.storyReply.storyId, photoSt.story_id);
    assert.equal(rep.json.message.storyReply.isPhoto, true);
    assert.equal(rep.json.message.storyReply.img, 'assets/cat_futbol.jpg');
    assert.ok(socialSvc.getNotifications(a.id).some(n => n.type === 'STORY_DM_REPLY'));

    // 4. Emoji-only DM reply on text status
    const textSt = socialSvc.createStory({ userId: a.id, mediaUrl: '', content: 'Harika bir akşam ✨', visibility: 'followers' });
    const repEm = await req(port, 'POST', `/api/v1/social/stories/${textSt.story_id}/reply`, { text: '❤️' }, b.token);
    assert.equal(repEm.status, 201);
    assert.equal(repEm.json.message.storyReply.isPhoto, false);
    assert.equal(repEm.json.message.storyReply.textSnippet, 'Harika bir akşam ✨');

    // 5. Blocked user cannot react or reply
    socialSvc.blockUser({ userId: a.id, targetId: c.id });
    const blkRx = await req(port, 'POST', `/api/v1/social/stories/${photoSt.story_id}/react`, { emoji: '😂' }, c.token);
    assert.equal(blkRx.status, 403);
    const blkRep = await req(port, 'POST', `/api/v1/social/stories/${photoSt.story_id}/reply`, { text: 'selam' }, c.token);
    assert.equal(blkRep.status, 403);

    // 6. Expired status returns 410 "Bu durum artık mevcut değil"
    photoSt.expires_at_ms = Date.now() - 1000;
    const expRep = await req(port, 'POST', `/api/v1/social/stories/${photoSt.story_id}/reply`, { text: 'geç kaldım' }, b.token);
    assert.equal(expRep.status, 410);

    // 7. Only owner can delete own status
    const delBad = await req(port, 'DELETE', `/api/v1/social/stories/${textSt.story_id}`, null, b.token);
    assert.equal(delBad.status, 403);
    const delOk = await req(port, 'DELETE', `/api/v1/social/stories/${textSt.story_id}`, null, a.token);
    assert.equal(delOk.status, 200);
  } finally {
    server.close();
  }
});
