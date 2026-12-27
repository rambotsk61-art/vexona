/**
 * LOBIYOGO — Follower-Only Social Feed, Stories, Statuses & Advanced Privacy Service
 *
 * Non-negotiable security rules enforced strictly on the backend:
 * 1. Main feed returns ONLY posts from self or actively followed users (never unfollowed users).
 * 2. Stories feed returns ONLY active (non-expired 24h) stories from self or followed, non-muted, authorized users.
 * 3. Effective visibility = most restrictive of (owner profile privacy, per-content visibility).
 * 4. Private profiles require approved follow requests before granting access.
 * 5. Blocked users cannot view, follow, like, or comment in either direction.
 * 6. Direct post/story links enforce the exact same authorization checks (403 forbidden).
 */

import crypto from 'node:crypto';

function httpError(status, code, message) {
  const err = new Error(message || code);
  err.status = status;
  err.code = code;
  return err;
}

const STORY_TTL_MS = 24 * 60 * 60 * 1000;
const VISIBILITY_LEVELS = new Set(['public', 'followers', 'mutual', 'close_friends', 'custom', 'only_me']);
const PROFILE_MODES = new Set(['public', 'followers_only', 'mutual_only', 'private']);

// Higher number = more restrictive
const RESTRICTIVENESS = {
  public: 0,
  followers: 1,
  followers_only: 1,
  private: 1,
  mutual: 2,
  mutual_only: 2,
  close_friends: 3,
  custom: 4,
  only_me: 5,
};

export class SocialFeedService {
  constructor() {
    this.follows = new Map();          // followerId -> Set<followingId>
    this.followers = new Map();        // followingId -> Set<followerId>
    this.followRequests = new Map();   // targetId -> Map<requesterId, { status, created_at, updated_at }>
    this.blocks = new Map();           // userId -> Set<blockedId>
    this.mutes = new Map();            // userId -> Map<mutedId, { mutePosts, muteStories, muteStatuses }>
    this.closeFriends = new Map();     // userId -> Set<friendId>
    this.privacy = new Map();          // userId -> { profileMode, postsVisibility, storiesVisibility, statusesVisibility, photosVisibility }
    this.posts = new Map();            // postId -> post
    this.stories = new Map();          // storyId -> story
    this.storyViewers = new Map();     // storyId -> Set<viewerId>
    this.statuses = new Map();         // statusId -> status
    this.interactions = [];            // { id, post_id, user_id, type, text, created_at }
    this.notifications = new Map();    // userId -> [{ id, type, text, ref_id, created_at }]
    this.postLikes = new Map();        // postId -> Set<userId>
    this.userHashtags = new Map();     // userId -> Set<normalizedTag>
    this.meetRequests = new Map();     // reqId -> { id, from_user_id, to_user_id, post_id, status, message, created_at, responded_at }
    this.statusViewers = new Map();    // statusId -> Set<viewerId>
  }

  static extractHashtags(text) {
    const raw = String(text || '');
    const out = new Set();
    const re = /#([a-zA-Z0-9_ğüşöçıİĞÜŞÖÇ]{2,32})/g;
    let m;
    while ((m = re.exec(raw)) !== null) {
      out.add(m[1].toLocaleLowerCase('tr-TR'));
    }
    return [...out];
  }

  static isVideoMediaRef(ref) {
    const s = String(ref || '').toLowerCase();
    return s.startsWith('data:video/') || /\.(mp4|mov|webm|mkv|avi|m4v)(\?|$)/.test(s);
  }

  _ensurePrivacy(userId) {
    let p = this.privacy.get(userId);
    if (!p) {
      p = {
        profileMode: 'public',
        postsVisibility: 'followers',
        storiesVisibility: 'followers',
        statusesVisibility: 'followers',
        photosVisibility: 'followers',
      };
      this.privacy.set(userId, p);
    }
    return p;
  }

  _notify(userId, type, text, refId = null, nowMs = Date.now()) {
    if (!userId) return;
    const list = this.notifications.get(userId) || [];
    list.unshift({ id: crypto.randomUUID(), type, text, ref_id: refId, created_at: new Date(nowMs).toISOString() });
    if (list.length > 100) list.pop();
    this.notifications.set(userId, list);
  }

  /* ---- Relationships ---- */

  isFollowing(followerId, targetId) {
    return Boolean(this.follows.get(followerId)?.has(targetId));
  }

  isMutualFollow(a, b) {
    return this.isFollowing(a, b) && this.isFollowing(b, a);
  }

  isBlockedEitherWay(a, b) {
    return Boolean(this.blocks.get(a)?.has(b) || this.blocks.get(b)?.has(a));
  }

