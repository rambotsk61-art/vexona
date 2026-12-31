/* LOBIYOGO — Kullanıcıları Keşfet, Sosyal Uyum, Sohbete Davet Et & Arkadaşınla Buluş */

window.SOCIAL_GAMES = [
  { id: 'pubg', name: 'Battle Royale', icon: '🪂', categoryId: 'battle_royale', color: '#f59e0b' },
  { id: 'minecraft', name: 'Blok Dünyası', icon: '🧱', categoryId: 'strategy_arena', color: '#10b981' },
  { id: 'mlbb', name: 'Mobil 5v5 Arena', icon: '⚔️', categoryId: 'moba', color: '#8b5cf6' },
  { id: 'lol', name: 'Strateji 5v5', icon: '🛡️', categoryId: 'moba', color: '#06b6d4' },
  { id: 'valorant', name: 'Taktik FPS', icon: '🎯', categoryId: 'battle_royale', color: '#f43f5e' },
  { id: 'chess', name: 'Futbol', icon: '⚽', categoryId: 'chess', color: '#22c55e' },
  { id: 'okey', name: 'Okey', icon: '🀄', categoryId: 'okey', color: '#ec4899' },
  { id: 'koylu_vampir', name: 'Köylü Vampir', icon: '🐺', categoryId: 'social_deduction', color: '#a855f7' },
  { id: 'gta', name: 'Açık Dünya RP', icon: '🚗', categoryId: 'battle_royale', color: '#22c55e' },
  { id: 'fc', name: 'Futbol Ligi', icon: '⚽', categoryId: 'strategy_arena', color: '#38bdf8' },
  { id: 'genshin', name: 'Fantastik RPG', icon: '✨', categoryId: 'moba', color: '#f472b6' },
  { id: 'among_us', name: 'Sosyal İhanet', icon: '🚀', categoryId: 'social_deduction', color: '#ef4444' },
];

window.SOCIAL_INTERESTS = [
  { id: 'gece_sohbeti', name: 'Gece Sohbeti', icon: '🌙' },
  { id: 'muzik', name: 'Müzik & Chill', icon: '🎧' },
  { id: 'arkadaslik', name: 'Arkadaşlık', icon: '🤝' },
  { id: 'mizah', name: 'Mizah & Eğlence', icon: '😄' },
  { id: 'yayin', name: 'Yayın & İçerik', icon: '🎙️' },
  { id: 'hikaye', name: 'Hikâye & RP', icon: '📖' },
  { id: 'strateji', name: 'Strateji Sohbeti', icon: '🧠' },
  { id: 'etkinlik', name: 'Topluluk Etkinliği', icon: '🎉' },
];

window.DISCOVER_CATEGORIES = [
  { id: 'recommended', name: 'Senin İçin Önerilenler', icon: '✨' },
  { id: 'same_games', name: 'Aynı Oyunları Sevenler', icon: '🎮' },
  { id: 'same_rooms', name: 'Aynı Sohbet Odalarında', icon: '🎙️' },
  { id: 'mutual_friends', name: 'Ortak Arkadaşlar', icon: '🤝' },
  { id: 'new_members', name: 'Yeni Katılanlar', icon: '🌟' },
  { id: 'active_members', name: 'Aktif Üyeler', icon: '🔥' },
  { id: 'random', name: 'Rastgele Keşfet', icon: '🎲' },
];

const DEFAULT_USER_SOCIAL_SEED = {
  u_me:     { games: ['pubg', 'minecraft', 'mlbb', 'chess'], interests: ['gece_sohbeti', 'arkadaslik', 'strateji'], activityScore: 84, joinedAt: '2026-10-12T10:00:00Z', followingIds: ['u_zeynep', 'u_emir'] },
  u_zeynep: { games: ['pubg', 'minecraft', 'okey', 'koylu_vampir'], interests: ['gece_sohbeti', 'muzik', 'arkadaslik'], activityScore: 92, joinedAt: '2026-09-01T10:00:00Z', followingIds: ['u_me', 'u_mira', 'u_emir'] },
  u_emir:   { games: ['pubg', 'valorant', 'mlbb', 'lol'], interests: ['arkadaslik', 'strateji', 'etkinlik'], activityScore: 88, joinedAt: '2026-09-18T10:00:00Z', followingIds: ['u_me', 'u_selin', 'u_arden'] },
  u_mira:   { games: ['minecraft', 'genshin', 'koylu_vampir'], interests: ['hikaye', 'gece_sohbeti', 'muzik'], activityScore: 79, joinedAt: '2026-11-04T10:00:00Z', followingIds: ['u_zeynep', 'u_selin'] },
  u_arden:  { games: ['pubg', 'chess', 'valorant'], interests: ['strateji', 'mizah'], activityScore: 61, joinedAt: '2026-12-20T10:00:00Z', followingIds: ['u_emir'] },
  u_selin:  { games: ['mlbb', 'minecraft', 'okey', 'among_us'], interests: ['yayin', 'mizah', 'arkadaslik'], activityScore: 95, joinedAt: '2026-12-23T10:00:00Z', followingIds: ['u_emir', 'u_mira', 'u_zeynep'] },
};

window.getSocialGame = function(gameId) {
  return window.SOCIAL_GAMES.find(g => g.id === gameId) || null;
};

