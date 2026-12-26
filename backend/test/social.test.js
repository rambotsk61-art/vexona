import test from 'node:test';
import assert from 'node:assert/strict';
import { createVexonaSecurityServer } from '../src/server.js';
import { SocialFeedService } from '../src/social/service.js';

async function startTestServer() {
  const ctx = createVexonaSecurityServer();
  await new Promise(resolve => ctx.server.listen(0, '127.0.0.1', resolve));
  const { port } = ctx.server.address();
  return { ...ctx, base: `http://127.0.0.1:${port}` };
}

test('Follower-only feed, one-way vs mutual privacy, private profile requests, 24h stories, close friends, custom lists, mutes, blocks & direct link auth', () => {
  const svc = new SocialFeedService();
  const t0 = Date.UTC(2026, 11, 26, 12, 0, 0);

  // 1 & 2. A follows B -> A sees B's posts; C does NOT follow B -> C sees nothing!
  svc.follow({ followerId: 'A', targetId: 'B', nowMs: t0 });
  const bPost = svc.createPost({ userId: 'B', content: 'Merhaba takipçiler!', visibility: 'followers', nowMs: t0 });
  assert.equal(svc.getFeed({ viewerId: 'A', nowMs: t0 }).length, 1);
  assert.equal(svc.getFeed({ viewerId: 'C', nowMs: t0 }).length, 0);

  // 3. A follows B, B does NOT follow A -> A's mutual-only post is HIDDEN from B!
  const aMutual = svc.createPost({ userId: 'A', content: 'Sadece karşılıklı!', visibility: 'mutual', nowMs: t0 });
  assert.throws(() => svc.getPostById({ viewerId: 'B', postId: aMutual.post_id, nowMs: t0 }), err => err.status === 403);

  // B follows A back -> now mutual post is visible!
  svc.follow({ followerId: 'B', targetId: 'A', nowMs: t0 });
  assert.equal(svc.getPostById({ viewerId: 'B', postId: aMutual.post_id, nowMs: t0 }).post_id, aMutual.post_id);

  // 5. Private profile requires follow request approval
  svc.updatePrivacy({ userId: 'P', settings: { profileMode: 'private' } });
  const pPost = svc.createPost({ userId: 'P', content: 'Gizli gönderi', visibility: 'public', nowMs: t0 }); // Even 'public' CANNOT override private profile!
  const reqRes = svc.follow({ followerId: 'A', targetId: 'P', nowMs: t0 });
  assert.equal(reqRes.status, 'requested');
  assert.equal(svc.getFeed({ viewerId: 'A', nowMs: t0 }).some(x => x.post_id === pPost.post_id), false);
  assert.throws(() => svc.getPostById({ viewerId: 'A', postId: pPost.post_id, nowMs: t0 }), err => err.status === 403);
  svc.respondFollowRequest({ targetId: 'P', requesterId: 'A', accept: true, nowMs: t0 });
  assert.equal(svc.getFeed({ viewerId: 'A', nowMs: t0 }).some(x => x.post_id === pPost.post_id), true);

  // 6, 7 & 8. Stories: unfollowed blocked, 24h expiry enforced, close friends restricted
  svc.setCloseFriends({ userId: 'B', friendIds: ['A'] });
  const sAll = svc.createStory({ userId: 'B', content: 'Günlük hikâye', visibility: 'followers', nowMs: t0 });
  const sCf = svc.createStory({ userId: 'B', content: 'Yakın arkadaşlar!', visibility: 'close_friends', nowMs: t0 });
  assert.equal(svc.getStoriesFeed({ viewerId: 'A', nowMs: t0 }).length, 2);
  assert.equal(svc.getStoriesFeed({ viewerId: 'C', nowMs: t0 }).length, 0);
  svc.follow({ followerId: 'D', targetId: 'B', nowMs: t0 });
  assert.equal(svc.getStoriesFeed({ viewerId: 'D', nowMs: t0 }).some(x => x.story_id === sCf.story_id), false);

  // After 24h -> stories expired!
  assert.equal(svc.getStoriesFeed({ viewerId: 'A', nowMs: t0 + 25 * 3600 * 1000 }).length, 0);

  // 9. Custom visibility list
  const customPost = svc.createPost({ userId: 'B', content: 'Özel liste', visibility: 'custom', allowedUserIds: ['A'], nowMs: t0 });
  assert.equal(svc.getPostById({ viewerId: 'A', postId: customPost.post_id, nowMs: t0 }).post_id, customPost.post_id);
  assert.throws(() => svc.getPostById({ viewerId: 'D', postId: customPost.post_id, nowMs: t0 }), err => err.status === 403);

  // 10. Status independent privacy
  svc.setStatus({ userId: 'B', text: 'Oyun oynuyorum', emoji: '🎮', visibility: 'mutual', nowMs: t0 });
  assert.equal(svc.getVisibleStatuses({ viewerId: 'A', nowMs: t0 }).length, 1);
  assert.equal(svc.getVisibleStatuses({ viewerId: 'D', nowMs: t0 }).length, 0);

  // 13. Edit & delete post (owner only)
  assert.throws(() => svc.editPost({ userId: 'A', postId: bPost.post_id, content: 'hack' }), err => err.status === 403);
  svc.editPost({ userId: 'B', postId: bPost.post_id, content: 'Güncellendi!' });
  assert.equal(svc.getPostById({ viewerId: 'A', postId: bPost.post_id, nowMs: t0 }).content, 'Güncellendi!');

  // 14 & 15. Mute posts & stories without unfollowing
  svc.muteUser({ userId: 'A', targetId: 'B', mutePosts: true, muteStories: true });
  assert.equal(svc.getFeed({ viewerId: 'A', nowMs: t0 }).some(x => x.user_id === 'B'), false);
  assert.equal(svc.getStoriesFeed({ viewerId: 'A', nowMs: t0 }).some(x => x.user_id === 'B'), false);
  assert.equal(svc.isFollowing('A', 'B'), true);

  // 16 & 17. Block prevents all access & direct links return 403
  svc.blockUser({ userId: 'B', targetId: 'D' });
  assert.throws(() => svc.getPostById({ viewerId: 'D', postId: bPost.post_id, nowMs: t0 }), err => err.status === 403);

  // 19. Changing privacy applies immediately on next request
  svc.updatePrivacy({ userId: 'B', settings: { postsVisibility: 'only_me' } });
  assert.throws(() => svc.getPostById({ viewerId: 'A', postId: bPost.post_id, nowMs: t0 }), err => err.status === 403);

  // 20. Likes, comments & notifications
  svc.updatePrivacy({ userId: 'B', settings: { postsVisibility: 'followers' } });
  svc.muteUser({ userId: 'A', targetId: 'B', mutePosts: false, muteStories: false });
  svc.interactPost({ viewerId: 'A', postId: bPost.post_id, type: 'like', nowMs: t0 });
  svc.interactPost({ viewerId: 'A', postId: bPost.post_id, type: 'comment', text: 'Harika!', nowMs: t0 });
  assert.ok(svc.getNotifications('B').length >= 2);
});
