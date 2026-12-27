import crypto from 'node:crypto';

export const SOCIAL_GAMES = [
  { id: 'pubg', name: 'PUBG', icon: '🪂', categoryId: 'battle_royale', color: '#f59e0b' },
  { id: 'minecraft', name: 'Minecraft', icon: '🧱', categoryId: 'strategy_arena', color: '#10b981' },
  { id: 'mlbb', name: 'Mobile Legends', icon: '⚔️', categoryId: 'moba', color: '#8b5cf6' },
  { id: 'lol', name: 'League of Legends', icon: '🛡️', categoryId: 'moba', color: '#06b6d4' },
  { id: 'valorant', name: 'Valorant', icon: '🎯', categoryId: 'battle_royale', color: '#f43f5e' },
  { id: 'chess', name: 'Satranç', icon: '♟️', categoryId: 'chess', color: '#cbd5e1' },
  { id: 'okey', name: 'Okey', icon: '🀄', categoryId: 'okey', color: '#ec4899' },
  { id: 'koylu_vampir', name: 'Köylü Vampir', icon: '🐺', categoryId: 'social_deduction', color: '#a855f7' },
  { id: 'gta', name: 'GTA V', icon: '🚗', categoryId: 'battle_royale', color: '#22c55e' },
  { id: 'fc', name: 'EA FC', icon: '⚽', categoryId: 'strategy_arena', color: '#38bdf8' },
  { id: 'genshin', name: 'Genshin Impact', icon: '✨', categoryId: 'moba', color: '#f472b6' },
  { id: 'among_us', name: 'Among Us', icon: '🚀', categoryId: 'social_deduction', color: '#ef4444' },
];

export const SOCIAL_INTERESTS = [
  { id: 'gece_sohbeti', name: 'Gece Sohbeti', icon: '🌙' },
  { id: 'muzik', name: 'Müzik & Chill', icon: '🎧' },
  { id: 'arkadaslik', name: 'Arkadaşlık', icon: '🤝' },
  { id: 'mizah', name: 'Mizah & Eğlence', icon: '😄' },
  { id: 'yayin', name: 'Yayın & İçerik', icon: '🎙️' },
  { id: 'hikaye', name: 'Hikâye & RP', icon: '📖' },
  { id: 'strateji', name: 'Strateji Sohbeti', icon: '🧠' },
  { id: 'etkinlik', name: 'Topluluk Etkinliği', icon: '🎉' },
];

export const DISCOVER_CATEGORIES = [
  { id: 'recommended', name: 'Senin İçin Önerilenler', icon: '✨' },
  { id: 'same_games', name: 'Aynı Oyunları Sevenler', icon: '🎮' },
  { id: 'same_rooms', name: 'Aynı Sohbet Odalarında Buluşanlar', icon: '🎙️' },
  { id: 'mutual_friends', name: 'Ortak Arkadaşlar', icon: '🤝' },
  { id: 'new_members', name: 'Yeni Katılanlar', icon: '🌟' },
  { id: 'active_members', name: 'Aktif Topluluk Üyeleri', icon: '🔥' },
  { id: 'random', name: 'Rastgele Keşfet', icon: '🎲' },
];

const COMPATIBILITY_WEIGHTS = {
  games: 0.35,
  rooms: 0.25,
  mutualFriends: 0.15,
  interests: 0.15,
  activity: 0.10,
};

const MAX_INVITES_PER_MINUTE = 8;
const INVITE_TTL_MS = 24 * 60 * 60 * 1000;

export class DiscoverSocialService {
  constructor({ usersById, socialSvc, roomSvc, pushNotification, audit } = {}) {
    this.usersById = usersById || new Map();
    this.socialSvc = socialSvc || null;
    this.roomSvc = roomSvc || null;
    this.pushNotification = pushNotification || (() => {});
    this.audit = audit || null;

    /** @type {Map<string, { games: Set<string>, interests: Set<string>, roomIds: Set<string>, activityScore: number, updatedAt: string }>} */
    this.prefs = new Map();
    /** @type {Map<string, object>} */
    this.invites = new Map();
    /** @type {Map<string, number[]>} */
    this.inviteRateLog = new Map();
    this.validGameIds = new Set(SOCIAL_GAMES.map(g => g.id));
    this.validInterestIds = new Set(SOCIAL_INTERESTS.map(i => i.id));
  }