  follow({ followerId, targetId, nowMs = Date.now() }) {
    if (!followerId || !targetId) throw httpError(400, 'invalid_users', 'Geçersiz kullanıcı.');
    if (followerId === targetId) throw httpError(400, 'cannot_follow_self', 'Kendinizi takip edemezsiniz.');
    if (this.isBlockedEitherWay(followerId, targetId)) {
      throw httpError(403, 'blocked', 'Engelleme nedeniyle bu işlem yapılamaz.');
    }
    if (this.isFollowing(followerId, targetId)) {
      return { ok: true, status: 'following', alreadyFollowing: true };
    }

    const targetPrivacy = this._ensurePrivacy(targetId);
    if (targetPrivacy.profileMode === 'private') {
      const reqs = this.followRequests.get(targetId) || new Map();
      const nowIso = new Date(nowMs).toISOString();
      reqs.set(followerId, { status: 'pending', created_at: nowIso, updated_at: nowIso });
      this.followRequests.set(targetId, reqs);
      this._notify(targetId, 'FOLLOW_REQUEST', 'Yeni bir takip isteğiniz var.', followerId, nowMs);
      return { ok: true, status: 'requested' };
    }

    this._addFollowEdge(followerId, targetId);
    this._notify(targetId, 'NEW_FOLLOWER', 'Yeni bir takipçiniz var.', followerId, nowMs);
    return { ok: true, status: 'following' };
  }

  _addFollowEdge(followerId, targetId) {
    const fSet = this.follows.get(followerId) || new Set();
    fSet.add(targetId);
    this.follows.set(followerId, fSet);
    const rSet = this.followers.get(targetId) || new Set();
    rSet.add(followerId);
    this.followers.set(targetId, rSet);
  }

  respondFollowRequest({ targetId, requesterId, accept, nowMs = Date.now() }) {
    const reqs = this.followRequests.get(targetId);
    const req = reqs?.get(requesterId);
    if (!req || req.status !== 'pending') throw httpError(404, 'request_not_found', 'Takip isteği bulunamadı.');
    req.status = accept ? 'accepted' : 'rejected';
    req.updated_at = new Date(nowMs).toISOString();
    if (accept) {
      this._addFollowEdge(requesterId, targetId);
      this._notify(requesterId, 'FOLLOW_ACCEPTED', 'Takip isteğiniz kabul edildi.', targetId, nowMs);
    }
    return { ok: true, status: req.status };
  }

  unfollow({ followerId, targetId }) {
    this.follows.get(followerId)?.delete(targetId);
    this.followers.get(targetId)?.delete(followerId);
    return { ok: true };
  }

  getFollowers(userId) {
    return [...(this.followers.get(userId) || new Set())];
  }

  getFollowing(userId) {
    return [...(this.follows.get(userId) || new Set())];
  }

  blockUser({ userId, targetId }) {
    if (!userId || !targetId || userId === targetId) throw httpError(400, 'invalid_target', 'Geçersiz kullanıcı.');
    const set = this.blocks.get(userId) || new Set();
    set.add(targetId);
    this.blocks.set(userId, set);
    this.unfollow({ followerId: userId, targetId });
    this.unfollow({ followerId: targetId, targetId: userId });
    return { ok: true };
  }

  unblockUser({ userId, targetId }) {
    this.blocks.get(userId)?.delete(targetId);
    return { ok: true };
  }

  muteUser({ userId, targetId, mutePosts = false, muteStories = false, muteStatuses = false }) {
    const map = this.mutes.get(userId) || new Map();
    map.set(targetId, { mutePosts: Boolean(mutePosts), muteStories: Boolean(muteStories), muteStatuses: Boolean(muteStatuses) });
    this.mutes.set(userId, map);
    return { ok: true, settings: map.get(targetId) };
  }

  isMuted(viewerId, ownerId, kind) {
    const m = this.mutes.get(viewerId)?.get(ownerId);
    if (!m) return false;
    if (kind === 'post') return m.mutePosts;
    if (kind === 'story') return m.muteStories;
    if (kind === 'status') return m.muteStatuses;
    return false;
  }

  setCloseFriends({ userId, friendIds = [] }) {
    const set = new Set((Array.isArray(friendIds) ? friendIds : []).filter(id => id && id !== userId));
    this.closeFriends.set(userId, set);
    return { ok: true, count: set.size };
  }

  /* ---- Privacy Settings & Effective Visibility Evaluator ---- */

  updatePrivacy({ userId, settings = {} }) {
    const cur = this._ensurePrivacy(userId);
    if (settings.profileMode && PROFILE_MODES.has(settings.profileMode)) cur.profileMode = settings.profileMode;
    for (const key of ['postsVisibility', 'storiesVisibility', 'statusesVisibility', 'photosVisibility']) {
      if (settings[key] && VISIBILITY_LEVELS.has(settings[key])) cur[key] = settings[key];
    }
    return { ok: true, privacy: { ...cur } };
  }

  getPrivacy(userId) {
    return { ...this._ensurePrivacy(userId) };
  }