window.ensureDiscoverSocialState = function() {
  if (!window.state || !Array.isArray(window.state.users)) return;
  const rooms = window.state.rooms || [];
  for (const u of window.state.users) {
    const seed = DEFAULT_USER_SOCIAL_SEED[u.id];
    if (!Array.isArray(u.favoriteGames)) {
      u.favoriteGames = seed ? [...seed.games] : [];
    }
    if (!Array.isArray(u.interests)) {
      u.interests = seed ? [...seed.interests] : [];
    }
    if (!Array.isArray(u.followingIds)) {
      u.followingIds = seed ? [...seed.followingIds] : [];
    }
    if (typeof u.activityScore !== 'number') {
      u.activityScore = seed ? seed.activityScore : Math.min(95, (u.online ? 70 : 35) + Math.min(20, u.level || 0));
    }
    if (!u.joinedAt) {
      u.joinedAt = seed ? seed.joinedAt : '2026-12-01T10:00:00Z';
    }
    if (!Array.isArray(u.joinedRoomIds)) {
      const rIds = new Set();
      for (const r of rooms) {
        if (r.ownerId === u.id || (r.audienceIds || []).includes(u.id) || (r.seats || []).some(s => s && s.userId === u.id)) {
          rIds.add(r.id);
        }
      }
      u.joinedRoomIds = [...rIds];
    }
  }

  if (!Array.isArray(window.state.chatInvites)) {
    const sampleRoom = (window.state.rooms || []).find(r => r.categoryId === 'battle_royale' && !r.isPrivate) || (window.state.rooms || [])[0];
    const me = window.getMe ? window.getMe() : null;
    if (sampleRoom && me) {
      window.state.chatInvites = [
        {
          id: 'inv_seed_1',
          type: 'meet_friend',
          fromUserId: 'u_zeynep',
          fromName: 'ZeynepK',
          toUserId: me.id,
          gameId: 'pubg',
          gameName: 'Battle Royale',
          gameIcon: '🪂',
          roomId: sampleRoom.id,
          roomCode: sampleRoom.roomCode || 'BR-8K29X5',
          roomName: sampleRoom.name,
          categoryId: sampleRoom.categoryId,
          message: 'ZeynepK seninle Battle Royale sohbet odasında buluşmak istiyor!',
          status: 'pending',
          createdAt: new Date().toISOString(),
        }
      ];
    } else {
      window.state.chatInvites = [];
    }
  }
};

window.isUserBlockedEitherWay = function(aId, bId) {
  const blocked = window.state?.blockedUsers || [];
  if (aId === window.state?.currentUserId && blocked.includes(bId)) return true;
  if (bId === window.state?.currentUserId && blocked.includes(aId)) return true;
  const ua = window.getUser ? window.getUser(aId) : null;
  const ub = window.getUser ? window.getUser(bId) : null;
  if (ua?.blockedIds?.includes(bId)) return true;
  if (ub?.blockedIds?.includes(aId)) return true;
  return false;
};

window.computeSocialCompatibility = function(viewer, target) {
  if (!viewer || !target || viewer.id === target.id) {
    return { compatible: false, percent: null, reasonText: '', commonGames: [], commonRooms: [], mutualFriendIds: [], commonInterests: [] };
  }
  const vg = viewer.favoriteGames || [];
  const tg = target.favoriteGames || [];
  const vr = viewer.joinedRoomIds || [];
  const tr = target.joinedRoomIds || [];
  const vi = viewer.interests || [];
  const ti = target.interests || [];

  const commonGames = vg.filter(g => tg.includes(g));
  const commonRooms = vr.filter(r => tr.includes(r));
  const commonInterests = vi.filter(i => ti.includes(i));
  const vFollow = new Set(viewer.followingIds || []);
  const tFollow = new Set(target.followingIds || []);
  const mutualFriendIds = [...vFollow].filter(id => id !== viewer.id && id !== target.id && tFollow.has(id) && !window.isUserBlockedEitherWay(viewer.id, id));

  const hasEnough =
    (vg.length > 0 && tg.length > 0) ||
    (vi.length > 0 && ti.length > 0) ||
    commonRooms.length > 0 ||
    mutualFriendIds.length > 0;

  if (!hasEnough) {
    return { compatible: false, percent: null, reasonText: '', commonGames, commonRooms, mutualFriendIds, commonInterests };
  }

  let weighted = 0;
  let totalW = 0;
  if (vg.length && tg.length) {
    const score = Math.min(1, commonGames.length / Math.max(1, Math.min(vg.length, tg.length)));
    weighted += score * 0.35; totalW += 0.35;
  }
  if (vr.length && tr.length) {
    const score = Math.min(1, commonRooms.length / Math.max(1, Math.min(vr.length, tr.length)));
    weighted += score * 0.25; totalW += 0.25;
  }
  if (mutualFriendIds.length > 0) {
    weighted += Math.min(1, mutualFriendIds.length / 3) * 0.15; totalW += 0.15;
  }
  if (vi.length && ti.length) {
    const score = Math.min(1, commonInterests.length / Math.max(1, Math.min(vi.length, ti.length)));
    weighted += score * 0.15; totalW += 0.15;
  }
  if ((viewer.activityScore || 0) > 0 && (target.activityScore || 0) > 0) {
    const score = Math.max(0, 1 - Math.abs(viewer.activityScore - target.activityScore) / 100);
    weighted += score * 0.10; totalW += 0.10;
  }

  if (totalW === 0) {
    return { compatible: false, percent: null, reasonText: '', commonGames, commonRooms, mutualFriendIds, commonInterests };
  }

  const percent = Math.round((weighted / totalW) * 100);
  const parts = [];
  if (commonGames.length > 0) parts.push(`${commonGames.length} ortak oyununuz`);
  if (mutualFriendIds.length > 0) parts.push(`${mutualFriendIds.length} ortak arkadaşınız`);
  if (commonRooms.length > 0) parts.push(`${commonRooms.length} ortak sohbet odanız`);
  if (commonInterests.length > 0 && parts.length < 2) parts.push(`${commonInterests.length} ortak ilgi alanınız`);

  const reasonText = parts.length > 0 ? `${parts.join(' ve ')} var.` : 'Henüz ortak oyun veya topluluk bulunmuyor.';
  return { compatible: true, percent, reasonText, commonGames, commonRooms, mutualFriendIds, commonInterests };
};