  _ensurePrefs(userId) {
    if (!this.prefs.has(userId)) {
      this.prefs.set(userId, {
        games: new Set(),
        interests: new Set(),
        roomIds: new Set(),
        activityScore: 0,
        updatedAt: new Date().toISOString(),
      });
    }
    return this.prefs.get(userId);
  }

  getGame(gameId) {
    return SOCIAL_GAMES.find(g => g.id === gameId) || null;
  }

  getCatalog() {
    return {
      games: SOCIAL_GAMES,
      interests: SOCIAL_INTERESTS,
      categories: DISCOVER_CATEGORIES,
      weights: COMPATIBILITY_WEIGHTS,
    };
  }

  setPreferences(userId, { games, interests, roomIds, activityScore } = {}) {
    const p = this._ensurePrefs(userId);
    if (Array.isArray(games)) {
      p.games = new Set(
        games.map(g => String(g).trim().toLowerCase()).filter(g => this.validGameIds.has(g)).slice(0, 12)
      );
    }
    if (Array.isArray(interests)) {
      p.interests = new Set(
        interests.map(i => String(i).trim().toLowerCase()).filter(i => this.validInterestIds.has(i)).slice(0, 10)
      );
    }
    if (Array.isArray(roomIds)) {
      for (const r of roomIds) {
        const clean = String(r || '').trim();
        if (clean) p.roomIds.add(clean);
      }
    }
    if (typeof activityScore === 'number' && Number.isFinite(activityScore)) {
      p.activityScore = Math.max(0, Math.min(100, Math.round(activityScore)));
    }
    p.updatedAt = new Date().toISOString();
    return this.getPreferences(userId);
  }

  recordRoomVisit(userId, roomId) {
    if (!userId || !roomId) return;
    const p = this._ensurePrefs(userId);
    p.roomIds.add(String(roomId));
    p.activityScore = Math.min(100, p.activityScore + 5);
    p.updatedAt = new Date().toISOString();
  }

  getPreferences(userId) {
    const p = this._ensurePrefs(userId);
    return {
      userId,
      games: [...p.games],
      interests: [...p.interests],
      roomIds: [...p.roomIds],
      activityScore: p.activityScore,
      updatedAt: p.updatedAt,
    };
  }

  _isBlockedEitherWay(a, b) {
    if (!a || !b || !this.socialSvc) return false;
    if (typeof this.socialSvc.isBlockedEitherWay === 'function') {
      return Boolean(this.socialSvc.isBlockedEitherWay(a, b));
    }
    return Boolean(this.socialSvc.isBlocked?.(a, b));
  }

  _getFollowersSet(userId) {
    if (!this.socialSvc || !this.socialSvc.follows) return new Set();
    const out = new Set();
    for (const [follower, targets] of this.socialSvc.follows.entries()) {
      if (targets.has(userId)) out.add(follower);
    }
    return out;
  }

  _getFollowingSet(userId) {
    if (!this.socialSvc || !this.socialSvc.follows) return new Set();
    return new Set(this.socialSvc.follows.get(userId) || []);
  }

  _getMutualFriendIds(aId, bId) {
    const aFollowing = this._getFollowingSet(aId);
    const bFollowing = this._getFollowingSet(bId);
    const aFollowers = this._getFollowersSet(aId);
    const bFollowers = this._getFollowersSet(bId);
    const aFriends = new Set([...aFollowing].filter(id => aFollowers.has(id) || true));
    const bFriends = new Set([...bFollowing].filter(id => bFollowers.has(id) || true));
    const mutual = [];
    for (const id of aFriends) {
      if (id !== aId && id !== bId && bFriends.has(id) && !this._isBlockedEitherWay(aId, id)) {
        mutual.push(id);
      }
    }
    return mutual;
  }