  canViewContent({ viewerId, ownerId, itemVisibility = 'followers', contentType = 'post', allowedUserIds = [], deletedAt = null, expiresAtMs = null, nowMs = Date.now() }) {
    if (deletedAt) return false;
    if (expiresAtMs && nowMs >= expiresAtMs) return false;
    if (viewerId === ownerId) return true;
    if (!viewerId) return false;
    if (this.isBlockedEitherWay(viewerId, ownerId)) return false;

    const ownerPrivacy = this._ensurePrivacy(ownerId);
    const defaultForType = contentType === 'story' ? ownerPrivacy.storiesVisibility
      : contentType === 'status' ? ownerPrivacy.statusesVisibility
      : ownerPrivacy.postsVisibility;

    // Effective visibility = MOST RESTRICTIVE of (profileMode, type default, per-item visibility)
    const itemR = RESTRICTIVENESS[itemVisibility] ?? 1;
    const typeR = RESTRICTIVENESS[defaultForType] ?? 1;
    const profR = RESTRICTIVENESS[ownerPrivacy.profileMode] ?? 0;

    if (itemVisibility === 'only_me' || defaultForType === 'only_me') return false;
    if (itemVisibility === 'custom') {
      if (!Array.isArray(allowedUserIds) || !allowedUserIds.includes(viewerId)) return false;
    }
    if (itemVisibility === 'close_friends' || defaultForType === 'close_friends') {
      if (!this.closeFriends.get(ownerId)?.has(viewerId)) return false;
    }
    if (Math.max(itemR, typeR, profR) >= RESTRICTIVENESS.mutual) {
      if (!this.isMutualFollow(viewerId, ownerId)) return false;
    }
    if (ownerPrivacy.profileMode === 'private' || Math.max(itemR, typeR, profR) >= RESTRICTIVENESS.followers) {
      if (!this.isFollowing(viewerId, ownerId)) return false;
    }
    return true;
  }

  /* ---- Posts ---- */