window.renderCompatRing = function(percent) {
  const r = 18;
  const circ = 2 * Math.PI * r;
  const offset = circ - (Math.max(0, Math.min(100, percent)) / 100) * circ;
  const color = percent >= 80 ? '#10b981' : percent >= 55 ? '#22d3ee' : '#a855f7';
  return `
    <div style="position:relative;width:46px;height:46px;flex-shrink:0;" title="Seninle %${percent} uyumlu">
      <svg width="46" height="46" viewBox="0 0 46 46" style="transform:rotate(-90deg);">
        <circle cx="23" cy="23" r="${r}" fill="rgba(15,23,42,0.7)" stroke="rgba(148,163,184,0.22)" stroke-width="4" />
        <circle cx="23" cy="23" r="${r}" fill="none" stroke="${color}" stroke-width="4" stroke-linecap="round"
          stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}" />
      </svg>
      <div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:10.5px;font-weight:800;color:${color};">%${percent}</div>
    </div>`;
};

window.getPendingIncomingInvites = function() {
  window.ensureDiscoverSocialState();
  const me = window.getMe();
  return (window.state.chatInvites || []).filter(i =>
    i.toUserId === me.id && i.status === 'pending' && !window.isUserBlockedEitherWay(me.id, i.fromUserId)
  );
};

window.getAccessibleRoomsForSocialGame = function(gameId) {
  const game = window.getSocialGame(gameId);
  if (!game) return [];
  return (window.state.rooms || []).filter(r => {
    if (r.categoryId !== game.categoryId) return false;
    if (r.isPrivate) return false;
    const occupied = (r.seats || []).filter(Boolean).length;
    const max = r.maxUsers || 10;
    return occupied < max;
  });
};

/* ─── Messages Screen Top Strip (replaces simple ID bar) ─── */
window.renderDiscoverMessagesBar = function() {
  window.ensureDiscoverSocialState();
  const pending = window.getPendingIncomingInvites();
  const q = window.ui.discoverQuery || '';

  return `
    <div style="display:flex;flex-direction:column;gap:8px;margin:2px 0 4px;">
      <div style="display:flex;gap:6px;">
        <input id="uid-search-input" type="text" maxlength="32" value="${window.SENTINEL.escAttr(q)}"
          placeholder="ID, isim veya @kullanıcı adı ara..."
          onkeydown="if(event.key==='Enter')window.openDiscoverUsersFromSearch()"
          style="flex:1;padding:8px 11px;border-radius:12px;background:rgba(15,23,42,0.85);border:1px solid rgba(56,189,248,0.28);color:#fff;font-size:12px;" />
        <button class="btn-primary" style="padding:8px 13px;font-size:11.5px;white-space:nowrap;" onclick="window.openDiscoverUsersFromSearch()">🔍 Ara</button>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr auto;gap:6px;">
        <button class="btn-secondary" style="padding:8px 9px;font-size:11.5px;font-weight:700;display:flex;align-items:center;justify-content:center;gap:5px;border-color:rgba(34,211,238,0.35);background:rgba(34,211,238,0.08);" onclick="window.openDiscoverUsersModal('recommended')">
          🧭 Kullanıcıları Keşfet
        </button>
        <button class="btn-secondary" style="padding:8px 9px;font-size:11.5px;font-weight:700;display:flex;align-items:center;justify-content:center;gap:5px;border-color:rgba(168,85,247,0.4);background:rgba(168,85,247,0.12);position:relative;" onclick="window.openMeetFriendModal()">
          🤝 Arkadaşınla Buluş
          ${pending.length ? `<span class="badge-pill rose" style="padding:1px 6px;font-size:10px;">${pending.length}</span>` : ''}
        </button>
        <button class="btn-secondary" title="Sevdiğim Oyunlar & İlgi Alanları" style="padding:8px 10px;font-size:13px;" onclick="window.openModal('social_prefs')">🎮</button>
      </div>

      ${pending.length ? `
        <div style="display:flex;flex-direction:column;gap:6px;">
          ${pending.slice(0, 3).map(inv => {
            const sender = window.getUser(inv.fromUserId);
            return `
              <div class="list-card" style="flex-direction:column;align-items:stretch;gap:7px;padding:10px 11px;border-color:rgba(16,185,129,0.35);background:linear-gradient(135deg,rgba(16,185,129,0.11),rgba(59,130,246,0.08));">
                <div style="display:flex;align-items:center;gap:9px;">
                  ${sender ? window.renderUserAvatar(sender, 36, false) : ''}
                  <div style="flex:1;min-width:0;">
                    <div style="font-size:12px;font-weight:700;color:#fff;">${inv.gameIcon || '🎮'} ${window.esc(inv.gameName)} Sohbet Daveti</div>
                    <div style="font-size:11px;color:#cbd5e1;line-height:1.35;">${window.esc(inv.message)}</div>
                    <div style="font-size:10px;color:#6ee7b7;margin-top:2px;">Oda: ${window.esc(inv.roomName)} (${window.esc(inv.roomCode || '')})</div>
                  </div>
                </div>
                <div style="display:flex;gap:6px;">
                  <button class="btn-primary" style="flex:1;padding:6px 10px;font-size:11.5px;background:linear-gradient(135deg,#10b981,#059669);" onclick="window.respondChatInvite('${inv.id}','accept')">✓ Kabul Et</button>
                  <button class="btn-secondary" style="flex:1;padding:6px 10px;font-size:11.5px;" onclick="window.respondChatInvite('${inv.id}','reject')">Reddet</button>
                </div>
              </div>`;
          }).join('')}
        </div>` : ''}
    </div>`;
};

window.openDiscoverUsersFromSearch = function() {
  const inp = document.getElementById('uid-search-input');
  const q = (inp?.value || '').trim();
  window.ui.discoverQuery = q;
  window.ui.discoverCategory = 'recommended';
  window.openDiscoverUsersModal('recommended', q);
};

window.openDiscoverUsersModal = function(category = 'recommended', query = '') {
  window.ensureDiscoverSocialState();
  window.ui.discoverCategory = category || 'recommended';
  if (typeof query === 'string') window.ui.discoverQuery = query;
  window.ui.discoverLoading = true;
  window.openModal('discover_users');
  setTimeout(() => {
    window.ui.discoverLoading = false;
    if (window.ui.modal?.type === 'discover_users') window.renderOverlays();
  }, 180);
};