  /**
   * Computes honest social compatibility between viewer and target.
   * Never fabricates or randomizes scores when data is insufficient.
   */
  computeCompatibility(viewerId, targetId) {
    if (!viewerId || !targetId || viewerId === targetId) {
      return { compatible: false, percent: null, reasonText: '', commonGames: [], commonRooms: [], mutualFriendIds: [], commonInterests: [], breakdown: null };
    }
    const vp = this._ensurePrefs(viewerId);
    const tp = this._ensurePrefs(targetId);

    const commonGames = [...vp.games].filter(g => tp.games.has(g));
    const commonRooms = [...vp.roomIds].filter(r => tp.roomIds.has(r));
    const commonInterests = [...vp.interests].filter(i => tp.interests.has(i));
    const mutualFriendIds = this._getMutualFriendIds(viewerId, targetId);

    // Count how many real profile signals exist
    const hasEnoughData =
      (vp.games.size > 0 && tp.games.size > 0) ||
      (vp.interests.size > 0 && tp.interests.size > 0) ||
      commonRooms.length > 0 ||
      mutualFriendIds.length > 0;

    if (!hasEnoughData) {
      return {
        compatible: false,
        percent: null,
        reasonText: '',
        commonGames,
        commonRooms,
        mutualFriendIds,
        commonInterests,
        breakdown: null,
      };
    }

    const gameDenom = Math.max(1, Math.min(vp.games.size || 1, tp.games.size || 1));
    const gameScore = vp.games.size && tp.games.size ? Math.min(1, commonGames.length / gameDenom) : 0;

    const roomDenom = Math.max(1, Math.min(Math.max(vp.roomIds.size, 1), Math.max(tp.roomIds.size, 1)));
    const roomScore = vp.roomIds.size && tp.roomIds.size ? Math.min(1, commonRooms.length / roomDenom) : 0;

    const friendScore = Math.min(1, mutualFriendIds.length / 3);

    const interestDenom = Math.max(1, Math.min(Math.max(vp.interests.size, 1), Math.max(tp.interests.size, 1)));
    const interestScore = vp.interests.size && tp.interests.size ? Math.min(1, commonInterests.length / interestDenom) : 0;

    const activityDiff = Math.abs((vp.activityScore || 0) - (tp.activityScore || 0));
    const activityScore = (vp.activityScore > 0 || tp.activityScore > 0) ? Math.max(0, 1 - activityDiff / 100) : 0;

    // Weighted sum normalized over available signal dimensions
    let weighted = 0;
    let totalWeight = 0;
    if (vp.games.size > 0 && tp.games.size > 0) { weighted += gameScore * COMPATIBILITY_WEIGHTS.games; totalWeight += COMPATIBILITY_WEIGHTS.games; }
    if (vp.roomIds.size > 0 && tp.roomIds.size > 0) { weighted += roomScore * COMPATIBILITY_WEIGHTS.rooms; totalWeight += COMPATIBILITY_WEIGHTS.rooms; }
    if (mutualFriendIds.length > 0) { weighted += friendScore * COMPATIBILITY_WEIGHTS.mutualFriends; totalWeight += COMPATIBILITY_WEIGHTS.mutualFriends; }
    if (vp.interests.size > 0 && tp.interests.size > 0) { weighted += interestScore * COMPATIBILITY_WEIGHTS.interests; totalWeight += COMPATIBILITY_WEIGHTS.interests; }
    if (vp.activityScore > 0 && tp.activityScore > 0) { weighted += activityScore * COMPATIBILITY_WEIGHTS.activity; totalWeight += COMPATIBILITY_WEIGHTS.activity; }

    if (totalWeight === 0) {
      return { compatible: false, percent: null, reasonText: '', commonGames, commonRooms, mutualFriendIds, commonInterests, breakdown: null };
    }

    const percent = Math.round((weighted / totalWeight) * 100);
    const reasonParts = [];
    if (commonGames.length > 0) reasonParts.push(`${commonGames.length} ortak oyununuz`);
    if (mutualFriendIds.length > 0) reasonParts.push(`${mutualFriendIds.length} ortak arkadaşınız`);
    if (commonRooms.length > 0) reasonParts.push(`${commonRooms.length} ortak sohbet odanız`);
    if (commonInterests.length > 0 && reasonParts.length < 2) reasonParts.push(`${commonInterests.length} ortak ilgi alanınız`);

    const reasonText = reasonParts.length > 0
      ? `${reasonParts.join(' ve ')} var.`
      : 'Henüz ortak oyun veya topluluk bulunmuyor.';

    return {
      compatible: true,
      percent,
      reasonText,
      commonGames,
      commonRooms,
      mutualFriendIds,
      commonInterests,
      breakdown: {
        games: Math.round(gameScore * 100),
        rooms: Math.round(roomScore * 100),
        mutualFriends: Math.round(friendScore * 100),
        interests: Math.round(interestScore * 100),
        activity: Math.round(activityScore * 100),
      },
    };
  }