  createPost({ userId, content = '', mediaFiles = [], postType = 'text', visibility = 'followers', allowedUserIds = [], hashtags = [], nowMs = Date.now() }) {
    if (!userId) throw httpError(401, 'auth_required', 'Giriş yapmanız gerekiyor.');
    if (!VISIBILITY_LEVELS.has(visibility)) throw httpError(400, 'invalid_visibility', 'Geçersiz gizlilik ayarı.');
    const cleanContent = String(content || '').trim().slice(0, 2000);
    const safeMedia = Array.isArray(mediaFiles) ? mediaFiles.slice(0, 10) : [];
    for (const m of safeMedia) {
      if (SocialFeedService.isVideoMediaRef(m)) {
        throw httpError(400, 'video_not_supported', 'Bu sistem yalnızca fotoğraf ve yazı paylaşımını destekler.');
      }
    }
    if (!cleanContent && safeMedia.length === 0) throw httpError(400, 'empty_post', 'Paylaşım boş olamaz.');

    const extracted = new Set(SocialFeedService.extractHashtags(cleanContent));
    if (Array.isArray(hashtags)) {
      for (const t of hashtags) {
        const clean = String(t || '').replace(/^#+/, '').trim().toLocaleLowerCase('tr-TR');
        if (clean.length >= 2 && clean.length <= 32) extracted.add(clean);
      }
    }
    const inferredType = safeMedia.length > 0 ? (cleanContent ? 'mixed' : 'photo') : (postType || 'text');

    const nowIso = new Date(nowMs).toISOString();
    const post = {
      post_id: crypto.randomUUID(),
      user_id: userId,
      content: cleanContent,
      media_files: safeMedia,
      post_type: inferredType,
      hashtags: [...extracted],
      visibility,
      allowed_user_ids: Array.isArray(allowedUserIds) ? [...new Set(allowedUserIds)] : [],
      created_at: nowIso,
      updated_at: nowIso,
      deleted_at: null,
      likes: 0,
      comments: [],
    };
    this.posts.set(post.post_id, post);
    this.postLikes.set(post.post_id, new Set());
    return post;
  }

  editPost({ userId, postId, content, visibility }) {
    const post = this.posts.get(postId);
    if (!post || post.deleted_at) throw httpError(404, 'post_not_found', 'Paylaşım bulunamadı.');
    if (post.user_id !== userId) throw httpError(403, 'forbidden', 'Başka kullanıcının paylaşımını düzenleyemezsiniz.');
    if (content !== undefined) {
      post.content = String(content || '').trim().slice(0, 2000);
      post.hashtags = SocialFeedService.extractHashtags(post.content);
    }
    if (visibility && VISIBILITY_LEVELS.has(visibility)) post.visibility = visibility;
    post.updated_at = new Date().toISOString();
    return post;
  }

  deletePost({ userId, postId }) {
    const post = this.posts.get(postId);
    if (!post || post.deleted_at) throw httpError(404, 'post_not_found', 'Paylaşım bulunamadı.');
    if (post.user_id !== userId) throw httpError(403, 'forbidden', 'Başka kullanıcının paylaşımını silemezsiniz.');
    post.deleted_at = new Date().toISOString();
    return { ok: true };
  }

  getPostById({ viewerId, postId, nowMs = Date.now() }) {
    const post = this.posts.get(postId);
    if (!post || post.deleted_at) throw httpError(404, 'post_not_found', 'Paylaşım bulunamadı.');
    const allowed = this.canViewContent({
      viewerId,
      ownerId: post.user_id,
      itemVisibility: post.visibility,
      contentType: 'post',
      allowedUserIds: post.allowed_user_ids,
      deletedAt: post.deleted_at,
      nowMs,
    });
    if (!allowed) throw httpError(403, 'forbidden', 'Bu paylaşıma erişim izniniz yok.');
    return post;
  }

  getFeed({ viewerId, nowMs = Date.now() }) {
    if (!viewerId) throw httpError(401, 'auth_required', 'Giriş yapmanız gerekiyor.');
    const following = this.follows.get(viewerId) || new Set();
    const out = [];
    for (const post of this.posts.values()) {
      if (post.deleted_at) continue;
      // STRICT RULE: ONLY self or actively followed users!
      if (post.user_id !== viewerId && !following.has(post.user_id)) continue;
      if (post.user_id !== viewerId && this.isMuted(viewerId, post.user_id, 'post')) continue;
      if (!this.canViewContent({
        viewerId,
        ownerId: post.user_id,
        itemVisibility: post.visibility,
        contentType: 'post',
        allowedUserIds: post.allowed_user_ids,
        deletedAt: post.deleted_at,
        nowMs,
      })) continue;
      out.push(post);
    }
    out.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
    return out;
  }

  interactPost({ viewerId, postId, type, text = '', nowMs = Date.now() }) {
    const post = this.getPostById({ viewerId, postId, nowMs }); // Enforces privacy & blocks!
    if (type !== 'like' && type !== 'comment') throw httpError(400, 'invalid_interaction', 'Geçersiz etkileşim.');
    const rec = {
      interaction_id: crypto.randomUUID(),
      post_id: postId,
      user_id: viewerId,
      interaction_type: type,
      text: type === 'comment' ? String(text || '').trim().slice(0, 500) : '',
      created_at: new Date(nowMs).toISOString(),
    };
    this.interactions.push(rec);
    if (type === 'like') {
      post.likes++;
      if (post.user_id !== viewerId) this._notify(post.user_id, 'POST_LIKED', 'Paylaşımınız beğenildi.', postId, nowMs);
    } else {
      post.comments.push({ user_id: viewerId, text: rec.text, created_at: rec.created_at });
      if (post.user_id !== viewerId) this._notify(post.user_id, 'POST_COMMENTED', 'Paylaşımınıza yorum yapıldı.', postId, nowMs);
    }
    return { ok: true, interaction: rec, post };
  }

  /* ---- Stories (24h TTL) ---- */

  createStory({ userId, mediaUrl = '', content = '', visibility = 'followers', allowedUserIds = [], nowMs = Date.now() }) {
    if (!userId) throw httpError(401, 'auth_required', 'Giriş yapmanız gerekiyor.');
    if (!VISIBILITY_LEVELS.has(visibility)) throw httpError(400, 'invalid_visibility', 'Geçersiz gizlilik ayarı.');
    if (mediaUrl && SocialFeedService.isVideoMediaRef(mediaUrl)) {
      throw httpError(400, 'video_not_supported', 'Durum sistemi yalnızca fotoğraf ve yazı destekler.');
    }
    const activeOwn = [...this.stories.values()].filter(s => s.user_id === userId && (s.highlighted || nowMs < s.expires_at_ms));
    if (activeOwn.length >= 10) {
      throw httpError(409, 'max_active_stories_reached', 'Aynı anda en fazla 10 aktif durum paylaşabilirsiniz.');
    }
    const story = {
      story_id: crypto.randomUUID(),
      user_id: userId,
      media_url: String(mediaUrl || ''),
      content: String(content || '').trim().slice(0, 500),
      visibility,
      allowed_user_ids: Array.isArray(allowedUserIds) ? [...new Set(allowedUserIds)] : [],
      highlighted: false,
      created_at: new Date(nowMs).toISOString(),
      expires_at_ms: nowMs + STORY_TTL_MS,
      expires_at: new Date(nowMs + STORY_TTL_MS).toISOString(),
    };
    this.stories.set(story.story_id, story);
    this.storyViewers.set(story.story_id, new Set());
    return story;
  }

  getGroupedStoriesFeed({ viewerId, nowMs = Date.now() }) {
    const visible = this.getStoriesFeed({ viewerId, nowMs });
    const byUser = new Map();
    for (const s of visible) {
      if (!byUser.has(s.user_id)) byUser.set(s.user_id, []);
      byUser.get(s.user_id).push(s);
    }
    const groups = [];
    for (const [userId, items] of byUser.entries()) {
      // Oldest -> newest inside a user's story reel
      const sorted = [...items].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
      const seenFlags = sorted.map(st => {
        if (userId === viewerId) return true;
        return Boolean(this.storyViewers.get(st.story_id)?.has(viewerId));
      });
      const hasUnseen = seenFlags.some(f => !f);
      groups.push({
        userId,
        stories: sorted,
        totalCount: sorted.length,
        hasUnseen,
        allSeen: !hasUnseen,
        latestAt: sorted[sorted.length - 1].created_at,
      });
    }
    // Own group first, then unseen before seen, then newest
    groups.sort((a, b) => {
      if (a.userId === viewerId && b.userId !== viewerId) return -1;
      if (b.userId === viewerId && a.userId !== viewerId) return 1;
      if (a.hasUnseen !== b.hasUnseen) return a.hasUnseen ? -1 : 1;
      return Date.parse(b.latestAt) - Date.parse(a.latestAt);
    });
    return groups;
  }

  getStoriesFeed({ viewerId, nowMs = Date.now() }) {
    if (!viewerId) throw httpError(401, 'auth_required', 'Giriş yapmanız gerekiyor.');
    const following = this.follows.get(viewerId) || new Set();
    const out = [];
    for (const s of this.stories.values()) {
      if (!s.highlighted && nowMs >= s.expires_at_ms) continue;
      if (s.user_id !== viewerId && !following.has(s.user_id)) continue;
      if (s.user_id !== viewerId && this.isMuted(viewerId, s.user_id, 'story')) continue;
      if (!this.canViewContent({
        viewerId,
        ownerId: s.user_id,
        itemVisibility: s.visibility,
        contentType: 'story',
        allowedUserIds: s.allowed_user_ids,
        expiresAtMs: s.highlighted ? null : s.expires_at_ms,
        nowMs,
      })) continue;
      out.push(s);
    }
    out.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
    return out;
  }

  viewStory({ viewerId, storyId, nowMs = Date.now() }) {
    const s = this.stories.get(storyId);
    if (!s) throw httpError(404, 'story_not_found', 'Hikâye bulunamadı.');
    if (!this.canViewContent({
      viewerId,
      ownerId: s.user_id,
      itemVisibility: s.visibility,
      contentType: 'story',
      allowedUserIds: s.allowed_user_ids,
      expiresAtMs: s.highlighted ? null : s.expires_at_ms,
      nowMs,
    })) {
      throw httpError(403, 'forbidden', 'Bu hikâyeyi görüntüleme izniniz yok.');
    }
    if (viewerId !== s.user_id) this.storyViewers.get(storyId)?.add(viewerId);
    return {
      ok: true,
      story: s,
      viewers: s.user_id === viewerId ? [...(this.storyViewers.get(storyId) || new Set())] : undefined,
    };
  }

  /* ---- Statuses ---- */

  setStatus({ userId, text, emoji = '', mediaUrl = '', mediaUrls = [], visibility = 'followers', allowedUserIds = [], hashtags = [], nowMs = Date.now() }) {
    if (!userId) throw httpError(401, 'auth_required', 'Giriş yapmanız gerekiyor.');
    if (!VISIBILITY_LEVELS.has(visibility)) throw httpError(400, 'invalid_visibility', 'Geçersiz gizlilik ayarı.');
    const imgs = Array.isArray(mediaUrls) && mediaUrls.length ? mediaUrls.slice(0, 6) : (mediaUrl ? [String(mediaUrl)] : []);
    for (const m of imgs) {
      if (SocialFeedService.isVideoMediaRef(m)) {
        throw httpError(400, 'video_not_supported', 'Durumlar yalnızca fotoğraf ve yazı destekler.');
      }
    }
    const cleanText = String(text || '').trim().slice(0, 180);
    const extracted = new Set(SocialFeedService.extractHashtags(cleanText));
    if (Array.isArray(hashtags)) {
      for (const t of hashtags) {
        const clean = String(t || '').replace(/^#+/, '').trim().toLocaleLowerCase('tr-TR');
        if (clean.length >= 2 && clean.length <= 32) extracted.add(clean);
      }
    }
    const st = {
      status_id: crypto.randomUUID(),
      user_id: userId,
      status_text: cleanText,
      emoji: String(emoji || '').slice(0, 8),
      media_url: imgs[0] || '',
      media_urls: imgs,
      hashtags: [...extracted],
      visibility,
      allowed_user_ids: Array.isArray(allowedUserIds) ? [...new Set(allowedUserIds)] : [],
      created_at: new Date(nowMs).toISOString(),
      updated_at: new Date(nowMs).toISOString(),
      expires_at_ms: nowMs + STORY_TTL_MS,
    };
    this.statuses.set(st.status_id, st);
    this.statusViewers.set(st.status_id, new Set());
    return st;
  }

  getVisibleStatuses({ viewerId, nowMs = Date.now() }) {
    const following = this.follows.get(viewerId) || new Set();
    const out = [];
    for (const st of this.statuses.values()) {
      if (nowMs >= st.expires_at_ms) continue;
      if (st.user_id !== viewerId && !following.has(st.user_id)) continue;
      if (st.user_id !== viewerId && this.isMuted(viewerId, st.user_id, 'status')) continue;
      if (!this.canViewContent({
        viewerId,
        ownerId: st.user_id,
        itemVisibility: st.visibility,
        contentType: 'status',
        allowedUserIds: st.allowed_user_ids,
        expiresAtMs: st.expires_at_ms,
        nowMs,
      })) continue;
      out.push(st);
    }
    return out.sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at));
  }