window.setDiscoverCategory = function(catId) {
  window.ui.discoverCategory = catId;
  window.ui.discoverLoading = true;
  window.renderOverlays();
  setTimeout(() => {
    window.ui.discoverLoading = false;
    if (window.ui.modal?.type === 'discover_users') window.renderOverlays();
  }, 140);
};

window.applyDiscoverModalSearch = function() {
  const inp = document.getElementById('discover-modal-search');
  window.ui.discoverQuery = (inp?.value || '').trim();
  window.renderOverlays();
};

window.toggleFollowFromDiscover = function(targetId) {
  const me = window.getMe();
  if (!me || targetId === me.id) return;
  if (window.isUserBlockedEitherWay(me.id, targetId)) {
    window.showToast('⚠️ Engellenen kullanıcı takip edilemez.');
    return;
  }
  if (typeof window.toggleFollow === 'function') {
    window.toggleFollow(targetId);
    return;
  }
  me.followingIds = me.followingIds || [];
  const idx = me.followingIds.indexOf(targetId);
  const target = window.getUser(targetId);
  if (idx >= 0) {
    me.followingIds.splice(idx, 1);
    window.showToast(`${target?.name || 'Kullanıcı'} takipten çıkarıldı.`);
  } else {
    me.followingIds.push(targetId);
    window.showToast(`✅ ${target?.name || 'Kullanıcı'} takip edildi.`);
  }
  window.saveState?.();
  window.renderOverlays();
  window.renderApp();
};

window.openChatInviteModal = function(targetUserId, type = 'discover_invite') {
  window.ensureDiscoverSocialState();
  const me = window.getMe();
  if (targetUserId === me.id) return;
  if (window.isUserBlockedEitherWay(me.id, targetUserId)) {
    window.showToast('⚠️ Engellenen kullanıcıya davet gönderilemez.');
    return;
  }
  const target = window.getUser(targetUserId);
  if (!target) {
    window.showToast('Kullanıcı bulunamadı.');
    return;
  }
  const compat = window.computeSocialCompatibility(me, target);
  const firstGame = compat.commonGames[0] || '';
  const rooms = firstGame ? window.getAccessibleRoomsForSocialGame(firstGame) : [];
  window.ui.chatInviteCtx = {
    toUserId: targetUserId,
    type,
    gameId: firstGame,
    roomId: rooms[0]?.id || '',
  };
  window.openModal('chat_invite');
};

window.selectInviteGame = function(gameId) {
  if (!window.ui.chatInviteCtx) return;
  window.ui.chatInviteCtx.gameId = gameId;
  const rooms = window.getAccessibleRoomsForSocialGame(gameId);
  window.ui.chatInviteCtx.roomId = rooms[0]?.id || '';
  window.renderOverlays();
};

window.selectInviteRoom = function(roomId) {
  if (!window.ui.chatInviteCtx) return;
  window.ui.chatInviteCtx.roomId = roomId;
  window.renderOverlays();
};

window.sendSocialChatInvite = function() {
  window.ensureDiscoverSocialState();
  const ctx = window.ui.chatInviteCtx;
  if (!ctx) return;
  const me = window.getMe();
  const target = window.getUser(ctx.toUserId);
  if (!target) return;
  if (window.isUserBlockedEitherWay(me.id, target.id)) {
    window.showToast('⚠️ Engellenen kullanıcıya davet gönderilemez.');
    return;
  }
  const game = window.getSocialGame(ctx.gameId);
  if (!game) {
    window.showToast('Lütfen önce ortak bir oyun seç.');
    return;
  }
  const room = (window.state.rooms || []).find(r => r.id === ctx.roomId && !r.isPrivate);
  if (!room) {
    window.showToast('Lütfen açık bir sohbet odası seç.');
    return;
  }
  const dup = (window.state.chatInvites || []).find(i =>
    i.fromUserId === me.id && i.toUserId === target.id && i.roomId === room.id && i.status === 'pending'
  );
  if (dup) {
    window.showToast('Bu kullanıcıya aynı oda için zaten bekleyen bir davetin var.');
    return;
  }

  const message = ctx.type === 'meet_friend'
    ? `${me.name} seninle ${game.name} sohbet odasında buluşmak istiyor!`
    : `İkiniz de ${game.name} seviyorsunuz! ${game.name} sohbet odasında buluşmaya ne dersiniz?`;

  const invite = {
    id: 'inv_' + Date.now(),
    type: ctx.type === 'meet_friend' ? 'meet_friend' : 'discover_invite',
    fromUserId: me.id,
    fromName: me.name,
    toUserId: target.id,
    gameId: game.id,
    gameName: game.name,
    gameIcon: game.icon,
    roomId: room.id,
    roomCode: room.roomCode || '',
    roomName: room.name,
    categoryId: room.categoryId,
    message,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };

  window.state.chatInvites = window.state.chatInvites || [];
  window.state.chatInvites.unshift(invite);
  window.state.notifications = Array.isArray(window.state.notifications) ? window.state.notifications : [];
  window.state.notifications.unshift({
    id: 'rn_' + invite.id,
    type: 'room_invite',
    inviteId: invite.id,
    roomId: room.id,
    senderId: me.id,
    recipientId: target.id,
    text: `🎙️ ${me.name} seni "${room.name}" odasına davet etti.`,
    time: window.nowTime ? window.nowTime() : 'Şimdi',
    createdAtMs: Date.now(),
    read: false,
  });
  if (window.state.notifications.length > 80) {
    window.state.notifications = window.state.notifications.slice(0, 80);
  }
  window.saveState?.();
  window.closeModal();
  window.renderApp();
  window.showToast(`📨 ${target.name} kullanıcısına ${game.name} sohbet daveti gönderildi!`);
};