  _serializeUserCard(viewerId, user) {
    const compat = this.computeCompatibility(viewerId, user.id);
    const p = this._ensurePrefs(user.id);
    const viewerFollowing = this._getFollowingSet(viewerId);
    return {
      id: user.id,
      profileId: user.uniqueUserId || user.profileId || user.id,
      name: user.displayName || user.name || user.username || 'Kullanıcı',
      username: user.username ? (user.username.startsWith('@') ? user.username : `@${user.username}`) : `@${String(user.id).slice(0, 8)}`,
      avatarUrl: user.avatarUrl || '',
      bio: user.bio || '',
      online: Boolean(user.online),
      createdAt: user.createdAt || new Date().toISOString(),
      isFollowing: viewerFollowing.has(user.id),
      games: [...p.games].map(gid => this.getGame(gid)).filter(Boolean),
      interests: [...p.interests],
      activityScore: p.activityScore,
      commonGames: compat.commonGames.map(gid => this.getGame(gid)).filter(Boolean),
      commonRooms: compat.commonRooms,
      mutualFriendsCount: compat.mutualFriendIds.length,
      compatibility: compat.compatible ? {
        percent: compat.percent,
        reasonText: compat.reasonText,
        breakdown: compat.breakdown,
      } : null,
    };
  }

  discoverUsers(viewerId, { query = '', category = 'recommended', page = 1, limit = 20 } = {}) {
    const q = String(query || '').trim().toLowerCase();
    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.max(1, Math.min(50, Number(limit) || 20));

    const candidates = [];
    for (const user of this.usersById.values()) {
      if (!user || user.id === viewerId) continue;
      if (this._isBlockedEitherWay(viewerId, user.id)) continue;

      if (q) {
        const pid = String(user.uniqueUserId || user.profileId || '').toLowerCase();
        const name = String(user.displayName || user.name || '').toLowerCase();
        const uname = String(user.username || '').toLowerCase();
        const qNoAt = q.replace(/^@/, '');
        if (!pid.includes(q) && !name.includes(q) && !uname.includes(qNoAt)) {
          continue;
        }
      }
      candidates.push(this._serializeUserCard(viewerId, user));
    }

    let filtered = candidates;
    if (!q) {
      switch (category) {
        case 'same_games':
          filtered = candidates.filter(u => u.commonGames.length > 0)
            .sort((a, b) => b.commonGames.length - a.commonGames.length || (b.compatibility?.percent || 0) - (a.compatibility?.percent || 0));
          break;
        case 'same_rooms':
          filtered = candidates.filter(u => u.commonRooms.length > 0)
            .sort((a, b) => b.commonRooms.length - a.commonRooms.length);
          break;
        case 'mutual_friends':
          filtered = candidates.filter(u => u.mutualFriendsCount > 0)
            .sort((a, b) => b.mutualFriendsCount - a.mutualFriendsCount);
          break;
        case 'new_members':
          filtered = [...candidates].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
          break;
        case 'active_members':
          filtered = [...candidates].sort((a, b) => b.activityScore - a.activityScore || (b.online ? 1 : 0) - (a.online ? 1 : 0));
          break;
        case 'random':
          // Deterministic per-day shuffle so pagination stays consistent without fake scores
          filtered = [...candidates].sort((a, b) => {
            const ha = crypto.createHash('sha256').update(`${viewerId}:${a.id}:${new Date().toISOString().slice(0, 10)}`).digest('hex');
            const hb = crypto.createHash('sha256').update(`${viewerId}:${b.id}:${new Date().toISOString().slice(0, 10)}`).digest('hex');
            return ha.localeCompare(hb);
          });
          break;
        case 'recommended':
        default:
          filtered = [...candidates].sort((a, b) => {
            const pa = a.compatibility?.percent ?? -1;
            const pb = b.compatibility?.percent ?? -1;
            return pb - pa || b.commonGames.length - a.commonGames.length || b.mutualFriendsCount - a.mutualFriendsCount;
          });
          break;
      }
    } else {
      filtered.sort((a, b) => (b.compatibility?.percent ?? -1) - (a.compatibility?.percent ?? -1));
    }

    const total = filtered.length;
    const start = (safePage - 1) * safeLimit;
    const items = filtered.slice(start, start + safeLimit);
    return {
      category: q ? 'search' : category,
      query: q,
      page: safePage,
      limit: safeLimit,
      total,
      hasMore: start + safeLimit < total,
      items,
    };
  }

