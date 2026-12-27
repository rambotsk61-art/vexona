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

async function regLogin(port, email, username, displayName) {
  const r = await req(port, 'POST', '/api/v1/auth/register', { email, password: 'StrongPassword!123', username, displayName });
  assert.equal(r.status, 201);
  const l = await req(port, 'POST', '/api/v1/auth/login', { email, password: 'StrongPassword!123' });
  assert.equal(l.status, 200);
  return { id: r.json.userId, token: l.json.accessToken };
}

test('Social Ecosystem: photo-only enforcement, hashtags (posts+people), unique likes, threaded replies, meet requests & status viewers', async () => {
  const { server, socialSvc, usersById } = createVexonaSecurityServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    const a = await regLogin(port, 'eco_a@test.local', 'eco_a', 'Ali');
    const b = await regLogin(port, 'eco_b@test.local', 'eco_b', 'Berna');
    const c = await regLogin(port, 'eco_c@test.local', 'eco_c', 'Cem');
    Object.assign(usersById.get(a.id), { displayName: 'Ali', username: 'eco_a' });
    Object.assign(usersById.get(b.id), { displayName: 'Berna', username: 'eco_b' });
    Object.assign(usersById.get(c.id), { displayName: 'Cem', username: 'eco_c' });

    // Mutual follow A <-> B so follower-only posts are visible
    socialSvc.follow({ followerId: a.id, targetId: b.id });
    socialSvc.follow({ followerId: b.id, targetId: a.id });

    // 1. Reject video in post & status
    assert.throws(
      () => socialSvc.createPost({ userId: a.id, content: 'vid', mediaFiles: ['data:video/mp4;base64,AAAA'] }),
      err => err.code === 'video_not_supported'
    );
    assert.throws(
      () => socialSvc.setStatus({ userId: a.id, text: 'vid', mediaUrls: ['https://x/clip.mp4'] }),
      err => err.code === 'video_not_supported'
    );

    // 2. Photo + text + hashtags post & text-only post
    const post = socialSvc.createPost({
      userId: a.id,
      content: 'Bu akşam #PES ve #Football maçı var!',
      mediaFiles: ['assets/cat_futbol.jpg', 'assets/cat_okey.jpg'],
      visibility: 'followers',
    });
    assert.equal(post.post_type, 'mixed');
    assert.deepEqual(post.hashtags.sort(), ['football', 'pes']);

    const textOnly = socialSvc.createPost({ userId: a.id, content: 'Yalnızca yazı paylaşımı #Friendship' });
    assert.equal(textOnly.post_type, 'text');

    // 3. Hashtag interests + discovery (posts AND people)
    await req(port, 'PUT', '/api/v1/social/hashtags/me', { hashtags: ['PES', 'Gaming'] }, a.token);
    await req(port, 'PUT', '/api/v1/social/hashtags/me', { hashtags: ['PES', 'Music'] }, b.token);
    await req(port, 'PUT', '/api/v1/social/hashtags/me', { hashtags: ['PES'] }, c.token);

    const search = await req(port, 'GET', '/api/v1/social/hashtags/search?q=pes', null, b.token);
    assert.equal(search.status, 200);
    assert.ok(search.json.hashtags.some(h => h.tag === 'pes'));

    const explore = await req(port, 'GET', '/api/v1/social/hashtags/pes', null, b.token);
    assert.equal(explore.status, 200);
    assert.equal(explore.json.posts.length, 1);
    assert.ok(explore.json.users.some(u => u.id === a.id));
    assert.ok(explore.json.users.some(u => u.id === c.id));

    // 4. Unique like toggle + likers list
    const lk1 = await req(port, 'POST', `/api/v1/social/posts/${post.post_id}/like`, {}, b.token);
    assert.equal(lk1.status, 200);
    assert.equal(lk1.json.liked, true);
    assert.equal(lk1.json.likes, 1);

    const likers = await req(port, 'GET', `/api/v1/social/posts/${post.post_id}/likers`, null, a.token);
    assert.deepEqual(likers.json.likers, [b.id]);

    const lk2 = await req(port, 'POST', `/api/v1/social/posts/${post.post_id}/like`, {}, b.token);
    assert.equal(lk2.json.liked, false);
    assert.equal(lk2.json.likes, 0);

    // 5. Comments + replies + delete auth
    const cm = await req(port, 'POST', `/api/v1/social/posts/${post.post_id}/comments`, { text: 'Harika kare! 🔥' }, b.token);
    assert.equal(cm.status, 201);
    const rp = await req(port, 'POST', `/api/v1/social/posts/${post.post_id}/comments`, { text: 'Teşekkürler!', parentCommentId: cm.json.comment.comment_id }, a.token);
    assert.equal(rp.status, 201);
    assert.ok(socialSvc.getNotifications(b.id).some(n => n.type === 'COMMENT_REPLIED'));

    // C cannot delete B's comment
    const badDel = await req(port, 'DELETE', `/api/v1/social/posts/${post.post_id}/comments/${cm.json.comment.comment_id}`, null, c.token);
    assert.equal(badDel.status, 403);
    // B can delete own comment
    const okDel = await req(port, 'DELETE', `/api/v1/social/posts/${post.post_id}/comments/${cm.json.comment.comment_id}`, null, b.token);
    assert.equal(okDel.status, 200);

    // 6. Meet request: send, duplicate block, accept, mutual follow & notif
    const mr = await req(port, 'POST', '/api/v1/social/meet-requests', { toUserId: c.id, postId: post.post_id, message: 'Tanışalım!' }, a.token);
    assert.equal(mr.status, 201);
    const mrDup = await req(port, 'POST', '/api/v1/social/meet-requests', { toUserId: c.id }, a.token);
    assert.equal(mrDup.status, 409);

    const mrAcc = await req(port, 'POST', `/api/v1/social/meet-requests/${mr.json.request.id}/respond`, { action: 'accept' }, c.token);
    assert.equal(mrAcc.status, 200);
    assert.equal(mrAcc.json.request.status, 'accepted');
    assert.ok(socialSvc.isMutualFollow(a.id, c.id));
    assert.ok(socialSvc.getNotifications(a.id).some(n => n.type === 'MEET_REQUEST_ACCEPTED'));

    // Blocked user cannot send meet request or appear in hashtag discovery
    socialSvc.blockUser({ userId: b.id, targetId: c.id });
    const blkMeet = await req(port, 'POST', '/api/v1/social/meet-requests', { toUserId: b.id }, c.token);
    assert.equal(blkMeet.status, 403);
    const expBlk = await req(port, 'GET', '/api/v1/social/hashtags/pes', null, b.token);
    assert.ok(!expBlk.json.users.some(u => u.id === c.id));

    // 7. Enhanced multi-photo status + viewer tracking + delete
    const st = socialSvc.setStatus({ userId: a.id, text: 'Maç günü #Football', emoji: '⚽', mediaUrls: ['assets/cat_futbol.jpg'] });
    const vB = await req(port, 'POST', `/api/v1/social/statuses/${st.status_id}/view`, {}, b.token);
    assert.equal(vB.status, 200);
    assert.equal(vB.json.viewers, undefined); // non-owner cannot see viewer list
    const vA = await req(port, 'POST', `/api/v1/social/statuses/${st.status_id}/view`, {}, a.token);
    assert.deepEqual(vA.json.viewers, [b.id]);

    const delBad = await req(port, 'DELETE', `/api/v1/social/statuses/${st.status_id}`, null, b.token);
    assert.equal(delBad.status, 403);
    const delOk = await req(port, 'DELETE', `/api/v1/social/statuses/${st.status_id}`, null, a.token);
    assert.equal(delOk.status, 200);
  } finally {
    server.close();
  }
});