window.respondChatInvite = function(inviteId, action) {
  window.ensureDiscoverSocialState();
  const me = window.getMe();
  const inv = (window.state.chatInvites || []).find(i => i.id === inviteId);
  if (!inv || inv.toUserId !== me.id) return;
  if (window.isUserBlockedEitherWay(me.id, inv.fromUserId)) {
    inv.status = 'rejected';
    window.saveState?.();
    window.renderApp();
    return;
  }
  if (action === 'reject') {
    inv.status = 'rejected';
    inv.respondedAt = new Date().toISOString();
    window.saveState?.();
    window.renderApp();
    window.showToast('Davet reddedildi.');
    return;
  }

  const room = (window.state.rooms || []).find(r => r.id === inv.roomId);
  if (!room) {
    inv.status = 'expired';
    window.saveState?.();
    window.renderApp();
    window.showToast('⚠️ Bu sohbet odası artık aktif değil.');
    return;
  }
  inv.status = 'accepted';
  inv.respondedAt = new Date().toISOString();
  me.joinedRoomIds = me.joinedRoomIds || [];
  if (!me.joinedRoomIds.includes(room.id)) me.joinedRoomIds.push(room.id);
  window.saveState?.();
  window.closeModal();
  if (typeof window.enterRoom === 'function') {
    window.enterRoom(room.id);
    window.showToast(`🎉 ${inv.gameName} sohbet odasına katıldın!`);
  } else {
    window.renderApp();
  }
};

window.openMeetFriendModal = function(friendId = '') {
  window.ensureDiscoverSocialState();
  const me = window.getMe();
  const friends = (window.state.users || []).filter(u =>
    u.id !== me.id && (me.followingIds || []).includes(u.id) && !window.isUserBlockedEitherWay(me.id, u.id)
  );
  const picked = friendId || friends[0]?.id || '';
  const friendObj = picked ? window.getUser(picked) : null;
  const compat = friendObj ? window.computeSocialCompatibility(me, friendObj) : { commonGames: [] };
  const firstGame = compat.commonGames[0] || '';
  const rooms = firstGame ? window.getAccessibleRoomsForSocialGame(firstGame) : [];
  window.ui.meetFriendCtx = {
    friendId: picked,
    gameId: firstGame,
    roomId: rooms[0]?.id || '',
  };
  window.openModal('meet_friend');
};

window.selectMeetFriend = function(friendId) {
  const me = window.getMe();
  const f = window.getUser(friendId);
  const compat = f ? window.computeSocialCompatibility(me, f) : { commonGames: [] };
  const firstGame = compat.commonGames[0] || '';
  const rooms = firstGame ? window.getAccessibleRoomsForSocialGame(firstGame) : [];
  window.ui.meetFriendCtx = { friendId, gameId: firstGame, roomId: rooms[0]?.id || '' };
  window.renderOverlays();
};

window.selectMeetGame = function(gameId) {
  if (!window.ui.meetFriendCtx) return;
  window.ui.meetFriendCtx.gameId = gameId;
  const rooms = window.getAccessibleRoomsForSocialGame(gameId);
  window.ui.meetFriendCtx.roomId = rooms[0]?.id || '';
  window.renderOverlays();
};

window.sendMeetFriendInvite = function() {
  const ctx = window.ui.meetFriendCtx;
  if (!ctx || !ctx.friendId) return;
  window.ui.chatInviteCtx = {
    toUserId: ctx.friendId,
    type: 'meet_friend',
    gameId: ctx.gameId,
    roomId: ctx.roomId,
  };
  window.sendSocialChatInvite();
};

window.toggleMySocialGame = function(gameId) {
  window.ensureDiscoverSocialState();
  const me = window.getMe();
  me.favoriteGames = me.favoriteGames || [];
  const idx = me.favoriteGames.indexOf(gameId);
  if (idx >= 0) me.favoriteGames.splice(idx, 1);
  else if (me.favoriteGames.length < 12) me.favoriteGames.push(gameId);
  window.saveState?.();
  window.renderOverlays();
};

window.toggleMySocialInterest = function(interestId) {
  window.ensureDiscoverSocialState();
  const me = window.getMe();
  me.interests = me.interests || [];
  const idx = me.interests.indexOf(interestId);
  if (idx >= 0) me.interests.splice(idx, 1);
  else if (me.interests.length < 10) me.interests.push(interestId);
  window.saveState?.();
  window.renderOverlays();
};