  _getRoomMap() {
    return this.roomSvc?.roomsById || this.roomSvc?.rooms || null;
  }

  _normalizeRoom(room) {
    if (!room) return null;
    const status = room.room_status || room.status;
    return {
      id: room.room_id || room.id,
      roomCode: room.public_room_code || room.roomCode || '',
      name: room.room_name || room.name || 'Sohbet Odası',
      categoryId: room.category_id || room.categoryId,
      isPrivate: Boolean(room.is_private ?? room.isPrivate),
      status,
      isOpen: status === 'active' || status === 'empty',
      occupied: Number(room.participant_count ?? room.members?.size ?? room.participantCount ?? 0),
      maxUsers: Number(room.max_users || room.maxUsers || 10),
    };
  }

  _listAccessibleRoomsForGame(gameId) {
    const game = this.getGame(gameId);
    if (!game) return [];
    const map = this._getRoomMap();
    if (!map) return [];
    const out = [];
    for (const raw of map.values()) {
      const room = this._normalizeRoom(raw);
      if (!room || !room.isOpen) continue;
      if (room.categoryId !== game.categoryId) continue;
      if (room.isPrivate) continue;
      if (room.occupied >= room.maxUsers) continue;
      out.push({
        id: room.id,
        roomCode: room.roomCode,
        name: room.name,
        categoryId: room.categoryId,
        gameId: game.id,
        gameName: game.name,
        occupied: room.occupied,
        maxUsers: room.maxUsers,
      });
    }
    return out;
  }

  getMeetFriendSuggestions(viewerId, friendUserId) {
    if (!this.usersById.has(friendUserId)) {
      const e = new Error('Kullanıcı bulunamadı.');
      e.status = 404; e.code = 'user_not_found'; throw e;
    }
    if (viewerId === friendUserId) {
      const e = new Error('Kendini davet edemezsin.');
      e.status = 400; e.code = 'cannot_invite_self'; throw e;
    }
    if (this._isBlockedEitherWay(viewerId, friendUserId)) {
      const e = new Error('Engellenen kullanıcı ile buluşma daveti oluşturulamaz.');
      e.status = 403; e.code = 'blocked_user'; throw e;
    }
    const friend = this.usersById.get(friendUserId);
    const compat = this.computeCompatibility(viewerId, friendUserId);
    const commonGames = compat.commonGames.map(gid => {
      const g = this.getGame(gid);
      return {
        ...g,
        rooms: this._listAccessibleRoomsForGame(gid),
      };
    }).filter(Boolean);

    return {
      friend: this._serializeUserCard(viewerId, friend),
      commonGames,
      compatibility: compat.compatible ? {
        percent: compat.percent,
        reasonText: compat.reasonText,
      } : null,
    };
  }