  /* ---- Unique Likes ---- */

  toggleLike({ viewerId, postId, nowMs = Date.now() }) {
    const post = this.getPostById({ viewerId, postId, nowMs });
    if (!this.postLikes.has(postId)) this.postLikes.set(postId, new Set());
    const set = this.postLikes.get(postId);
    let liked;
    if (set.has(viewerId)) {
      set.delete(viewerId);
      liked = false;
    } else {
      set.add(viewerId);
      liked = true;
      if (post.user_id !== viewerId) {
        this._notify(post.user_id, 'POST_LIKED', 'Paylaşımınız beğenildi.', postId, nowMs);
      }
    }
    post.likes = set.size;
    return { ok: true, liked, likes: post.likes, postId };
  }

  getPostLikers({ viewerId, postId, nowMs = Date.now() }) {
    this.getPostById({ viewerId, postId, nowMs });
    const set = this.postLikes.get(postId) || new Set();
    return [...set].filter(uid => !this.isBlockedEitherWay(viewerId, uid));
  }

  /* ---- Comments & Replies ---- */

  addComment({ viewerId, postId, text, parentCommentId = null, nowMs = Date.now() }) {
    const post = this.getPostById({ viewerId, postId, nowMs });
    const cleanText = String(text || '').trim().slice(0, 500);
    if (!cleanText) throw httpError(400, 'empty_comment', 'Yorum boş olamaz.');
    let parentOwnerId = null;
    if (parentCommentId) {
      const parent = post.comments.find(c => c.comment_id === parentCommentId);
      if (!parent) throw httpError(404, 'parent_comment_not_found', 'Cevap verilen yorum bulunamadı.');
      parentOwnerId = parent.user_id;
    }
    const comment = {
      comment_id: crypto.randomUUID(),
      user_id: viewerId,
      text: cleanText,
      parent_comment_id: parentCommentId || null,
      created_at: new Date(nowMs).toISOString(),
    };
    post.comments.push(comment);
    if (post.user_id !== viewerId) {
      this._notify(post.user_id, 'POST_COMMENTED', 'Paylaşımınıza yorum yapıldı.', postId, nowMs);
    }
    if (parentOwnerId && parentOwnerId !== viewerId && parentOwnerId !== post.user_id) {
      this._notify(parentOwnerId, 'COMMENT_REPLIED', 'Yorumunuza cevap verildi.', postId, nowMs);
    }
    return { ok: true, comment, commentCount: post.comments.length };
  }