/* ─── Modal Renderers ─── */
window.renderDiscoverSocialModal = function(type) {
  window.ensureDiscoverSocialState();
  const me = window.getMe();

  if (type === 'discover_users') {
    const cat = window.ui.discoverCategory || 'recommended';
    const q = (window.ui.discoverQuery || '').trim().toLowerCase();
    const loading = Boolean(window.ui.discoverLoading);

    let list = (window.state.users || []).filter(u =>
      u.id !== me.id && !window.isUserBlockedEitherWay(me.id, u.id)
    ).map(u => ({
      user: u,
      compat: window.computeSocialCompatibility(me, u),
      isFollowing: (me.followingIds || []).includes(u.id),
    }));

    if (q) {
      const qNoAt = q.replace(/^@/, '');
      list = list.filter(({ user }) =>
        String(user.profileId || '').toLowerCase().includes(q) ||
        String(user.name || '').toLowerCase().includes(q) ||
        String(user.username || '').toLowerCase().includes(qNoAt)
      );
      list.sort((a, b) => (b.compat.percent ?? -1) - (a.compat.percent ?? -1));
    } else {
      switch (cat) {
        case 'same_games':
          list = list.filter(x => x.compat.commonGames.length > 0).sort((a, b) => b.compat.commonGames.length - a.compat.commonGames.length);
          break;
        case 'same_rooms':
          list = list.filter(x => x.compat.commonRooms.length > 0).sort((a, b) => b.compat.commonRooms.length - a.compat.commonRooms.length);
          break;
        case 'mutual_friends':
          list = list.filter(x => x.compat.mutualFriendIds.length > 0).sort((a, b) => b.compat.mutualFriendIds.length - a.compat.mutualFriendIds.length);
          break;
        case 'new_members':
          list.sort((a, b) => new Date(b.user.joinedAt).getTime() - new Date(a.user.joinedAt).getTime());
          break;
        case 'active_members':
          list.sort((a, b) => (b.user.activityScore || 0) - (a.user.activityScore || 0));
          break;
        case 'random':
          list.sort((a, b) => (a.user.id + new Date().getDate()).localeCompare(b.user.id + new Date().getDate()));
          break;
        default:
          list.sort((a, b) => (b.compat.percent ?? -1) - (a.compat.percent ?? -1));
          break;
      }
    }

    const skeletonHtml = [1, 2, 3].map(() => `
      <div class="list-card" style="padding:12px;opacity:0.55;animation:pulse 1.2s ease-in-out infinite;">
        <div style="width:44px;height:44px;border-radius:50%;background:rgba(148,163,184,0.2);"></div>
        <div style="flex:1;display:flex;flex-direction:column;gap:6px;">
          <div style="height:12px;width:48%;border-radius:6px;background:rgba(148,163,184,0.2);"></div>
          <div style="height:10px;width:72%;border-radius:6px;background:rgba(148,163,184,0.14);"></div>
        </div>
      </div>`).join('');

    return `
      <div class="sheet-header">
        <div class="sheet-title">🧭 Kullanıcıları Keşfet</div>
        <div style="display:flex;gap:6px;">
          <button class="btn-secondary" style="padding:5px 9px;font-size:11px;" onclick="window.openModal('social_prefs')">🎮 Oyunlarım</button>
          <button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button>
        </div>
      </div>

      <div style="display:flex;gap:6px;">
        <input id="discover-modal-search" type="text" maxlength="32" value="${window.SENTINEL.escAttr(window.ui.discoverQuery || '')}"
          placeholder="ID, isim veya @kullanıcı adı..."
          onkeydown="if(event.key==='Enter')window.applyDiscoverModalSearch()"
          style="flex:1;padding:8px 11px;border-radius:11px;background:rgba(15,23,42,0.85);border:1px solid var(--border-subtle);color:#fff;font-size:12px;" />
        <button class="btn-primary" style="padding:8px 12px;font-size:11.5px;" onclick="window.applyDiscoverModalSearch()">Bul</button>
      </div>

      <div id="discover-cat-tabs" style="display:flex;gap:6px;overflow-x:auto;padding-bottom:4px;scrollbar-width:none;">
        ${window.DISCOVER_CATEGORIES.map(c => `
          <button class="pill-tab ${!q && cat === c.id ? 'active' : ''}" style="white-space:nowrap;flex-shrink:0;font-size:11px;padding:6px 10px;"
            onclick="window.ui.discoverQuery='';window.setDiscoverCategory('${c.id}')">${c.icon} ${window.esc(c.name)}</button>
        `).join('')}
      </div>

      <div style="display:flex;flex-direction:column;gap:9px;flex:1;min-height:0;overflow-y:auto;padding-right:2px;padding-bottom:18px;">
        ${loading ? skeletonHtml : list.length ? list.map(({ user, compat, isFollowing }) => `
          <div class="list-card" style="flex-direction:column;align-items:stretch;gap:8px;padding:12px;border-color:rgba(148,163,184,0.18);">
            <div style="display:flex;align-items:center;gap:10px;">
              <div style="position:relative;flex-shrink:0;">
                ${window.renderUserAvatar(user, 46, true)}
                <span style="position:absolute;bottom:1px;right:1px;width:11px;height:11px;border-radius:50%;background:${user.online ? '#10b981' : '#64748b'};border:2px solid var(--bg-surface);"></span>
              </div>
              <div style="flex:1;min-width:0;">
                <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
                  <strong style="font-size:13.5px;color:#fff;">${window.esc(user.name)}</strong>${window.renderGenderBadge ? window.renderGenderBadge(user) : ''}
                  <span style="font-size:10.5px;color:var(--text-muted);">${window.esc(user.username || '')}</span>
                </div>
                <div style="font-size:10.5px;color:#7dd3fc;font-weight:600;">ID: ${window.esc(user.profileId || user.id)} ${compat.mutualFriendIds.length ? `• ${compat.mutualFriendIds.length} ortak arkadaş` : ''}</div>
                ${compat.compatible ? `<div style="font-size:10.5px;color:#cbd5e1;margin-top:2px;">${window.esc(compat.reasonText)}</div>` : ''}
              </div>
              ${compat.compatible ? window.renderCompatRing(compat.percent) : ''}
            </div>

            ${compat.commonGames.length ? `
              <div style="display:flex;gap:5px;flex-wrap:wrap;">
                ${compat.commonGames.map(gid => {
                  const g = window.getSocialGame(gid);
                  return g ? `<span class="badge-pill" style="font-size:10.5px;background:rgba(56,189,248,0.12);border:1px solid rgba(56,189,248,0.28);color:#e0f2fe;">${g.icon} ${window.esc(g.name)}</span>` : '';
                }).join('')}
                ${compat.commonRooms.length ? `<span class="badge-pill emerald" style="font-size:10px;">🎙️ ${compat.commonRooms.length} ortak oda</span>` : ''}
              </div>` : ''}

            <div style="display:grid;grid-template-columns:1fr 1fr 1.25fr;gap:6px;">
              <button class="${isFollowing ? 'btn-secondary' : 'btn-primary'}" style="padding:7px 8px;font-size:11px;" onclick="window.toggleFollowFromDiscover('${user.id}')">${typeof window.getFollowButtonLabel === 'function' ? window.getFollowButtonLabel(user.id) : (isFollowing ? '✓ Takip' : '+ Takip Et')}</button>
              <button class="btn-secondary" style="padding:7px 8px;font-size:11px;" onclick="window.openUserProfile('${user.id}')">Profili Gör</button>
              <button class="btn-gold" style="padding:7px 8px;font-size:11px;" onclick="window.openChatInviteModal('${user.id}','discover_invite')">💬 Sohbete Davet</button>
            </div>
          </div>
        `).join('') : `
          <div class="list-card" style="flex-direction:column;text-align:center;padding:22px 14px;gap:6px;">
            <div style="font-size:26px;">🔍</div>
            <div style="font-weight:700;font-size:13px;">Bu filtrede kullanıcı bulunamadı</div>
            <div style="font-size:11.5px;color:var(--text-secondary);">Farklı bir arama terimi veya kategori deneyebilir, oyun tercihlerini güncelleyebilirsin.</div>
          </div>`}
      </div>
    `;
  }

  if (type === 'chat_invite') {
    const ctx = window.ui.chatInviteCtx || {};
    const target = window.getUser(ctx.toUserId);
    if (!target) return `<div class="sheet-header"><div class="sheet-title">Sohbete Davet</div><button class="icon-btn" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div><p>Kullanıcı bulunamadı.</p>`;
    const compat = window.computeSocialCompatibility(me, target);
    const selectedGame = window.getSocialGame(ctx.gameId);
    const rooms = ctx.gameId ? window.getAccessibleRoomsForSocialGame(ctx.gameId) : [];

    return `
      <div class="sheet-header">
        <div class="sheet-title">💬 Sohbete Davet Et</div>
        <button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button>
      </div>
      <div class="list-card" style="padding:10px;">
        ${window.renderUserAvatar(target, 42, false)}
        <div style="flex:1;">
          <div style="font-weight:700;font-size:13.5px;">${window.esc(target.name)}</div>
          <div style="font-size:11px;color:var(--text-secondary);">${compat.commonGames.length ? `${compat.commonGames.length} ortak oyun bulundu` : 'Ortak oyun bulunamadı'}</div>
        </div>
        ${compat.compatible ? window.renderCompatRing(compat.percent) : ''}
      </div>

      ${compat.commonGames.length ? `
        <div style="font-size:11.5px;font-weight:700;color:var(--text-secondary);">1. Ortak Oyun Seç</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px;">
          ${compat.commonGames.map(gid => {
            const g = window.getSocialGame(gid);
            if (!g) return '';
            const act = ctx.gameId === g.id;
            return `<button class="${act ? 'btn-primary' : 'btn-secondary'}" style="padding:9px 10px;font-size:12px;justify-content:flex-start;gap:6px;" onclick="window.selectInviteGame('${g.id}')">${g.icon} ${window.esc(g.name)}</button>`;
          }).join('')}
        </div>

        <div style="font-size:11.5px;font-weight:700;color:var(--text-secondary);">2. Sohbet Odası Seç (${window.esc(selectedGame?.name || '')})</div>
        <div style="display:flex;flex-direction:column;gap:6px;max-height:180px;overflow-y:auto;">
          ${rooms.length ? rooms.map(r => {
            const occ = (r.seats || []).filter(Boolean).length;
            const act = ctx.roomId === r.id;
            return `
              <button class="${act ? 'btn-primary' : 'btn-secondary'}" style="padding:9px 11px;justify-content:space-between;text-align:left;" onclick="window.selectInviteRoom('${r.id}')">
                <span><strong>${window.esc(r.name)}</strong><br/><span style="font-size:10px;opacity:0.8;">ODA ID: ${window.esc(r.roomCode || '')}</span></span>
                <span class="badge-pill emerald" style="font-size:10px;">${occ}/${r.maxUsers || 10}</span>
              </button>`;
          }).join('') : `<div class="list-card" style="font-size:11.5px;color:var(--text-secondary);">Bu oyun kategorisinde şu an açık oda bulunmuyor.</div>`}
        </div>

        ${selectedGame && ctx.roomId ? `
          <div style="padding:9px 11px;border-radius:11px;background:rgba(56,189,248,0.09);border:1px solid rgba(56,189,248,0.25);font-size:11.5px;color:#e0f2fe;">
            “İkiniz de <strong>${window.esc(selectedGame.name)}</strong> seviyorsunuz! ${window.esc(selectedGame.name)} sohbet odasında buluşmaya ne dersiniz?”
          </div>
          <button class="btn-gold" style="width:100%;padding:12px;font-size:13px;" onclick="window.sendSocialChatInvite()">📨 Davet Gönder</button>
        ` : ''}
      ` : `
        <div class="list-card" style="flex-direction:column;text-align:center;gap:6px;padding:16px;">
          <div style="font-size:24px;">🎮</div>
          <div style="font-size:12.5px;font-weight:700;">Ortak oyun tercihiniz yok</div>
          <div style="font-size:11px;color:var(--text-secondary);">Sohbete davet edebilmek için ortak sevdiğiniz bir oyun ekleyin.</div>
          <button class="btn-primary" style="margin-top:4px;padding:7px 14px;font-size:11.5px;" onclick="window.openModal('social_prefs')">Oyun Tercihlerimi Düzenle</button>
        </div>
      `}
    `;
  }

  if (type === 'meet_friend') {
    const friends = (window.state.users || []).filter(u =>
      u.id !== me.id && (me.followingIds || []).includes(u.id) && !window.isUserBlockedEitherWay(me.id, u.id)
    );
    const ctx = window.ui.meetFriendCtx || {};
    const friend = window.getUser(ctx.friendId);
    const compat = friend ? window.computeSocialCompatibility(me, friend) : { commonGames: [] };
    const selectedGame = window.getSocialGame(ctx.gameId);
    const rooms = ctx.gameId ? window.getAccessibleRoomsForSocialGame(ctx.gameId) : [];

    return `
      <div class="sheet-header">
        <div class="sheet-title">🤝 Arkadaşınla Buluş</div>
        <button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button>
      </div>
      <div style="font-size:11.5px;color:var(--text-secondary);">Ortak sevdiğiniz oyunların sohbet odalarında arkadaşlarınla kolayca buluş.</div>

      ${friends.length ? `
        <div style="font-size:11.5px;font-weight:700;color:var(--text-secondary);">1. Arkadaş Seç</div>
        <div style="display:flex;gap:8px;overflow-x:auto;padding-bottom:4px;">
          ${friends.map(f => {
            const act = ctx.friendId === f.id;
            return `
              <button class="${act ? 'btn-primary' : 'btn-secondary'}" style="flex-direction:column;gap:4px;padding:8px 11px;min-width:78px;flex-shrink:0;" onclick="window.selectMeetFriend('${f.id}')">
                ${window.renderUserAvatar(f, 34, false)}
                <span style="font-size:10.5px;max-width:68px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${window.esc(f.name)}</span>
              </button>`;
          }).join('')}
        </div>

        ${friend ? `
          <div style="font-size:11.5px;font-weight:700;color:var(--text-secondary);">2. Ortak Oyun Seç (${window.esc(friend.name)})</div>
          ${compat.commonGames.length ? `
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px;">
              ${compat.commonGames.map(gid => {
                const g = window.getSocialGame(gid);
                if (!g) return '';
                const act = ctx.gameId === g.id;
                return `<button class="${act ? 'btn-primary' : 'btn-secondary'}" style="padding:10px;justify-content:flex-start;gap:7px;font-size:12px;" onclick="window.selectMeetGame('${g.id}')"><span style="font-size:18px;">${g.icon}</span><span>${window.esc(g.name)}</span></button>`;
              }).join('')}
            </div>

            <div style="font-size:11.5px;font-weight:700;color:var(--text-secondary);">3. Önerilen Sohbet Odaları</div>
            <div style="display:flex;flex-direction:column;gap:6px;max-height:170px;overflow-y:auto;">
              ${rooms.length ? rooms.map(r => {
                const occ = (r.seats || []).filter(Boolean).length;
                const act = ctx.roomId === r.id;
                return `
                  <button class="${act ? 'btn-primary' : 'btn-secondary'}" style="padding:9px 11px;justify-content:space-between;text-align:left;" onclick="window.ui.meetFriendCtx.roomId='${r.id}';window.renderOverlays();">
                    <span><strong>${window.esc(r.name)}</strong><br/><span style="font-size:10px;opacity:0.8;">ODA ID: ${window.esc(r.roomCode || '')}</span></span>
                    <span class="badge-pill emerald" style="font-size:10px;">${occ}/${r.maxUsers || 10}</span>
                  </button>`;
              }).join('') : `<div class="list-card" style="font-size:11.5px;color:var(--text-secondary);">Bu oyun için şu an açık sohbet odası yok.</div>`}
            </div>

            ${selectedGame && ctx.roomId ? `
              <div style="padding:9px 11px;border-radius:11px;background:rgba(168,85,247,0.12);border:1px solid rgba(168,85,247,0.32);font-size:11.5px;color:#f3e8ff;">
                “Sen ve <strong>${window.esc(friend.name)}</strong> ${window.esc(selectedGame.name)} seviyorsunuz! Birlikte ${window.esc(selectedGame.name)} sohbet odasında buluşmaya ne dersiniz?”
              </div>
              <button class="btn-gold" style="width:100%;padding:12px;font-size:13px;" onclick="window.sendMeetFriendInvite()">🤝 Davet Gönder</button>
            ` : ''}
          ` : `
            <div class="list-card" style="font-size:11.5px;color:var(--text-secondary);text-align:center;padding:14px;">
              ${window.esc(friend.name)} ile henüz ortak oyununuz görünmüyor.
            </div>
          `}
        ` : ''}
      ` : `
        <div class="list-card" style="flex-direction:column;text-align:center;gap:7px;padding:20px;">
          <div style="font-size:26px;">🤝</div>
          <div style="font-weight:700;font-size:13px;">Henüz takip ettiğin arkadaş yok</div>
          <button class="btn-primary" style="padding:7px 14px;font-size:11.5px;" onclick="window.openDiscoverUsersModal('recommended')">Kullanıcıları Keşfet</button>
        </div>
      `}
    `;
  }

  if (type === 'social_prefs') {
    const myGames = new Set(me.favoriteGames || []);
    const myInts = new Set(me.interests || []);
    return `
      <div class="sheet-header">
        <div class="sheet-title">🎮 Oyun & İlgi Tercihlerim</div>
        <button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button>
      </div>
      <div style="font-size:11.5px;color:var(--text-secondary);">Sevdiğin oyunları ve ilgi alanlarını seç; sosyal uyum ve oda önerileri bu verilere göre hesaplanır.</div>
      <div style="font-size:11.5px;font-weight:700;color:#fff;">Sevdiğim Oyunlar (${myGames.size}/12)</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
        ${window.SOCIAL_GAMES.map(g => {
          const on = myGames.has(g.id);
          return `<button class="${on ? 'btn-primary' : 'btn-secondary'}" style="padding:8px 10px;justify-content:flex-start;gap:6px;font-size:11.5px;" onclick="window.toggleMySocialGame('${g.id}')">${g.icon} ${window.esc(g.name)} ${on ? '✓' : ''}</button>`;
        }).join('')}
      </div>
      <div style="font-size:11.5px;font-weight:700;color:#fff;margin-top:4px;">İlgi Alanlarım (${myInts.size}/10)</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
        ${window.SOCIAL_INTERESTS.map(i => {
          const on = myInts.has(i.id);
          return `<button class="${on ? 'btn-primary' : 'btn-secondary'}" style="padding:8px 10px;justify-content:flex-start;gap:6px;font-size:11.5px;" onclick="window.toggleMySocialInterest('${i.id}')">${i.icon} ${window.esc(i.name)} ${on ? '✓' : ''}</button>`;
        }).join('')}
      </div>
      <button class="btn-gold" style="width:100%;padding:11px;margin-top:4px;" onclick="window.openDiscoverUsersModal('same_games')">Kaydet ve Kullanıcıları Keşfet</button>
    `;
  }

  return '';
};