  _checkInviteRateLimit(fromUserId) {
    const now = Date.now();
    const arr = (this.inviteRateLog.get(fromUserId) || []).filter(ts => now - ts < 60_000);
    if (arr.length >= MAX_INVITES_PER_MINUTE) {
      const e = new Error('Çok sık davet gönderiyorsun. Lütfen biraz bekle.');
      e.status = 429; e.code = 'invite_rate_limited'; throw e;
    }
    arr.push(now);
    this.inviteRateLog.set(fromUserId, arr);
  }

  createInvite(fromUserId, { toUserId, gameId, roomId, type = 'discover_invite' } = {}) {
    if (!toUserId || !this.usersById.has(toUserId)) {
      const e = new Error('Davet edilecek kullanıcı bulunamadı.');
      e.status = 404; e.code = 'user_not_found'; throw e;
    }
    if (fromUserId === toUserId) {
      const e = new Error('Kendine davet gönderemezsin.');
      e.status = 400; e.code = 'cannot_invite_self'; throw e;
    }
    if (this._isBlockedEitherWay(fromUserId, toUserId)) {
      const e = new Error('Engellenen kullanıcıya davet gönderilemez.');
      e.status = 403; e.code = 'blocked_user'; throw e;
    }

    const game = this.getGame(String(gameId || '').toLowerCase());
    if (!game) {
      const e = new Error('Geçersiz oyun seçimi.');
      e.status = 400; e.code = 'invalid_game'; throw e;
    }

    const fp = this._ensurePrefs(fromUserId);
    const tp = this._ensurePrefs(toUserId);
    if (!fp.games.has(game.id) || !tp.games.has(game.id)) {
      const e = new Error('Seçilen oyun her iki kullanıcının ortak oyunları arasında olmalı.');
      e.status = 400; e.code = 'not_common_game'; throw e;
    }

    // Verify room exists, is active/open, public/accessible, not full, and matches game category
    const map = this._getRoomMap();
    const room = this._normalizeRoom(map?.get(roomId));
    if (!room || !room.isOpen) {
      const e = new Error('Seçilen sohbet odası aktif değil.');
      e.status = 404; e.code = 'room_not_found'; throw e;
    }
    if (room.categoryId !== game.categoryId) {
      const e = new Error('Seçilen oda bu oyun kategorisine ait değil.');
      e.status = 400; e.code = 'room_category_mismatch'; throw e;
    }
    if (room.isPrivate) {
      const e = new Error('Özel odalara bu davet akışı üzerinden yönlendirme yapılamaz.');
      e.status = 403; e.code = 'room_private'; throw e;
    }
    if (room.occupied >= room.maxUsers) {
      const e = new Error('Seçilen sohbet odası dolu.');
      e.status = 409; e.code = 'room_full'; throw e;
    }

    // Prevent duplicate pending invite spam
    for (const inv of this.invites.values()) {
      if (
        inv.fromUserId === fromUserId &&
        inv.toUserId === toUserId &&
        inv.roomId === roomId &&
        inv.status === 'pending' &&
        Date.now() < new Date(inv.expiresAt).getTime()
      ) {
        const e = new Error('Bu kullanıcıya aynı oda için zaten bekleyen bir davetin var.');
        e.status = 409; e.code = 'duplicate_pending_invite'; throw e;
      }
    }

    this._checkInviteRateLimit(fromUserId);

    const fromUser = this.usersById.get(fromUserId);
    const fromName = fromUser?.displayName || fromUser?.name || 'Bir kullanıcı';
    const message = type === 'meet_friend'
      ? `${fromName} seninle ${game.name} sohbet odasında buluşmak istiyor!`
      : `İkiniz de ${game.name} seviyorsunuz! ${game.name} sohbet odasında buluşmaya ne dersiniz?`;

    const id = `inv_${crypto.randomUUID()}`;
    const now = Date.now();
    const invite = {
      id,
      type: type === 'meet_friend' ? 'meet_friend' : 'discover_invite',
      fromUserId,
      fromName,
      toUserId,
      gameId: game.id,
      gameName: game.name,
      gameIcon: game.icon,
      roomId: room.id,
      roomCode: room.roomCode,
      roomName: room.name,
      categoryId: room.categoryId,
      message,
      status: 'pending',
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(now + INVITE_TTL_MS).toISOString(),
      respondedAt: null,
    };
    this.invites.set(id, invite);
    this.pushNotification(toUserId, 'CHAT_ROOM_INVITE', message);
    this.audit?.log({ eventType: 'CHAT_INVITE_SENT', severity: 'INFO', actorId: fromUserId, targetId: toUserId, meta: { inviteId: id, roomId, gameId: game.id } });
    return invite;
  }