  deleteComment({ viewerId, postId, commentId }) {
    const post = this.posts.get(postId);
    if (!post || post.deleted_at) throw httpError(404, 'post_not_found', 'Paylaşım bulunamadı.');
    const idx = post.comments.findIndex(c => c.comment_id === commentId);
    if (idx < 0) throw httpError(404, 'comment_not_found', 'Yorum bulunamadı.');
    const target = post.comments[idx];
    if (target.user_id !== viewerId && post.user_id !== viewerId) {
      throw httpError(403, 'forbidden', 'Bu yorumu silme yetkiniz yok.');
    }
    post.comments.splice(idx, 1);
    return { ok: true, commentCount: post.comments.length };
  }

  /* ---- Hashtag Discovery (Posts + People) ---- */

  setUserHashtags({ userId, hashtags = [] }) {
    if (!userId) throw httpError(401, 'auth_required', 'Giriş yapmanız gerekiyor.');
    const set = new Set();
    for (const t of (Array.isArray(hashtags) ? hashtags : [])) {
      const clean = String(t || '').replace(/^#+/, '').trim().toLocaleLowerCase('tr-TR');
      if (clean.length >= 2 && clean.length <= 32) set.add(clean);
      if (set.size >= 20) break;
    }
    this.userHashtags.set(userId, set);
    return { ok: true, hashtags: [...set] };
  }

  getUserHashtags(userId) {
    return [...(this.userHashtags.get(userId) || new Set())];
  }

  searchHashtags({ query = '' } = {}) {
    const q = String(query || '').replace(/^#+/, '').trim().toLocaleLowerCase('tr-TR');
    const counts = new Map();
    for (const p of this.posts.values()) {
      if (p.deleted_at) continue;
      for (const tag of (p.hashtags || [])) {
        if (!counts.has(tag)) counts.set(tag, { tag, postCount: 0, userCount: 0 });
        counts.get(tag).postCount++;
      }
    }
    for (const set of this.userHashtags.values()) {
      for (const tag of set) {
        if (!counts.has(tag)) counts.set(tag, { tag, postCount: 0, userCount: 0 });
        counts.get(tag).userCount++;
      }
    }
    let list = [...counts.values()];
    if (q) list = list.filter(x => x.tag.includes(q));
    list.sort((a, b) => (b.postCount + b.userCount) - (a.postCount + a.userCount));
    return list.slice(0, 30);
  }

  exploreHashtag({ viewerId, tag, usersById = new Map(), nowMs = Date.now() }) {
    const clean = String(tag || '').replace(/^#+/, '').trim().toLocaleLowerCase('tr-TR');
    if (!clean) throw httpError(400, 'invalid_hashtag', 'Geçersiz hashtag.');

    const posts = [];
    for (const p of this.posts.values()) {
      if (p.deleted_at) continue;
      if (!(p.hashtags || []).includes(clean)) continue;
      if (this.isBlockedEitherWay(viewerId, p.user_id)) continue;
      if (!this.canViewContent({
        viewerId,
        ownerId: p.user_id,
        itemVisibility: p.visibility,
        contentType: 'post',
        allowedUserIds: p.allowed_user_ids,
        deletedAt: p.deleted_at,
        nowMs,
      })) continue;
      posts.push(p);
    }
    posts.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));

    const userIds = new Set();
    for (const [uid, set] of this.userHashtags.entries()) {
      if (set.has(clean)) userIds.add(uid);
    }
    for (const p of posts) {
      userIds.add(p.user_id);
    }

    const viewerTags = this.userHashtags.get(viewerId) || new Set();
    const users = [];
    for (const uid of userIds) {
      if (uid === viewerId) continue;
      if (this.isBlockedEitherWay(viewerId, uid)) continue;
      const u = usersById.get(uid);
      if (!u) continue;
      const uTags = [...(this.userHashtags.get(uid) || new Set())];
      const commonHashtags = uTags.filter(t => viewerTags.has(t));
      users.push({
        id: u.id,
        name: u.displayName || u.name || u.username || 'Kullanıcı',
        username: u.username || '',
        bio: u.bio || '',
        hashtags: uTags,
        commonHashtags,
      });
    }
    return { tag: clean, posts, users };
  }

  /* ---- Meet Requests (Post -> Meet -> Message) ---- */

  sendMeetRequest({ fromUserId, toUserId, postId = null, message = '', nowMs = Date.now() }) {
    if (!fromUserId || !toUserId) throw httpError(400, 'invalid_users', 'Geçersiz kullanıcı.');
    if (fromUserId === toUserId) throw httpError(400, 'cannot_meet_self', 'Kendinize tanışma isteği gönderemezsiniz.');
    if (this.isBlockedEitherWay(fromUserId, toUserId)) {
      throw httpError(403, 'blocked', 'Engellenen kullanıcıya tanışma isteği gönderilemez.');
    }
    for (const r of this.meetRequests.values()) {
      if (r.from_user_id === fromUserId && r.to_user_id === toUserId && (r.status === 'pending' || r.status === 'accepted')) {
        throw httpError(409, 'duplicate_meet_request', 'Bu kullanıcıya zaten bir tanışma isteğiniz bulunuyor.');
      }
    }
    const req = {
      id: `meet_${crypto.randomUUID()}`,
      from_user_id: fromUserId,
      to_user_id: toUserId,
      post_id: postId || null,
      message: String(message || 'Merhaba! Paylaşımını gördüm, tanışmak isterim.').trim().slice(0, 240),
      status: 'pending',
      created_at: new Date(nowMs).toISOString(),
      responded_at: null,
    };
    this.meetRequests.set(req.id, req);
    this._notify(toUserId, 'MEET_REQUEST', 'Yeni bir tanışma isteğiniz var!', req.id, nowMs);
    return req;
  }

  respondMeetRequest({ userId, requestId, action, nowMs = Date.now() }) {
    const req = this.meetRequests.get(requestId);
    if (!req) throw httpError(404, 'meet_request_not_found', 'Tanışma isteği bulunamadı.');
    if (req.to_user_id !== userId) throw httpError(403, 'forbidden', 'Bu isteğe yalnızca alıcı yanıt verebilir.');
    if (req.status !== 'pending') throw httpError(409, 'already_responded', 'Bu istek zaten yanıtlandı.');
    if (this.isBlockedEitherWay(req.from_user_id, req.to_user_id)) {
      req.status = 'rejected';
      throw httpError(403, 'blocked', 'Engelleme nedeniyle bu işlem yapılamaz.');
    }
    const act = String(action || '').toLowerCase();
    if (act !== 'accept' && act !== 'reject') throw httpError(400, 'invalid_action', 'Geçersiz işlem.');
    req.responded_at = new Date(nowMs).toISOString();
    req.status = act === 'accept' ? 'accepted' : 'rejected';
    if (act === 'accept') {
      this._addFollowEdge(req.from_user_id, req.to_user_id);
      this._addFollowEdge(req.to_user_id, req.from_user_id);
      this._notify(req.from_user_id, 'MEET_REQUEST_ACCEPTED', 'Tanışma isteğiniz kabul edildi! Artık mesajlaşabilirsiniz.', req.id, nowMs);
    }
    return { ok: true, request: req };
  }

  listMeetRequests(userId, box = 'all') {
    const out = [];
    for (const r of this.meetRequests.values()) {
      if (box === 'incoming' && r.to_user_id !== userId) continue;
      if (box === 'outgoing' && r.from_user_id !== userId) continue;
      if (box === 'all' && r.to_user_id !== userId && r.from_user_id !== userId) continue;
      const other = r.from_user_id === userId ? r.to_user_id : r.from_user_id;
      if (this.isBlockedEitherWay(userId, other)) continue;
      out.push(r);
    }
    return out.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  }

  /* ---- Enhanced Status Delete & View Tracking ---- */

  deleteStatus({ userId, statusId }) {
    const st = this.statuses.get(statusId);
    if (!st) throw httpError(404, 'status_not_found', 'Durum bulunamadı.');
    if (st.user_id !== userId) throw httpError(403, 'forbidden', 'Başka kullanıcının durumunu silemezsiniz.');
    this.statuses.delete(statusId);
    this.statusViewers.delete(statusId);
    return { ok: true };
  }

  viewStatus({ viewerId, statusId, nowMs = Date.now() }) {
    const st = this.statuses.get(statusId);
    if (!st) throw httpError(404, 'status_not_found', 'Durum bulunamadı.');
    if (!this.canViewContent({
      viewerId,
      ownerId: st.user_id,
      itemVisibility: st.visibility,
      contentType: 'status',
      allowedUserIds: st.allowed_user_ids,
      expiresAtMs: st.expires_at_ms,
      nowMs,
    })) {
      throw httpError(403, 'forbidden', 'Bu durumu görüntüleme izniniz yok.');
    }
    if (!this.statusViewers.has(statusId)) this.statusViewers.set(statusId, new Set());
    if (viewerId !== st.user_id) this.statusViewers.get(statusId).add(viewerId);
    return {
      ok: true,
      status: st,
      viewers: st.user_id === viewerId ? [...this.statusViewers.get(statusId)] : undefined,
    };
  }

  deleteStory({ userId, storyId }) {
    const s = this.stories.get(storyId);
    if (!s) throw httpError(404, 'story_not_found', 'Durum bulunamadı.');
    if (s.user_id !== userId) throw httpError(403, 'forbidden', 'Başka kullanıcının durumunu silemezsiniz.');
    this.stories.delete(storyId);
    this.storyViewers.delete(storyId);
    return { ok: true };
  }

  reactToStory({ viewerId, storyId, emoji, nowMs = Date.now() }) {
    const s = this.stories.get(storyId);
    if (!s) throw httpError(404, 'story_not_found', 'Bu durum artık mevcut değil.');
    if (!s.highlighted && nowMs >= s.expires_at_ms) {
      throw httpError(410, 'story_expired', 'Bu durum artık mevcut değil.');
    }
    if (this.isBlockedEitherWay(viewerId, s.user_id)) {
      throw httpError(403, 'blocked', 'Engellenen kullanıcının durumuna tepki verilemez.');
    }
    if (!this.canViewContent({
      viewerId,
      ownerId: s.user_id,
      itemVisibility: s.visibility,
      contentType: 'story',
      allowedUserIds: s.allowed_user_ids,
      expiresAtMs: s.highlighted ? null : s.expires_at_ms,
      nowMs,
    })) {
      throw httpError(403, 'forbidden', 'Bu duruma tepki verme izniniz yok.');
    }
    const cleanEmoji = String(emoji || '').trim().slice(0, 8);
    if (!cleanEmoji) throw httpError(400, 'invalid_emoji', 'Geçersiz emoji.');
    if (s.user_id !== viewerId) {
      this._notify(s.user_id, 'STORY_REACTION', `Durumunuza ${cleanEmoji} tepkisi verildi.`, storyId, nowMs);
    }
    return { ok: true, storyId, emoji: cleanEmoji, ownerId: s.user_id };
  }

  replyToStory({ viewerId, storyId, text, nowMs = Date.now() }) {
    const s = this.stories.get(storyId);
    if (!s) throw httpError(404, 'story_not_found', 'Bu durum artık mevcut değil.');
    if (!s.highlighted && nowMs >= s.expires_at_ms) {
      throw httpError(410, 'story_expired', 'Bu durum artık mevcut değil.');
    }
    if (this.isBlockedEitherWay(viewerId, s.user_id)) {
      throw httpError(403, 'blocked', 'Engellenen kullanıcıya mesaj gönderilemez.');
    }
    if (!this.canViewContent({
      viewerId,
      ownerId: s.user_id,
      itemVisibility: s.visibility,
      contentType: 'story',
      allowedUserIds: s.allowed_user_ids,
      expiresAtMs: s.highlighted ? null : s.expires_at_ms,
      nowMs,
    })) {
      throw httpError(403, 'forbidden', 'Bu duruma yanıt verme izniniz yok.');
    }
    const cleanText = String(text || '').trim().slice(0, 1000);
    if (!cleanText) throw httpError(400, 'empty_reply', 'Mesaj boş olamaz.');
    const dmMessage = {
      id: `dm_sr_${crypto.randomUUID()}`,
      type: 'story_reply',
      fromUserId: viewerId,
      toUserId: s.user_id,
      text: cleanText,
      createdAt: new Date(nowMs).toISOString(),
      storyReply: {
        storyId: s.story_id,
        ownerId: s.user_id,
        isPhoto: Boolean(s.media_url),
        img: s.media_url || '',
        textSnippet: String(s.content || '').slice(0, 120),
        expiresAtMs: s.expires_at_ms,
      },
    };
    if (s.user_id !== viewerId) {
      this._notify(s.user_id, 'STORY_DM_REPLY', 'Durumunuza yeni bir mesaj yanıtı geldi.', storyId, nowMs);
    }
    return { ok: true, message: dmMessage };
  }

  getNotifications(userId) {
    return this.notifications.get(userId) || [];
  }

  getAdminStats() {
    const allPosts = [...this.posts.values()];
    return {
      totalPosts: allPosts.length,
      deletedPosts: allPosts.filter(p => Boolean(p.deleted_at)).length,
      totalStories: this.stories.size,
      totalStatuses: this.statuses.size,
    };
  }
}