  respondInvite(userId, inviteId, action) {
    const inv = this.invites.get(inviteId);
    if (!inv) {
      const e = new Error('Davet bulunamadı.');
      e.status = 404; e.code = 'invite_not_found'; throw e;
    }
    if (inv.toUserId !== userId) {
      const e = new Error('Bu davete yalnızca davet edilen kullanıcı yanıt verebilir.');
      e.status = 403; e.code = 'forbidden'; throw e;
    }
    if (this._isBlockedEitherWay(inv.fromUserId, inv.toUserId)) {
      inv.status = 'rejected';
      const e = new Error('Engellenen kullanıcıdan gelen davet kabul edilemez.');
      e.status = 403; e.code = 'blocked_user'; throw e;
    }
    if (inv.status !== 'pending') {
      const e = new Error('Bu davet zaten yanıtlandı.');
      e.status = 409; e.code = 'invite_already_responded'; throw e;
    }
    if (Date.now() > new Date(inv.expiresAt).getTime()) {
      inv.status = 'expired';
      const e = new Error('Bu davetin süresi doldu.');
      e.status = 410; e.code = 'invite_expired'; throw e;
    }

    const act = String(action || '').toLowerCase();
    if (act !== 'accept' && act !== 'reject') {
      const e = new Error('Geçersiz yanıt (accept veya reject olmalı).');
      e.status = 400; e.code = 'invalid_action'; throw e;
    }

    inv.respondedAt = new Date().toISOString();
    if (act === 'reject') {
      inv.status = 'rejected';
      this.pushNotification(inv.fromUserId, 'CHAT_INVITE_REJECTED', `${inv.gameName} sohbet odası davetin reddedildi.`);
      return { invite: inv, joinTarget: null };
    }

    // Accept: verify room is still active and record visit for both users
    const map = this._getRoomMap();
    const room = this._normalizeRoom(map?.get(inv.roomId));
    if (!room || !room.isOpen) {
      inv.status = 'expired';
      const e = new Error('Sohbet odası artık aktif değil.');
      e.status = 410; e.code = 'room_no_longer_active'; throw e;
    }

    inv.status = 'accepted';
    this.recordRoomVisit(inv.fromUserId, inv.roomId);
    this.recordRoomVisit(inv.toUserId, inv.roomId);
    const toUser = this.usersById.get(userId);
    const toName = toUser?.displayName || toUser?.name || 'Bir kullanıcı';
    this.pushNotification(inv.fromUserId, 'CHAT_INVITE_ACCEPTED', `${toName} ${inv.gameName} sohbet odası davetini kabul etti!`);

    return {
      invite: inv,
      joinTarget: {
        roomId: inv.roomId,
        roomCode: inv.roomCode,
        roomName: inv.roomName,
        categoryId: inv.categoryId,
        gameId: inv.gameId,
      },
    };
  }

  listInvites(userId, box = 'all') {
    const out = [];
    for (const inv of this.invites.values()) {
      if (box === 'incoming' && inv.toUserId !== userId) continue;
      if (box === 'outgoing' && inv.fromUserId !== userId) continue;
      if (box === 'all' && inv.toUserId !== userId && inv.fromUserId !== userId) continue;
      if (this._isBlockedEitherWay(userId, inv.fromUserId === userId ? inv.toUserId : inv.fromUserId)) continue;
      out.push(inv);
    }
    out.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return out;
  }
}
