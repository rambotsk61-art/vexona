/* 5 Primary Tab Screens for VEXONA: Discover, Messages, Feed, Store, Profile */

window.renderDiscoverScreen = function() {
  const me = window.getMe();
  const today = new Date().toISOString().slice(0, 10);
  const dailyReady = window.state.dailyClaimedDate !== today;

  // Sort popular users based on active filter
  const users = [...window.state.users].filter(u => u.id !== me.id || true);
  if (window.state.discoverFilter === 'weekly') {
    users.sort((a, b) => (b.popularity + b.protection) - (a.popularity + a.protection));
  } else if (window.state.discoverFilter === 'gifted') {
    users.sort((a, b) => (b.giftsReceived || 0) - (a.giftsReceived || 0));
  } else {
    users.sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
  }

  const q = (window.ui.searchQuery || '').trim().toLowerCase();
  const activeRooms = window.state.rooms.filter(r => !r.locked && (!q || r.name.toLowerCase().includes(q) || r.desc.toLowerCase().includes(q)));
  const newRooms = window.state.rooms.filter(r => r.isNew && (!q || r.name.toLowerCase().includes(q)));
  const visibleCats = q ? window.VEXONA_CATEGORIES.filter(c => c.name.toLowerCase().includes(q) || c.sub.toLowerCase().includes(q)) : window.VEXONA_CATEGORIES;
  const visibleUsers = q ? users.filter(u => u.name.toLowerCase().includes(q) || u.username.toLowerCase().includes(q)) : users;
  const recommended = window.state.users.filter(u => u.id !== me.id && !(me.followingIds || []).includes(u.id) && !(window.state.blockedUsers || []).includes(u.id)).slice(0, 3);

  const onlineFriendsCount = window.state.users.filter(u => u.id !== me.id && u.online && !(window.state.blockedUsers || []).includes(u.id)).length;

  return `
  <div class="screen-pad">
    <!-- 3 Equal Circular Shortcuts: Görevler, Ailem, Sıralama -->
    <section class="discover-circles-row" aria-label="Hızlı erişim">
      <button class="discover-circle-btn" onclick="window.openModal('quests')" aria-label="Görevler">
        <div class="discover-circle-icon circle-quests">🎯</div>
        <span class="discover-circle-lbl">Görevler</span>
      </button>
      <button class="discover-circle-btn" onclick="window.FAMILY ? window.FAMILY.openFamilyHub() : window.openModal('family_hub')" aria-label="Ailem">
        <div class="discover-circle-icon circle-family">
          ${typeof window.renderFamilyBadgeSvg === 'function' ? window.renderFamilyBadgeSvg('married', 30) : '💍'}
        </div>
        <span class="discover-circle-lbl">Ailem</span>
      </button>
      <button class="discover-circle-btn" onclick="window.openModal('leaderboard')" aria-label="Sıralama">
        <div class="discover-circle-icon circle-trophy">🏆</div>
        <span class="discover-circle-lbl">Sıralama</span>
      </button>
    </section>
    <div style="display:flex;justify-content:flex-end;margin:-2px 4px 2px;">
      <button type="button" onclick="window.openModal('report_menu')" aria-label="Sorun Bildir" style="display:inline-flex;align-items:center;gap:5px;padding:4px 10px 4px 5px;border-radius:99px;background:rgba(244,63,94,0.12);border:1px solid rgba(251,113,133,0.35);color:#fecdd3;font-size:10.5px;font-weight:800;letter-spacing:0.02em;cursor:pointer;">
        <span style="width:17px;height:17px;border-radius:50%;background:rgba(244,63,94,0.88);color:#fff;font-size:11px;font-weight:900;display:inline-flex;align-items:center;justify-content:center;line-height:1;">!</span>
        <span>SORUN BİLDİR</span>
      </button>
    </div>

    <!-- 8 Equal Room Entry Cards (4 rows x 2 columns) — moved up & renamed -->
    <section>
      ${(() => {
        const myOpenCount = (window.state.rooms || []).filter(r => r && r.ownerId === me.id).length;
        const activeCount = (window.state.rooms || []).filter(r => window.isRoomOccupied ? window.isRoomOccupied(r) : (r.seats || []).some(Boolean)).length;
        const emptyCount = Math.max(0, (window.state.rooms || []).length - activeCount);
        return `
      <div class="section-header" style="flex-direction:column;align-items:stretch;gap:7px;">
        <h2 class="section-title" style="font-size:18.5px;font-weight:800;letter-spacing:-0.01em;">💬 Toplu Sohbet Odaları</h2>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;">
          <button class="badge-pill cyan" style="cursor:pointer;border:1px solid rgba(34,211,238,0.45);padding:4px 9px;" onclick="window.openModal('my_rooms')" title="Oda Yönetimi">Oda Yönetimi</button>
          <button class="section-link" style="white-space:nowrap;" onclick="window.openModal('create_room')">+ Oda Aç (${myOpenCount}/4)</button>
        </div>
      </div>`;
      })()}
      <div class="category-bento">
        ${visibleCats.length ? visibleCats.map(cat => cat.empty ? `
          <button class="cat-card cat-empty" onclick="window.showToast('Bu sohbet alanı yakında eklenecek ✨')" aria-label="Boş alan">
            <div class="cat-empty-inner">
              <span class="cat-empty-plus">+</span>
              <span class="cat-empty-label">Yakında</span>
            </div>
          </button>
        ` : `
          <button class="cat-card" onclick="window.openCategoryActionModal('${cat.id}')">
            <img src="${cat.img}" alt="${window.esc(cat.name)}" loading="lazy" />
            <div class="cat-overlay"></div>
            <div class="cat-content">
              <div class="cat-badge">${cat.emoji}</div>
              <div class="cat-title">${window.esc(cat.name)}</div>
              <div class="cat-sub">${window.esc(cat.sub)}</div>
            </div>
          </button>
        `).join('') : `<div class="list-card" style="grid-column:span 2;"><span style="color:var(--text-secondary);font-size:12px;">Aramanla eşleşen kategori bulunamadı.</span></div>`}
      </div>
    </section>

    <!-- New Rooms Section (compact mini-cards, max 4 rooms per user) -->
    <section>
      ${(() => {
        const shownRooms = (newRooms.length ? newRooms : activeRooms);
        return `
      <div class="section-header">
        <h2 class="section-title">✨ Yeni Açılan Odalar</h2>
      </div>
      <div class="h-scroll" style="gap:8px;">
        ${shownRooms.map((r, idx) => {
          const owner = window.getUser(r.ownerId);
          return `
          <div class="room-card" style="min-width:148px;max-width:162px;scroll-snap-align:start;border-radius:14px;" onclick="window.joinVoiceRoom('${r.id}')">
            <div class="room-card-cover" style="height:50px;">
              <img src="${r.cover}" alt="${window.esc(r.name)}" />
              <span class="room-live-tag" style="background:${idx === 0 ? 'rgba(245,158,11,0.94)' : 'rgba(16,185,129,0.92)'};font-size:8.5px;padding:2px 6px;">${idx === 0 ? 'SON' : 'YENİ'}</span>
            </div>
            <div class="room-card-body" style="padding:7px 8px;gap:4px;">
              <div class="room-title" style="font-size:11.5px;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${window.esc(r.name)}</div>
              <div style="display:flex;align-items:center;gap:4px;font-size:10px;color:var(--text-secondary);">
                ${window.renderUserAvatar(owner, 16, false)}
                <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${window.esc(owner?.name || 'Kullanıcı')}</span>
              </div>
            </div>
          </div>`;
        }).join('') || `<div class="list-card" style="min-width:100%;font-size:12px;color:var(--text-secondary);">Henüz yeni açılan oda yok. İlk odayı sen aç!</div>`}
      </div>`;
      })()}
    </section>

    <!-- Latest Gift Senders Section (only gifts received by current user) -->
    <section>
      ${(() => {
        const recentGifts = (window.state.giftHistory || []).filter(gh => {
          const isToMe = gh.recipientId === me.id || gh.to === me.name;
          const isFromOther = (gh.senderId && gh.senderId !== me.id) || (gh.from && gh.from !== me.name);
          return isToMe && isFromOther;
        }).slice(0, 5);
        return `
      <div class="section-header">
        <h2 class="section-title">🎁 En Son Hediye Atanlar</h2>
      </div>
      <div style="display:flex;flex-direction:column;gap:7px;">
        ${recentGifts.length ? recentGifts.map(gh => {
          const sender = gh.senderId ? window.getUser(gh.senderId) : (window.state.users.find(u => u.name === gh.from) || null);
          const senderName = sender?.name || gh.from || 'Kullanıcı';
          const cost = gh.totalCost ?? gh.cost ?? 0;
          const timeLbl = gh.ts || gh.time || '';
          return `
          <div class="list-card" style="padding:9px 11px;cursor:${sender ? 'pointer' : 'default'};" ${sender ? `onclick="window.openUserProfileModal('${sender.id}')"` : ''}>
            <div class="list-card-left" style="gap:9px;min-width:0;">
              ${sender ? window.renderUserAvatar(sender, 36, true) : `<div style="width:36px;height:36px;border-radius:50%;background:rgba(167,139,250,0.2);display:flex;align-items:center;justify-content:center;">🎁</div>`}
              <div style="min-width:0;">
                <div class="list-card-title" style="font-size:12.5px;">${window.esc(senderName)}${sender ? window.renderGenderBadge(sender) : ''}</div>
                <div class="list-card-sub" style="font-size:11px;display:flex;align-items:center;gap:4px;">${typeof window.renderGiftIcon === 'function' ? window.renderGiftIcon(gh, 18) : (gh.icon || '🎁')} <span>${window.esc(gh.name || 'Hediye')}${(gh.qty || 1) > 1 ? ` ×${gh.qty}` : ''}${timeLbl ? ` • ${window.esc(timeLbl)}` : ''}</span></div>
              </div>
            </div>
            <span class="badge-pill amber" style="font-size:10.5px;white-space:nowrap;">${cost.toLocaleString('tr-TR')} Loby Gold</span>
          </div>`;
        }).join('') : `
          <div class="list-card" style="padding:12px;">
            <span style="font-size:12px;color:var(--text-secondary);">Henüz sana gönderilen hediye yok.</span>
          </div>`}
      </div>`;
      })()}
    </section>

    <!-- Recommended Friends -->
    <section>
      <div class="section-header">
        <h2 class="section-title">🤝 Önerilen Arkadaşlar</h2>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${recommended.length ? recommended.map(u => `
          <div class="list-card">
            <div class="list-card-left" style="cursor:pointer;" onclick="window.openUserProfileModal('${u.id}')">
              ${window.renderUserAvatar(u, 42, true)}
              <div style="min-width:0;">
                <div class="list-card-title">${window.esc(u.name)}${window.renderGenderBadge(u)} <span class="badge-pill">Sv.${u.level}</span></div>
                <div class="list-card-sub">${window.esc(u.bio)}</div>
              </div>
            </div>
            <button class="btn-primary" style="padding:6px 12px;font-size:11.5px;" onclick="window.toggleFollow('${u.id}')">Takip Et</button>
          </div>
        `).join('') : `<div class="list-card"><span style="color:var(--text-secondary);font-size:12.5px;">Tüm önerilen kullanıcıları takip ediyorsun!</span></div>`}
      </div>
    </section>

  </div>`;
};

window.renderRoomCard = function(room) {
  const cat = window.getCat(room.categoryId);
  const seated = room.seats.filter(Boolean);
  const emptyCount = room.maxUsers - seated.length;
  return `
    <div class="room-card" onclick="window.joinVoiceRoom('${room.id}')">
      <div class="room-card-cover">
        <img src="${room.cover}" alt="${window.esc(room.name)}" />
        <span class="room-live-tag"><span class="live-pulse"></span>CANLI</span>
        <span class="room-count-tag">👥 ${seated.length}/${room.maxUsers} • ${emptyCount} boş</span>
      </div>
      <div class="room-card-body">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div class="room-title">${room.isPrivate ? '🔒 ' : ''}${window.esc(room.name)}</div>
          <span class="badge-pill">${cat.emoji} ${window.esc(cat.name)}</span>
        </div>
        <div class="room-desc">${window.esc(room.desc)}</div>
        <div class="room-footer">
          <div class="avatar-stack">
            ${seated.slice(0, 4).map(s => window.renderUserAvatar(window.getUser(s.userId), 26, false)).join('')}
          </div>
          <span style="font-size:11.5px;font-weight:700;color:var(--accent-cyan);">Odaya Katıl →</span>
        </div>
      </div>
    </div>`;
};

/* 2. MESSAGES SCREEN */
window.renderMessagesScreen = function() {
  if (typeof window.ensureFollowRequestState === 'function') window.ensureFollowRequestState();
  const me = window.getMe();
  const filter = window.ui.messagesFilter || 'chats';
  const dmRequests = (window.state.conversations || []).filter(c => c.request);
  const followReqs = Array.isArray(window.state.followRequests) ? window.state.followRequests : [];
  const totalUnreadDm = (window.state.conversations || []).reduce((sum, c) => sum + (Number(c.unread) || 0), 0);
  const convs = (window.state.conversations || []).filter(c => filter === 'requests' ? c.request : !c.request);
  const friends = window.state.users.filter(u => u.id !== me.id && (me.followingIds || []).includes(u.id));
  const requireApproval = window.state.privacySettings?.requireFollowApproval !== false;

  return `
  <div class="screen-pad">
    <div class="section-header" style="margin-bottom:0;">
      <h1 class="section-title" style="font-size:18px;display:flex;align-items:center;gap:8px;">
        💬 Mesajlar
        ${totalUnreadDm > 0 ? `<span class="badge-pill rose" style="font-size:11px;padding:2px 8px;">${totalUnreadDm}</span>` : ''}
      </h1>
      <span class="badge-pill emerald">${window.state.users.filter(u => u.online).length} Çevrimiçi</span>
    </div>

    ${typeof window.renderDiscoverMessagesBar === 'function' ? window.renderDiscoverMessagesBar() : ''}

    <div class="pill-tabs" style="margin-bottom:2px;">
      <button class="pill-tab ${filter === 'chats' ? 'active' : ''}" onclick="window.setMessagesFilter('chats')">Sohbetler${totalUnreadDm > 0 ? ` (${totalUnreadDm})` : ''}</button>
      <button class="pill-tab ${filter === 'requests' ? 'active' : ''}" onclick="window.setMessagesFilter('requests')">İstekler (${dmRequests.length + followReqs.length})</button>
      <button class="pill-tab ${filter === 'friends' ? 'active' : ''}" onclick="window.setMessagesFilter('friends')">Takip Edilenler</button>
      <button class="pill-tab ${filter === 'blocked' ? 'active' : ''}" onclick="window.setMessagesFilter('blocked')">Engellenenler${(window.state.blockedUsers || []).length ? ` (${(window.state.blockedUsers || []).length})` : ''}</button>
    </div>

    ${filter === 'blocked' ? (() => {
      const blockedIds = Array.isArray(window.state.blockedUsers) ? window.state.blockedUsers : [];
      return `
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${blockedIds.length ? blockedIds.map(bid => {
          const bu = window.getUser(bid) || { id: bid, name: 'Kullanıcı', username: '' };
          return `
          <div class="list-card" style="padding:10px 12px;gap:8px;">
            <div class="list-card-left" style="flex:1;min-width:0;">
              ${window.renderUserAvatar(bu, 42, true)}
              <div style="min-width:0;">
                <div class="list-card-title" style="font-size:13px;">${window.esc(bu.name || 'Kullanıcı')}${window.renderGenderBadge(bu)}</div>
                <div class="list-card-sub" style="font-size:11px;">${bu.username ? window.esc(bu.username) + ' • ' : ''}Engellendi</div>
              </div>
            </div>
            <button type="button" class="btn-secondary" style="padding:6px 11px;font-size:11.5px;white-space:nowrap;flex-shrink:0;" onclick="window.unblockUser('${window.SENTINEL ? window.SENTINEL.escAttr(bid) : window.esc(bid)}')">Engeli Kaldır</button>
          </div>`;
        }).join('') : `<div class="list-card"><span style="color:var(--text-secondary);font-size:12px;">Engellediğin kullanıcı bulunmuyor.</span></div>`}
      </div>`;
    })() : filter === 'friends' ? `
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${friends.length ? friends.map(u => `
          <div class="list-card">
            <div class="list-card-left">
              <div style="position:relative;">
                ${window.renderUserAvatar(u, 44, true)}
                <span style="position:absolute;bottom:1px;right:1px;width:11px;height:11px;border-radius:50%;background:${u.online ? '#10b981' : '#64748b'};border:2px solid var(--bg-surface);"></span>
              </div>
              <div>
                <div class="list-card-title">${window.esc(u.name)}${window.renderGenderBadge(u)}</div>
                <div class="list-card-sub">${u.online ? 'Çevrimiçi' : 'Son görülme yakın zamanda'}</div>
              </div>
            </div>
            <button class="btn-primary" style="padding:7px 12px;font-size:12px;" onclick="window.openDirectChat('${u.id}')">Yaz</button>
          </div>
        `).join('') : `<div class="list-card"><span style="color:var(--text-secondary);">Henüz kimseyi takip etmiyorsun.</span></div>`}
      </div>
    ` : filter === 'requests' ? `
      <div style="display:flex;flex-direction:column;gap:10px;">
        <div class="list-card" style="padding:10px 12px;gap:10px;align-items:center;justify-content:space-between;">
          <div style="min-width:0;">
            <div class="list-card-title" style="font-size:12.5px;">${requireApproval ? '🔐 Takip İsteği Onayı Açık' : '🌍 Doğrudan Takip Açık'}</div>
            <div class="list-card-sub" style="font-size:11px;">${requireApproval ? 'Seni takip etmek isteyenler onayına düşer.' : 'Herkes istek göndermeden seni takip edebilir.'}</div>
          </div>
          <button type="button" class="${requireApproval ? 'btn-primary' : 'btn-secondary'}" style="padding:6px 10px;font-size:11px;white-space:nowrap;flex-shrink:0;" onclick="window.toggleFollowApprovalSetting()">${requireApproval ? 'İsteksiz Yap' : 'İstek Aç'}</button>
        </div>

        <div style="font-size:12px;font-weight:700;color:var(--text-secondary);">Takip İstekleri (${followReqs.length})</div>
        ${followReqs.length ? followReqs.map(req => {
          const u = window.getUser(req.fromUserId) || { id: req.fromUserId, name: req.fromName || 'Kullanıcı' };
          return `
          <div class="list-card" style="padding:10px 12px;gap:8px;">
            <div class="list-card-left" style="flex:1;min-width:0;cursor:pointer;" onclick="window.openUserProfileModal('${window.SENTINEL.escAttr(u.id)}')">
              ${window.renderUserAvatar(u, 42, true)}
              <div style="min-width:0;">
                <div class="list-card-title" style="font-size:13px;">${window.esc(u.name || req.fromName || 'Kullanıcı')}</div>
                <div class="list-card-sub" style="font-size:11px;">Seni takip etmek istiyor${req.time ? ` • ${window.esc(req.time)}` : ''}</div>
              </div>
            </div>
            <div style="display:flex;gap:6px;flex-shrink:0;">
              <button type="button" style="background:#10b981;color:#fff;border:none;border-radius:10px;padding:7px 11px;font-size:11.5px;font-weight:800;cursor:pointer;" onclick="window.acceptFollowRequest('${window.SENTINEL.escAttr(req.id)}')">Kabul Et</button>
              <button type="button" style="background:#ef4444;color:#fff;border:none;border-radius:10px;padding:7px 11px;font-size:11.5px;font-weight:800;cursor:pointer;" onclick="window.rejectFollowRequest('${window.SENTINEL.escAttr(req.id)}')">Reddet</button>
            </div>
          </div>`;
        }).join('') : `<div class="list-card"><span style="color:var(--text-secondary);font-size:12px;">Bekleyen takip isteğin bulunmuyor.</span></div>`}

        <div style="font-size:12px;font-weight:700;color:var(--text-secondary);margin-top:4px;">Mesaj İstekleri (${convs.length})</div>
        ${convs.length ? convs.map(c => {
          const u = window.getUser(c.userId);
          const last = c.messages[c.messages.length - 1] || { text: '', time: '' };
          return `
            <div class="list-card" style="cursor:pointer;" onclick="window.openDirectChat('${u.id}')">
              <div class="list-card-left" style="flex:1;">
                <div style="position:relative;">
                  ${window.renderUserAvatar(u, 46, true)}
                  <span style="position:absolute;bottom:1px;right:1px;width:11px;height:11px;border-radius:50%;background:${u.online ? '#10b981' : '#64748b'};border:2px solid var(--bg-surface);"></span>
                </div>
                <div style="min-width:0;flex:1;">
                  <div class="list-card-title">${window.esc(u.name)}${window.renderGenderBadge(u)} <span style="font-size:10.5px;color:var(--text-muted);font-weight:500;margin-left:auto;">${window.esc(last.time)}</span></div>
                  <div class="list-card-sub">${last.from === 'me' ? '✓✓ ' : ''}${window.esc(last.text)}</div>
                </div>
              </div>
              ${c.unread ? `<span class="badge-pill rose">${c.unread}</span>` : ''}
            </div>
          `;
        }).join('') : `<div class="list-card"><span style="color:var(--text-secondary);font-size:12px;">Bekleyen mesaj isteğin bulunmuyor.</span></div>`}
      </div>
    ` : `
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${convs.length ? convs.map(c => {
          const u = window.getUser(c.userId);
          const last = c.messages[c.messages.length - 1] || { text: '', time: '' };
          return `
            <div class="list-card" style="cursor:pointer;" onclick="window.openDirectChat('${u.id}')">
              <div class="list-card-left" style="flex:1;">
                <div style="position:relative;">
                  ${window.renderUserAvatar(u, 46, true)}
                  <span style="position:absolute;bottom:1px;right:1px;width:11px;height:11px;border-radius:50%;background:${u.online ? '#10b981' : '#64748b'};border:2px solid var(--bg-surface);"></span>
                </div>
                <div style="min-width:0;flex:1;">
                  <div class="list-card-title">${window.esc(u.name)}${window.renderGenderBadge(u)} <span style="font-size:10.5px;color:var(--text-muted);font-weight:500;margin-left:auto;">${window.esc(last.time)}</span></div>
                  <div class="list-card-sub">${last.from === 'me' ? '✓✓ ' : ''}${window.esc(last.text)}</div>
                </div>
              </div>
              ${c.unread ? `<span class="badge-pill rose">${c.unread}</span>` : ''}
            </div>
          `;
        }).join('') : `<div class="list-card"><span style="color:var(--text-secondary);">Bu bölümde mesaj bulunmuyor.</span></div>`}
      </div>
    `}
  </div>`;
};

/* 3. SOCIAL FEED SCREEN */
window.renderFeedScreen = function() {
  if (typeof window.pruneExpiredPosts === 'function') window.pruneExpiredPosts();
  const me = window.getMe();
  const rawFtab = window.ui.feedFilter || 'all';
  const ftab = rawFtab === 'saved' ? 'pk_aura' : rawFtab;
  const activePkRooms = (window.state.rooms || []).filter(r =>
    r && r.pkBattle && r.pkBattle.status === 'active' &&
    (!window.PK_BATTLE || typeof window.PK_BATTLE.getRemainingSec !== 'function' || window.PK_BATTLE.getRemainingSec(r.pkBattle) > 0)
  );
  const blocked = window.state.blockedUsers || [];
  let posts = window.state.posts.filter(p =>
    typeof window.canViewerSeeLocalItem === 'function'
      ? window.canViewerSeeLocalItem(p.userId, p.visibility || 'followers', 'post')
      : !blocked.includes(p.userId)
  );
  if (ftab === 'popular') {
    posts = [...posts].sort((a, b) => b.likes - a.likes);
  }

  return `
  <div class="screen-pad">
    <div class="section-header" style="margin-bottom:0;gap:6px;">
      <h1 class="section-title" style="font-size:18px;">📰 Sosyal Akış</h1>
      <div style="display:flex;gap:6px;">
        <button class="btn-secondary" style="padding:6px 10px;font-size:11.5px;" onclick="window.openModal('privacy_settings')">🔒 Gizlilik</button>
        <button class="btn-primary" style="padding:6px 12px;font-size:12px;" onclick="window.openEcoNewPost()">+ Paylaş</button>
      </div>
    </div>

    <!-- Profiles of users with active (non-expired, 7-day) posts -->
    ${typeof window.renderActivePostersStrip === 'function' ? window.renderActivePostersStrip() : ''}

    <!-- Hashtag Discovery, Pending Meet Requests & Smart People Discovery -->
    ${typeof window.renderFeedDiscoveryHeader === 'function' ? window.renderFeedDiscoveryHeader() : ''}

    <div class="pill-tabs" style="margin-bottom:2px;">
      <button class="pill-tab ${ftab === 'all' ? 'active' : ''}" onclick="window.setFeedFilter('all')">Takip Ettiklerim</button>
      <button class="pill-tab ${ftab === 'popular' ? 'active' : ''}" onclick="window.setFeedFilter('popular')">En Beğenilen</button>
      <button class="pill-tab ${ftab === 'pk_aura' ? 'active' : ''}" onclick="window.setFeedFilter('pk_aura')">⚔️ PK Aura${activePkRooms.length ? ` (${activePkRooms.length})` : ''}</button>
    </div>

    <div style="display:flex;flex-direction:column;gap:12px;">
      ${ftab === 'pk_aura' ? (activePkRooms.length ? activePkRooms.map(r => {
        const pk = r.pkBattle;
        const owner = window.getUser(r.ownerId) || { id: r.ownerId, name: 'Oda Sahibi' };
        const leftU = window.getUser(pk.leftUserId) || { id: pk.leftUserId, name: pk.leftSnapshot?.name || 'Sol' };
        const rightU = window.getUser(pk.rightUserId) || { id: pk.rightUserId, name: pk.rightSnapshot?.name || 'Sağ' };
        const rem = (window.PK_BATTLE && typeof window.PK_BATTLE.getRemainingSec === 'function') ? window.PK_BATTLE.getRemainingSec(pk) : 0;
        const mult = (window.PK_BATTLE && typeof window.PK_BATTLE.getMultiplierForRemaining === 'function') ? window.PK_BATTLE.getMultiplierForRemaining(rem) : 1;
        const timeTxt = (window.PK_BATTLE && typeof window.PK_BATTLE.formatCountdown === 'function') ? window.PK_BATTLE.formatCountdown(rem) : '00:00';
        return `
        <div class="post-card" style="border-color:rgba(251,191,36,0.5);background:linear-gradient(155deg,rgba(30,14,58,0.92),rgba(15,23,42,0.95));gap:10px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <span class="badge-pill amber" style="font-weight:900;">⚔️ CANLI PK • ${mult}X</span>
            <span style="font-size:12px;font-weight:900;color:#fde047;letter-spacing:0.04em;">⏱ ${timeTxt}</span>
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
            <div style="min-width:0;flex:1;">
              <div style="font-size:15px;font-weight:800;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${window.esc(r.name || 'Sohbet Odası')}</div>
              ${r.roomCode ? `<div style="font-size:10.5px;color:#67e8f9;font-weight:700;">Oda ID: ${window.esc(r.roomCode)}</div>` : ''}
            </div>
            <button type="button" class="btn-gold" style="padding:7px 12px;font-size:11.5px;font-weight:900;white-space:nowrap;" onclick="window.joinVoiceRoom('${window.esc(r.id)}')">Odaya Katıl →</button>
          </div>
          <div style="display:flex;align-items:center;gap:8px;padding:7px 9px;border-radius:10px;background:rgba(255,255,255,0.05);border:1px solid rgba(148,163,184,0.2);">
            ${window.renderUserAvatar(owner, 30, false)}
            <div style="min-width:0;flex:1;">
              <div style="font-size:10px;color:#94a3b8;font-weight:700;">Oda Sahibi</div>
              <div style="font-size:12.5px;color:#fff;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${window.esc(owner.name)}</div>
            </div>
            <span class="badge-pill" style="font-size:10px;color:#cbd5e1;">${window.esc(leftU.name)} ${(Number(pk.leftScore) || 0).toLocaleString('tr-TR')} vs ${(Number(pk.rightScore) || 0).toLocaleString('tr-TR')} ${window.esc(rightU.name)}</span>
          </div>
        </div>`;
      }).join('') : `<div class="list-card" style="flex-direction:column;text-align:center;gap:8px;padding:22px;">
        <span style="font-size:28px;">⚔️</span>
        <span style="color:#fff;font-size:13px;font-weight:800;">Şu anda aktif PK Aura savaşı yok</span>
        <span style="color:var(--text-secondary);font-size:11.5px;">Herhangi bir odada PK başlatıldığında oda adı ve oda sahibi burada canlı olarak görünür; PK bitince otomatik silinir.</span>
      </div>`) : posts.length ? posts.map(p => {
        const u = window.getUser(p.userId);
        const isFollowing = (me.followingIds || []).includes(u.id);
        const eco = typeof window.renderPostEcosystemExtras === 'function'
          ? window.renderPostEcosystemExtras(p, u, me)
          : { galleryHtml: p.img ? `<img class="post-img" src="${p.img}" alt="Gönderi görseli" loading="lazy" />` : '', tagsHtml: '', meetBarHtml: '' };
        let pollHtml = '';
        if (p.poll && Array.isArray(p.poll.options)) {
          const totalVotes = p.poll.options.reduce((s, o) => s + (o.votes || 0), 0) || 1;
          pollHtml = `<div class="poll-box">
            <div class="poll-title">📊 ${window.esc(p.poll.question || 'Anket')} <span style="color:var(--text-muted);font-weight:500;">• ${totalVotes} oy</span></div>
            ${p.poll.options.map((opt, idx) => {
              const pct = Math.round(((opt.votes || 0) / totalVotes) * 100);
              const voted = p.poll.myVote === idx;
              return `<button class="poll-opt ${voted ? 'voted' : ''}" onclick="window.votePoll('${p.id}', ${idx})">
                <span class="poll-bar" style="width:${p.poll.myVote !== null && p.poll.myVote !== undefined ? pct : 0}%;"></span>
                <span class="poll-opt-lbl">${voted ? '✓ ' : ''}${window.esc(opt.label)}</span>
                <span class="poll-opt-pct">${p.poll.myVote !== null && p.poll.myVote !== undefined ? pct + '%' : ''}</span>
              </button>`;
            }).join('')}
          </div>`;
        }
        return `
        <article class="post-card">
          <div class="post-header">
            <div class="list-card-left" style="cursor:pointer;" onclick="window.openUserProfileModal('${u.id}')">
              ${window.renderUserAvatar(u, 38, true)}
              <div>
                <div class="list-card-title" style="font-size:13px;">${window.esc(u.name)}${window.renderGenderBadge(u)} <span class="badge-pill">Sv.${u.level}</span></div>
                <div class="list-card-sub">${window.esc(p.time)}</div>
              </div>
            </div>
            ${u.id !== me.id ? `<button class="${isFollowing ? 'btn-secondary' : 'btn-primary'}" style="padding:5px 10px;font-size:11px;" onclick="window.toggleFollow('${u.id}')">${isFollowing ? 'Takipte' : 'Takip Et'}</button>` : ''}
          </div>
          <p class="post-text">${window.esc(p.text)}</p>
          ${eco.tagsHtml}
          ${pollHtml}
          ${eco.galleryHtml}
          <div class="post-actions">
            <div style="display:flex;align-items:center;gap:4px;">
              <button class="post-action-btn ${p.liked ? 'active' : ''}" onclick="window.togglePostLike('${p.id}')">${p.liked ? '❤️' : '🤍'} ${p.likes}</button>
              <button class="post-action-btn" style="font-size:11px;opacity:0.9;padding:4px 6px;" onclick="window.openPostLikersModal && window.openPostLikersModal('${p.id}')">Beğeniler</button>
            </div>
            <button class="post-action-btn" onclick="window.openEcoCommentsModal ? window.openEcoCommentsModal('${p.id}') : window.openCommentsModal('${p.id}')">💬 ${p.comments.length} Yorumlar</button>
            <button class="post-action-btn" onclick="window.openExternalShareModal && window.openExternalShareModal('${p.id}')">📤 Paylaş</button>
          </div>
          ${eco.meetBarHtml}
        </article>`;
      }).join('') : `<div class="list-card" style="flex-direction:column;text-align:center;gap:8px;padding:18px;">
        <span style="font-size:26px;">📸</span>
        <span style="color:var(--text-secondary);font-size:12.5px;">${ftab === 'saved' ? 'Henüz kaydettiğin bir gönderi yok.' : 'İlk paylaşımını yaparak toplulukla tanışmaya başla!'}</span>
        ${ftab !== 'saved' ? `<button class="btn-primary" style="padding:7px 14px;font-size:12px;" onclick="window.openEcoNewPost()">+ İlk Paylaşımını Yap</button>` : ''}
      </div>`}
    </div>
  </div>`;
};

/* Legacy renderExchangeBoard moved to js/marketplace.js (renderMarketplaceBoard) */

/* 4. STORE SCREEN */
window.renderStoreScreen = function() {
  const me = window.getMe();
  const tab = window.state.storeTab || 'gifts';
  const today = new Date().toISOString().slice(0, 10);
  const wheelReady = window.state.luckyWheelLastDate !== today;

  return `
  <div class="screen-pad">
    <div class="section-header" style="margin-bottom:0;">
      <h1 class="section-title" style="font-size:18px;">🛍️ Mağaza</h1>
    </div>

    <button class="lucky-promo-card" onclick="window.openModal('lucky_wheel')">
      <span style="font-size:30px;">🎡</span>
      <div style="text-align:left;flex:1;min-width:0;">
        <div style="font-family:var(--font-display);font-size:14px;font-weight:700;color:#fff;">Günlük Şans Çarkı ${wheelReady ? '<span class="badge-pill emerald" style="margin-left:4px;">HAZIR</span>' : ''}</div>
        <div style="font-size:11.5px;color:#e9d5ff;">${wheelReady ? 'Bugünkü ücretsiz dönüşünü kullan, +500 Loby Gold\'a kadar kazan!' : 'Bugün çevirdin • Yarın tekrar dene'}</div>
      </div>
      <span style="font-weight:700;color:var(--accent-cyan);">Aç →</span>
    </button>
    <button class="daily-banner" style="width:100%;cursor:pointer;margin-top:8px;background:linear-gradient(135deg,rgba(124,58,237,0.34),rgba(245,158,11,0.22));border-color:rgba(251,191,36,0.45);" onclick="window.openModal('loby_pass')">
      <span style="font-size:28px;">🎟️</span>
      <div style="text-align:left;flex:1;min-width:0;">
        <div class="daily-banner-title" style="font-size:14px;">Aylık Loby Pass <span class="badge-pill amber" style="margin-left:4px;">149 ₺</span></div>
        <div style="font-size:11.5px;color:#fef3c7;">Görevlerle seviye atla, özel çerçeve, giriş efekti ve bonus Gold kazan!</div>
      </div>
      <span style="font-weight:700;color:#fde047;">Aç →</span>
    </button>

    <div class="pill-tabs" style="margin-bottom:2px;">
      <button class="pill-tab ${tab === 'exchange' ? 'active' : ''}" onclick="window.setStoreTab('exchange')">Oyun Hesabı Alım Satım</button>
      <button class="pill-tab ${tab === 'orbs' ? 'active' : ''}" onclick="window.setStoreTab('orbs')">Loby Gold Paketleri</button>
      <button class="pill-tab ${tab === 'gifts' ? 'active' : ''}" onclick="window.setStoreTab('gifts')">Dijital Hediyeler</button>
      <button class="pill-tab ${tab === 'avatar' ? 'active' : ''}" onclick="window.setStoreTab('avatar')">Avatar & Efekt</button>
      <button class="pill-tab ${tab === 'vip' ? 'active' : ''}" onclick="window.setStoreTab('vip')">VIP Üyelik</button>
    </div>

    ${tab === 'exchange' ? (typeof window.renderMarketplaceBoard === 'function' ? window.renderMarketplaceBoard() : window.renderExchangeBoard()) : tab === 'orbs' ? (() => {
      const gp = window.getGlobalPrefs ? window.getGlobalPrefs() : { country: 'TR', currency: 'TRY' };
      const cObj = (window.LOBI_COUNTRIES || []).find(c => c.code === gp.country) || { flag: '🌍', name: gp.country };
      return `
      <div style="display:flex;flex-direction:column;gap:9px;">
        ${window.GROWTH && typeof window.GROWTH.renderWelcomePackBanner === 'function' ? window.GROWTH.renderWelcomePackBanner() : ''}
        <div class="list-card" style="padding:9px 12px;background:rgba(34,230,255,0.08);border-color:rgba(34,230,255,0.28);">
          <div style="font-size:12px;font-weight:700;color:#cffafe;">${cObj.flag} ${window.esc(cObj.name)} • <span>${window.esc(gp.currency)}</span></div>
          <button class="btn-secondary" style="padding:4px 10px;font-size:11px;" onclick="window.openModal('global_settings')">🌐 Para Birimi / Ülke</button>
        </div>
        ${(window.LOBI_GLOBAL_PACKS || []).map(pk => {
          const q = window.quoteGlobalPack(pk.id);
          return `
          <div class="list-card" style="padding:12px;">
            <div class="list-card-left">
              <div style="width:42px;height:42px;border-radius:14px;background:rgba(245,158,11,0.16);display:flex;align-items:center;justify-content:center;">${window.VEXONA_ICONS.orb(24)}</div>
              <div>
                <div class="list-card-title">${pk.coins.toLocaleString('tr-TR')} Loby Gold ${pk.tag ? `<span class="badge-pill amber">${window.esc(pk.tag)}</span>` : ''}</div>
                <div class="list-card-sub" style="color:#fde68a;font-weight:700;">${pk.bonus ? `+${pk.bonus.toLocaleString('tr-TR')} Bonus • ` : ''}${q.source === 'regional' ? 'Yerel Fiyat' : 'Kur Dönüşümü'}</div>
              </div>
            </div>
            <button class="btn-gold" style="padding:7px 12px;font-size:12px;white-space:nowrap;" onclick="window.openGlobalCheckout('${pk.id}')">${window.esc(q.displaySubtotal)}</button>
          </div>`;
        }).join('')}
        <p style="font-size:11px;color:var(--text-muted);text-align:center;">Fiyatlar ISO 4217 & bölgesel vergi kurallarına göre hesaplanır; ödeme ekranında toplam tutar ve geçerli yöntemler gösterilir.</p>
      </div>`;
    })() : tab === 'gifts' ? (window.AURA_STORE && typeof window.AURA_STORE.renderStoreHtml === 'function' ? window.AURA_STORE.renderStoreHtml(false) : (window.renderGiftWorldStore ? window.renderGiftWorldStore() : '')) : tab === 'avatar' ? `
      <div class="grid-2">
        ${window.VEXONA_STORE_ITEMS.map(it => {
          const owned = (me.inventory || []).includes(it.id);
          return `
            <div class="store-card ${owned ? 'owned' : ''}">
              <span class="badge-pill" style="position:absolute;top:7px;right:7px;">${it.category}</span>
              <div style="font-size:32px;margin-top:6px;">${it.icon}</div>
              <div style="font-weight:700;font-size:12.5px;">${window.esc(it.name)}</div>
              <div class="store-price-tag">${owned ? '<span style="color:#6ee7b7;">Envanterde</span>' : `${window.VEXONA_ICONS.orb(13)} ${it.cost}`}</div>
              ${owned
                ? `<button class="btn-secondary" style="width:100%;padding:6px;font-size:11.5px;" onclick="window.equipStoreItem('${it.id}')">Kuşan</button>`
                : `<button class="btn-primary" style="width:100%;padding:6px;font-size:11.5px;" onclick="window.buyStoreItem('${it.id}')">Satın Al</button>`
              }
            </div>`;
        }).join('')}
      </div>
      ${window.GROWTH && typeof window.GROWTH.renderCosmeticsSection === 'function' ? window.GROWTH.renderCosmeticsSection() : ''}
    ` : (window.GROWTH && typeof window.GROWTH.renderVipTiersHtml === 'function' ? window.GROWTH.renderVipTiersHtml() : '')}
  </div>`;
};

/* 5. PROFILE SCREEN */
window.renderProfileScreen = function() {
  const me = window.getMe();
  const sub = window.state.profileSubTab || 'overview';
  const giftEntries = Object.entries(me.giftCollection || {});
  const popPct = Math.min(100, Math.round((me.popularity % 20000) / 200));
  const proPct = Math.min(100, Math.round((me.protection % 10000) / 100));
  const isVipActive = typeof window.flappyIsUserVipActive === 'function' ? window.flappyIsUserVipActive(me) : false;

  return `
  <div class="screen-pad">
    <section class="profile-hero${isVipActive ? ' vip-profile-card' : ''}">
      <div class="profile-dual-visual">
        <div style="display:flex;flex-direction:column;gap:6px;min-width:0;flex:1;">
          <div style="display:flex;align-items:center;gap:10px;">
            <div style="position:relative;flex-shrink:0;">
              <div role="button" tabindex="0" title="Profil fotoğrafını görüntüle" onclick="window.flappyOpenProfilePhoto && window.flappyOpenProfilePhoto('${window.SENTINEL.escAttr(me.id)}')" style="border-radius:50%;display:flex;align-items:center;justify-content:center;cursor:pointer;">
                ${window.renderUserAvatar(me, 54, true)}
              </div>
            </div>
            <div style="min-width:0;">
              <div style="font-family:var(--font-display);font-size:17px;font-weight:700;color:#fff;display:flex;align-items:center;gap:6px;">
                ${window.esc(me.name)}${window.renderGenderBadge(me)} ${isVipActive ? '<span class="badge-pill amber">VIP</span>' : ''}
              </div>
              <div style="font-size:12px;color:var(--accent-cyan);">${window.esc(me.username)} • Sv.${me.level}</div>
              <button class="profile-id-pill" onclick="window.copyProfileId('${window.SENTINEL.escAttr(me.profileId || 'VX-100101')}')" title="ID'yi Kopyala">
                <span>ID: <b>${window.esc(me.profileId || 'VX-100101')}</b></span>
                <span style="opacity:0.8;">📋</span>
              </button>
            </div>
          </div>
          <p style="font-size:12px;color:#cbd5f5;margin-top:2px;">${window.esc(me.bio)}</p>
          <div style="display:flex;gap:5px;margin-top:4px;flex-wrap:nowrap;">
            <button class="btn-primary" style="padding:5px 8px;font-size:10.5px;white-space:nowrap;" onclick="window.openModal('avatar_studio')">🎭 Stüdyo</button>
            <button class="btn-secondary" style="padding:5px 8px;font-size:10.5px;white-space:nowrap;" onclick="window.openModal('edit_profile')">✏️ Düzenle</button>
            <button class="btn-secondary" style="padding:5px 8px;font-size:10.5px;white-space:nowrap;" onclick="window.openModal('security')">Güvenlik</button>
          </div>
        </div>
        <div class="avatar-showcase" title="Avatar & Kıyafet Stüdyosu" onclick="window.openModal('avatar_studio')" style="cursor:pointer;">
          ${window.renderAvatarSVG(me.avatarConfig, 'full')}
        </div>
      </div>

      <div class="stat-grid">
        <div class="stat-box" role="button" tabindex="0" style="cursor:pointer;" title="Takipçileri görüntüle" onclick="window.ui.followListQuery='';window.openModal('follow_list',{mode:'followers',userId:'${window.SENTINEL.escAttr(me.id)}'})"><div class="stat-val">${window.formatNum(me.followers)}</div><div class="stat-lbl">Takipçi</div></div>
        <div class="stat-box" role="button" tabindex="0" style="cursor:pointer;" title="Takip edilenleri görüntüle" onclick="window.ui.followListQuery='';window.openModal('follow_list',{mode:'following',userId:'${window.SENTINEL.escAttr(me.id)}'})"><div class="stat-val">${(me.followingIds || []).length}</div><div class="stat-lbl">Takip</div></div>
        <div class="stat-box"><div class="stat-val" style="color:#fde68a;">${window.VEXONA_ICONS.orb(13)} ${window.formatNum(typeof window.getGoldBalance === 'function' ? window.getGoldBalance() : (me.orbs || 0))}</div><div class="stat-lbl">Loby Gold</div></div>
        <div class="stat-box"><div class="stat-val">${window.formatNum(me.giftsReceived || 0)}</div><div class="stat-lbl">Hediye</div></div>
      </div>

      <!-- Half-width Aura (Gold) + Half-width Received Gifts (Ruby, icons only) -->
      ${(() => {
        const auraVal = typeof window.getUserAura === 'function' ? window.getUserAura(me) : ((me.popularity || 0) + (me.protection || 0));
        const receivedGiftIcons = giftEntries.map(([gid]) => {
          const g = (window.VEXONA_GIFTS || []).find(x => x.id === gid)
            || (window.LOBI_GIFTS_CATALOG || []).find(x => x.id === gid)
            || { icon: '🎁', name: '' };
          return `<span title="${window.esc(g.name || '')}" style="font-size:15px;line-height:1;">${g.icon}</span>`;
        }).join('');
        return `
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;align-items:stretch;">
          <div class="score-meter" role="button" tabindex="0" onclick="window.openModal('aura_history')" title="Aura gönderenleri görüntüle" style="background:rgba(245,158,11,0.12);border:1px solid rgba(251,191,36,0.48);border-radius:12px;padding:10px 11px;box-shadow:0 0 14px rgba(245,158,11,0.22);display:flex;align-items:center;cursor:pointer;">
            <div style="display:flex;align-items:center;gap:6px;font-size:12.5px;font-weight:800;min-width:0;white-space:nowrap;">
              <span style="color:#fbbf24;text-shadow:0 0 8px rgba(245,158,11,0.65);">✨ Aura</span>
              <span style="color:#fde68a;">${auraVal.toLocaleString('tr-TR')}</span>
            </div>
          </div>
          <div class="score-meter" role="button" tabindex="0" onclick="window.setProfileSubTab('gifts')" title="Alınan Hediyeler" style="background:rgba(5,150,105,0.16);border:1px solid rgba(16,185,129,0.52);border-radius:12px;padding:10px 11px;box-shadow:0 0 14px rgba(16,185,129,0.24);display:flex;flex-direction:column;justify-content:center;gap:4px;cursor:pointer;min-width:0;">
            <div style="font-size:11px;font-weight:800;color:#6ee7b7;text-shadow:0 0 8px rgba(16,185,129,0.55);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Alınan Hediyeler</div>
            <div style="display:flex;align-items:center;gap:4px;overflow-x:auto;scrollbar-width:none;min-height:17px;">
              ${receivedGiftIcons || `<span style="font-size:11px;color:rgba(110,231,183,0.65);">—</span>`}
            </div>
          </div>
        </div>`;
      })()}
      ${(window.FAMILY && typeof window.FAMILY.renderActiveRelationshipSummaryHtml === 'function') ? window.FAMILY.renderActiveRelationshipSummaryHtml(me.id) : ''}
    </section>

    <div class="pill-tabs" style="margin-bottom:2px;">
      <button class="pill-tab ${sub === 'overview' ? 'active' : ''}" onclick="window.setProfileSubTab('overview')">Genel</button>
      <button class="pill-tab ${sub === 'blog' ? 'active' : ''}" onclick="window.setProfileSubTab('blog')">Bloğum</button>
      ${(() => {
        const unseenV = typeof window.flappyGetUnseenVisitorCount === 'function' ? window.flappyGetUnseenVisitorCount() : 0;
        const badge = unseenV > 0
          ? ` <span style="display:inline-flex;align-items:center;justify-content:center;padding:1px 6px;border-radius:999px;background:linear-gradient(135deg,#a855f7,#22d3ee);color:#fff;font-size:10px;font-weight:900;box-shadow:0 0 10px rgba(168,85,247,0.75);margin-left:3px;">+${unseenV}</span>`
          : '';
        return `<button class="pill-tab ${sub === 'visitors' ? 'active' : ''}" onclick="window.setProfileSubTab('visitors')">👀 Ziyaretçiler${badge}</button>`;
      })()}
      <button class="pill-tab ${sub === 'gifts' ? 'active' : ''}" onclick="window.setProfileSubTab('gifts')">Hediyeler</button>
      <button class="pill-tab ${sub === 'avatar' ? 'active' : ''}" onclick="window.setProfileSubTab('avatar')">Avatar Atölyesi</button>
      <button class="pill-tab ${sub === 'badges' ? 'active' : ''}" onclick="window.setProfileSubTab('badges')">Rozetler</button>
      <button class="pill-tab ${sub === 'wallet' ? 'active' : ''}" onclick="window.setProfileSubTab('wallet')">Cüzdan</button>
      <button class="pill-tab ${sub === 'admin' ? 'active' : ''}" onclick="window.setProfileSubTab('admin')">🛡️ Yönetici</button>
    </div>

    ${sub === 'blog' ? window.renderMyBlogTab(me) :
      sub === 'avatar' ? window.renderAvatarEditor(me) :
      sub === 'visitors' ? (() => {
        const visitors = typeof window.flappyGetMyVisitors === 'function' ? window.flappyGetMyVisitors() : [];
        return `
        <div style="display:flex;flex-direction:column;gap:8px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <div style="font-size:13px;font-weight:800;color:#fff;">👀 Beni Kim Ziyaret Etti (${visitors.length})</div>
            <span style="font-size:10px;color:var(--text-muted);">1 hafta sonra silinir</span>
          </div>
          ${visitors.length ? visitors.map(v => {
            const vu = (window.state.users || []).find(x => x.id === v.visitorId) || { id: v.visitorId, name: v.visitorName || 'Kullanıcı' };
            const ago = typeof window.flappyFormatAgoTR === 'function' ? window.flappyFormatAgoTR(v.visitedAtMs) : '';
            const daysLeft = Math.max(1, Math.ceil(((Number(v.visitedAtMs) + 7 * 86400000) - Date.now()) / 86400000));
            return `
            <div class="list-card" style="cursor:pointer;padding:9px 11px;" onclick="window.openUserProfileModal('${window.SENTINEL.escAttr(vu.id)}')">
              <div class="list-card-left">
                ${window.renderUserAvatar(vu, 40, true)}
                <div>
                  <div class="list-card-title" style="font-size:12.5px;">${window.esc(vu.name || v.visitorName || 'Kullanıcı')}</div>
                  <div class="list-card-sub" style="font-size:10.5px;">${window.esc(ago)} • ${daysLeft} gün kaldı</div>
                </div>
              </div>
              <span style="font-size:11px;color:var(--accent-cyan);font-weight:700;">Profil →</span>
            </div>`;
          }).join('') : `
            <div class="list-card" style="padding:14px;justify-content:center;">
              <span style="font-size:12px;color:var(--text-secondary);">Son 1 hafta içinde profilini ziyaret eden olmadı.</span>
            </div>`}
        </div>`;
      })() :
      sub === 'gifts' ? (() => {
        const receivedHistory = (window.state.giftHistory || []).filter(gh => {
          const isToMe = gh.recipientId === me.id || gh.to === me.name;
          const isFromOther = (gh.senderId && gh.senderId !== me.id) || (gh.from && gh.from !== me.name);
          return isToMe && isFromOther;
        });
        const myRings = (window.FAMILY && typeof window.FAMILY.getUserRings === 'function')
          ? window.FAMILY.getUserRings(me.id, false)
          : [];
        return `
        ${myRings.length ? `
        <div style="margin-bottom:8px;">
          <div style="font-size:12px;font-weight:700;color:var(--text-secondary);margin-bottom:7px;">💍 Yüzüklerim (${myRings.length})</div>
          <div style="display:flex;flex-direction:column;gap:7px;">
            ${myRings.map(r => {
              const isDivorced = r.status === 'archived_divorced';
              return `
              <div class="list-card" style="padding:9px 11px;gap:8px;align-items:center;">
                <div class="list-card-left" style="flex:1;min-width:0;">
                  <span style="font-size:20px;">${r.icon || '💍'}</span>
                  <div style="min-width:0;">
                    <div class="list-card-title" style="font-size:12px;">${window.esc(r.name || 'Yüzük')}</div>
                    <div class="list-card-sub" style="font-size:10.5px;">${isDivorced ? 'Boşanma yüzüğü' : (r.status === 'active_marriage' ? 'Aktif evlilik yüzüğü' : 'Envanterde')}</div>
                  </div>
                </div>
                ${isDivorced ? (
                  isVipActive
                    ? `<button type="button" class="btn-danger" style="padding:5px 9px;font-size:10.5px;flex-shrink:0;" onclick="window.FAMILY.hideDivorceTracePermanently('${window.SENTINEL.escAttr(r.id)}','${window.SENTINEL.escAttr(r.relationshipId || '')}')">Kalıcı Gizle</button>`
                    : `<button type="button" class="badge-pill amber" style="border:none;cursor:pointer;font-size:10px;" onclick="window.showToast('🔒 Boşanma yüzüklerini ve izlerini gizleme özelliği sadece VIP üyelere özeldir.')">🔒 VIP</button>`
                ) : `<span class="badge-pill emerald" style="font-size:10px;">Aktif</span>`}
              </div>`;
            }).join('')}
          </div>
        </div>` : ''}
        <div class="grid-3">
          ${giftEntries.map(([gid, count]) => {
            const g = (window.VEXONA_GIFTS || []).find(x => x.id === gid)
              || (window.LOBI_GIFTS_CATALOG || []).find(x => x.id === gid)
              || { icon: '🎁', name: gid };
            return `<div class="store-card" style="padding:10px;"><div style="font-size:28px;line-height:1;">${typeof window.renderGiftIcon === 'function' ? window.renderGiftIcon(g, 40) : g.icon}</div><div style="font-size:11px;font-weight:700;">${window.esc(g.name)}</div><span class="badge-pill amber">x${count}</span></div>`;
          }).join('')}
        </div>
        <div style="margin-top:6px;">
          <div style="font-size:12px;font-weight:700;color:var(--text-secondary);margin-bottom:7px;">Bana Gelen Hediyeler & Aura</div>
          <div style="display:flex;flex-direction:column;gap:7px;">
            ${receivedHistory.length ? receivedHistory.map(gh => {
              const sender = gh.senderId ? window.getUser(gh.senderId) : null;
              const senderName = sender?.name || gh.from || 'Kullanıcı';
              const isAura = gh.kind === 'aura' || String(gh.name || '').toLowerCase().includes('aura');
              const costVal = gh.totalCost ?? gh.cost ?? 0;
              return `
              <div class="list-card" style="padding:8px 11px;">
                <div class="list-card-left"><span style="font-size:18px;display:inline-flex;align-items:center;">${typeof window.renderGiftIcon === 'function' ? window.renderGiftIcon(gh, 24) : (gh.icon || (isAura ? '✨' : '🎁'))}</span><div><div class="list-card-title" style="font-size:12px;">${window.esc(senderName)} → Sen</div><div class="list-card-sub">${window.esc(gh.name || 'Hediye')}${(gh.qty || 1) > 1 ? ` ×${gh.qty}` : ''}${(gh.time || gh.ts) ? ` • ${window.esc(gh.time || gh.ts)}` : ''}</div></div></div>
                ${isAura
                  ? `<span class="badge-pill amber" style="font-size:10.5px;">✨ Aura</span>`
                  : `<span style="font-size:11.5px;font-weight:700;color:#fde68a;">${costVal.toLocaleString('tr-TR')} Loby Gold</span>`}
              </div>`;
            }).join('') : `<div class="list-card"><span style="font-size:12px;color:var(--text-secondary);">Henüz sana gönderilen hediye veya Aura yok.</span></div>`}
          </div>
        </div>
      `; })() :
      sub === 'badges' ? `
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${(window.VEXONA_BADGES || []).map(b => {
            const earned = b.id === 'b_vip' ? isVipActive : (me.badges || []).includes(b.label);
            const iconHtml = (b.customIcon && typeof window.renderFamilyBadgeSvg === 'function')
              ? `<span style="flex-shrink:0;display:inline-flex;align-items:center;">${window.renderFamilyBadgeSvg(b.customIcon, 30)}</span>`
              : '';
            return `<div class="list-card" style="gap:10px;"><div class="list-card-left">${iconHtml}<div><div class="list-card-title">${window.esc(b.label)}</div><div class="list-card-sub">${window.esc(b.desc)}</div></div></div><span class="badge-pill ${earned ? 'emerald' : ''}">${earned ? 'Kazanıldı' : 'Kilitli'}</span></div>`;
          }).join('')}
        </div>
      ` :
      sub === 'wallet' ? (() => {
        const earnedTxs = (window.state.transactions || []).filter(tx => (Number(tx.amount) || 0) > 0 && tx.type !== 'spend');
        return `
        <div style="display:flex;flex-direction:column;gap:8px;">
          <button class="btn-gold" style="width:100%;" onclick="window.openOrbStore()">+ Loby Gold Yükle</button>
          <div style="font-size:12px;font-weight:700;color:var(--text-secondary);">Kazanılan Loby Gold Geçmişi</div>
          ${earnedTxs.length ? earnedTxs.map(tx => `
            <div class="list-card">
              <div><div class="list-card-title" style="font-size:12.5px;">${window.esc(tx.title)}</div><div class="list-card-sub">${window.esc(tx.time)}</div></div>
              <span style="font-weight:800;color:#6ee7b7;">+${Number(tx.amount).toLocaleString('tr-TR')} Loby Gold</span>
            </div>
          `).join('') : `<div class="list-card"><span style="font-size:12px;color:var(--text-secondary);">Henüz görev, çark veya ödüllerden kazanılan Loby Gold yok.</span></div>`}
        </div>
      `; })() :
      sub === 'admin' ? (() => {
        const staffUsers = (window.state.users || []).filter(u => u.role === 'admin' || u.role === 'mod');
        const activeListings = (window.state.exchangeListings || []).filter(l => l.status === 'active').length;
        const openReports = (window.state.reports || []).length + (window.state.mktReports || []).length;
        return `
        <div style="display:flex;flex-direction:column;gap:9px;">
          <div class="kpi-grid">
            <div class="kpi-card"><div class="kpi-num">${(window.state.users || []).length}</div><div class="kpi-lbl">Kullanıcı</div></div>
            <div class="kpi-card"><div class="kpi-num">${(window.state.rooms || []).length}</div><div class="kpi-lbl">Toplu Oda</div></div>
            <div class="kpi-card"><div class="kpi-num">${openReports}</div><div class="kpi-lbl">Açık Şikâyet</div></div>
            <div class="kpi-card"><div class="kpi-num">${activeListings}</div><div class="kpi-lbl">Aktif İlan</div></div>
          </div>
          <button class="list-card" style="cursor:pointer;" onclick="window.openModal('admin')"><div class="list-card-left"><span>🛡️</span><div><div class="list-card-title">Yönetici Paneli</div><div class="list-card-sub">Kullanıcı, oda, hediye, global ayarlar ve kayıtlar</div></div></div><span>→</span></button>
          <button class="list-card" style="cursor:pointer;" onclick="window.openModal('moderation_center')"><div class="list-card-left"><span>⚖️</span><div><div class="list-card-title">Şikâyet & Moderasyon Merkezi</div><div class="list-card-sub">Moderatör atama, öncelikli şikâyetler ve yaptırımlar</div></div></div><span>→</span></button>
          <button class="list-card" style="cursor:pointer;" onclick="window.openModal('mkt_admin')"><div class="list-card-left"><span>🛠️</span><div><div class="list-card-title">Mağaza & İlan Yönetimi</div><div class="list-card-sub">Yayın paketleri, oyun politikası ve ilan şikâyetleri</div></div></div><span>→</span></button>
          <div style="font-size:12px;font-weight:700;color:var(--text-secondary);margin-top:4px;">👑 Yönetici & Moderatör Hesapları (${staffUsers.length})</div>
          <div style="display:flex;flex-direction:column;gap:7px;">
            ${staffUsers.length ? staffUsers.map(su => `
              <button class="list-card" style="cursor:pointer;" onclick="window.openUserProfileModal('${su.id}')">
                <div class="list-card-left">
                  ${window.renderUserAvatar(su, 34, true)}
                  <div style="text-align:left;">
                    <div class="list-card-title" style="font-size:12.5px;">${window.esc(su.name)}</div>
                    <div class="list-card-sub">ID: ${window.esc(su.profileId || 'VX-100100')}</div>
                  </div>
                </div>
                <span class="badge-pill ${su.role === 'admin' ? 'amber' : 'cyan'}">${su.role === 'admin' ? 'Yönetici' : 'Moderatör'}</span>
              </button>
            `).join('') : `<div class="list-card"><span style="font-size:12px;color:var(--text-secondary);">Kayıtlı yönetici veya moderatör hesabı bulunamadı.</span></div>`}
          </div>
          <div style="font-size:10.5px;color:var(--text-muted);text-align:center;">Üretim ortamında bu araçlar sunucu tarafında rol (RBAC) kontrolü ile korunur.</div>
        </div>`;
      })() : `
        <div style="display:flex;flex-direction:column;gap:9px;">
          <button class="list-card" style="cursor:pointer;" onclick="window.openModal('quests')"><div class="list-card-left"><span>🎯</span><div><div class="list-card-title">Günlük Görevler & Etkinlikler</div><div class="list-card-sub">${window.state.quests.filter(q => q.claimed).length}/${window.state.quests.length} tamamlandı</div></div></div><span>→</span></button>
          <button class="list-card" style="cursor:pointer;" onclick="window.openExchangeBoard()"><div class="list-card-left"><span>📋</span><div><div class="list-card-title">Oyun Hesabı Alım Satım Panosu</div><div class="list-card-sub">Mağaza → İlan Panosu (${(window.state.exchangeListings || []).filter(l => l.sellerId === me.id).length} ilan)</div></div></div><span>→</span></button>
          <button class="list-card" style="cursor:pointer;" onclick="window.openModal('my_rooms')"><div class="list-card-left"><span>💬</span><div><div class="list-card-title">Aktif Odalarım</div><div class="list-card-sub">Açtığın aktif odaları yönet (${(window.state.rooms || []).filter(r => r && r.ownerId === me.id).length} oda)</div></div></div><span>→</span></button>
          <button class="list-card" style="cursor:pointer;" onclick="window.openAuthScreen()"><div class="list-card-left"><span>🔐</span><div><div class="list-card-title">Hesap & Giriş Değiştir</div><div class="list-card-sub">E-posta ve telefon doğrulama</div></div></div><span>→</span></button>
        </div>
      `
    }
  </div>`;
};

window.renderMyBlogTab = function(me) {
  const posts = Array.isArray(me.blogPosts) ? me.blogPosts : [];
  const draftPhoto = (typeof window.ui.blogDraftPhoto === 'string' && /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(window.ui.blogDraftPhoto))
    ? window.ui.blogDraftPhoto
    : '';
  return `
  <div class="blog-composer">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
      <div class="section-title" style="font-size:14px;">📝 Bloğum</div>
      <span class="badge-pill cyan">${posts.length} Kayıt</span>
    </div>
    <p style="font-size:11.5px;color:var(--text-secondary);margin:0;">Paylaşımların Akış’ta <b>1 hafta</b> durur; <b>Bloğum</b> bölümünde tarihleriyle kalıcı olarak saklanır.</p>
    <button class="btn-primary" style="width:100%;padding:9px;font-size:12px;" onclick="window.openEcoNewPost()">+ Paylaş</button>
  </div>
  <div style="display:flex;flex-direction:column;gap:10px;margin-top:4px;">
    ${posts.length ? posts.map(bp => {
      const safeImg = (typeof bp.photoUrl === 'string' && /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(bp.photoUrl)) ? bp.photoUrl : '';
      const dateTxt = bp.date || (bp.createdAtMs && typeof window.formatPermanentDateTR === 'function' ? window.formatPermanentDateTR(bp.createdAtMs) : '');
      return `
      <article class="blog-card">
        <div class="blog-card-head">
          <span class="blog-date-pill">📅 ${window.esc(dateTxt || 'Tarih yok')}</span>
          <button style="font-size:12px;color:var(--accent-rose);" onclick="window.deleteBlogPost('${window.SENTINEL.escAttr(bp.id)}')" title="Sil">🗑️</button>
        </div>
        ${bp.text ? `<p class="post-text" style="margin:0;">${window.esc(bp.text)}</p>` : ''}
        ${safeImg ? `<img class="blog-img" src="${safeImg}" alt="Blog fotoğrafı" loading="lazy" />` : ''}
      </article>`;
    }).join('') : `<div class="list-card"><span style="font-size:12px;color:var(--text-secondary);">Henüz blog kaydın yok. Yaptığın paylaşımlar burada tarihiyle kalıcı olarak görünecek.</span></div>`}
  </div>`;
};

window.renderOtherUserProfileScreen = function(uid) {
  const me = window.getMe();
  const u = window.getUser(uid);
  if (!u) return `<div class="screen-pad"><div class="list-card">Kullanıcı bulunamadı.</div></div>`;
  const sub = ['blog', 'gifts', 'badges'].includes(window.ui.otherProfileSubTab) ? window.ui.otherProfileSubTab : 'blog';
  const giftEntries = Object.entries(u.giftCollection || {});
  const isVipActive = typeof window.flappyIsUserVipActive === 'function' ? window.flappyIsUserVipActive(u) : false;
  const isFollowing = (me.followingIds || []).includes(u.id);
  const auraVal = typeof window.getUserAura === 'function' ? window.getUserAura(u) : ((u.popularity || 0) + (u.protection || 0));
  const receivedGiftIcons = giftEntries.map(([gid]) => {
    const g = (window.VEXONA_GIFTS || []).find(x => x.id === gid)
      || (window.LOBI_GIFTS_CATALOG || []).find(x => x.id === gid)
      || { icon: '🎁', name: '' };
    return `<span title="${window.esc(g.name || '')}" style="font-size:15px;line-height:1;">${g.icon}</span>`;
  }).join('');
  const blogPosts = Array.isArray(u.blogPosts) ? u.blogPosts : [];
  const receivedHistory = (window.state.giftHistory || []).filter(gh => {
    const isToU = gh.recipientId === u.id || gh.to === u.name;
    const isFromOther = (gh.senderId && gh.senderId !== u.id) || (gh.from && gh.from !== u.name);
    return isToU && isFromOther;
  });

  return `
  <div class="screen-pad" style="display:flex;flex-direction:column;gap:12px;padding-bottom:32px;">
    <section class="profile-hero${isVipActive ? ' vip-profile-card' : ''}">
      <div class="profile-dual-visual">
        <div style="display:flex;flex-direction:column;gap:6px;min-width:0;flex:1;">
          <div style="display:flex;align-items:center;gap:10px;">
            <div style="position:relative;flex-shrink:0;">
              <div role="button" tabindex="0" title="Profil fotoğrafını büyük gör" onclick="window.flappyOpenProfilePhoto && window.flappyOpenProfilePhoto('${window.SENTINEL.escAttr(u.id)}')" style="border-radius:50%;display:flex;align-items:center;justify-content:center;cursor:pointer;">
                ${window.renderUserAvatar(u, 54, true)}
              </div>
              <div style="font-size:9px;color:var(--text-muted);text-align:center;margin-top:3px;">Fotoğrafa dokun</div>
            </div>
            <div style="min-width:0;">
              <div style="font-family:var(--font-display);font-size:17px;font-weight:700;color:#fff;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                ${window.esc(u.name)}${window.renderGenderBadge(u)} ${isVipActive ? '<span class="badge-pill amber">VIP</span>' : ''}
              </div>
              <div style="font-size:12px;color:var(--accent-cyan);">${window.esc(u.username)} • Sv.${u.level}</div>
              <button class="profile-id-pill" onclick="window.copyProfileId('${window.SENTINEL.escAttr(u.profileId || 'VX-100100')}')" title="ID'yi Kopyala">
                <span>ID: <b>${window.esc(u.profileId || 'VX-100100')}</b></span>
                <span style="opacity:0.8;">📋</span>
              </button>
            </div>
          </div>
          <p style="font-size:12px;color:#cbd5f5;margin-top:2px;">${window.esc(u.bio || 'LOBIYOGO oyuncusu')}</p>
          ${u.id !== me.id ? `
          <div style="display:flex;gap:6px;margin-top:4px;flex-wrap:wrap;">
            <button type="button" class="${isFollowing ? 'btn-secondary' : 'btn-primary'}" style="padding:5px 10px;font-size:10.5px;" onclick="window.toggleFollow('${window.SENTINEL.escAttr(u.id)}');">${typeof window.getFollowButtonLabel === 'function' ? window.getFollowButtonLabel(u.id) : (isFollowing ? 'Takipte' : 'Takip Et')}</button>
            <button type="button" class="btn-secondary" style="padding:5px 10px;font-size:10.5px;" onclick="window.openDirectChat('${window.SENTINEL.escAttr(u.id)}')">Mesaj</button>
            <button type="button" class="btn-gold" style="padding:5px 10px;font-size:10.5px;" onclick="window.openSendGiftModal('g_rose', window.ui.activeRoomId || '', '${window.SENTINEL.escAttr(u.id)}')">Hediye</button>
          </div>` : ''}
        </div>
        <div class="avatar-showcase">
          ${window.renderAvatarSVG(u.avatarConfig || {}, 'full')}
        </div>
      </div>

      <div class="stat-grid" style="grid-template-columns:repeat(3,1fr);">
        <div class="stat-box"><div class="stat-val">${window.formatNum(u.followers || 0)}</div><div class="stat-lbl">Takipçi</div></div>
        <div class="stat-box"><div class="stat-val">${(u.followingIds || []).length}</div><div class="stat-lbl">Takip</div></div>
        <div class="stat-box"><div class="stat-val">${window.formatNum(u.giftsReceived || 0)}</div><div class="stat-lbl">Hediye</div></div>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;align-items:stretch;">
        <div class="score-meter" style="background:rgba(245,158,11,0.12);border:1px solid rgba(251,191,36,0.48);border-radius:12px;padding:10px 11px;box-shadow:0 0 14px rgba(245,158,11,0.22);display:flex;align-items:center;">
          <div style="display:flex;align-items:center;gap:6px;font-size:12.5px;font-weight:800;min-width:0;white-space:nowrap;">
            <span style="color:#fbbf24;text-shadow:0 0 8px rgba(245,158,11,0.65);">✨ Aura</span>
            <span style="color:#fde68a;">${auraVal.toLocaleString('tr-TR')}</span>
          </div>
        </div>
        <div class="score-meter" role="button" tabindex="0" onclick="window.setOtherProfileSubTab('gifts')" title="Alınan Hediyeler" style="background:rgba(5,150,105,0.16);border:1px solid rgba(16,185,129,0.52);border-radius:12px;padding:10px 11px;box-shadow:0 0 14px rgba(16,185,129,0.24);display:flex;flex-direction:column;justify-content:center;gap:4px;cursor:pointer;min-width:0;">
          <div style="font-size:11px;font-weight:800;color:#6ee7b7;text-shadow:0 0 8px rgba(16,185,129,0.55);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Alınan Hediyeler</div>
          <div style="display:flex;align-items:center;gap:4px;overflow-x:auto;scrollbar-width:none;min-height:17px;">
            ${receivedGiftIcons || `<span style="font-size:11px;color:rgba(110,231,183,0.65);">—</span>`}
          </div>
        </div>
      </div>
    </section>

    <div class="pill-tabs" style="margin-bottom:2px;">
      <button type="button" class="pill-tab ${sub === 'blog' ? 'active' : ''}" onclick="window.setOtherProfileSubTab('blog')">Bloğum</button>
      <button type="button" class="pill-tab ${sub === 'gifts' ? 'active' : ''}" onclick="window.setOtherProfileSubTab('gifts')">Hediyeler</button>
      <button type="button" class="pill-tab ${sub === 'badges' ? 'active' : ''}" onclick="window.setOtherProfileSubTab('badges')">Rozetler</button>
    </div>

    ${sub === 'blog' ? `
      <div style="display:flex;flex-direction:column;gap:10px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div class="section-title" style="font-size:14px;">📝 Bloğum</div>
          <span class="badge-pill cyan">${blogPosts.length} Kayıt</span>
        </div>
        ${blogPosts.length ? blogPosts.map(bp => {
          const safeImg = (typeof bp.photoUrl === 'string' && /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(bp.photoUrl)) ? bp.photoUrl : '';
          const dateTxt = bp.date || (bp.createdAtMs && typeof window.formatPermanentDateTR === 'function' ? window.formatPermanentDateTR(bp.createdAtMs) : '');
          return `
          <article class="blog-card">
            <div class="blog-card-head">
              <span class="blog-date-pill">📅 ${window.esc(dateTxt || 'Tarih yok')}</span>
            </div>
            ${bp.text ? `<p class="post-text" style="margin:0;">${window.esc(bp.text)}</p>` : ''}
            ${safeImg ? `<img class="blog-img" src="${safeImg}" alt="Blog fotoğrafı" decoding="async" />` : ''}
          </article>`;
        }).join('') : `<div class="list-card"><span style="font-size:12px;color:var(--text-secondary);">Henüz blog paylaşımı yok.</span></div>`}
      </div>
    ` : sub === 'gifts' ? `
      <div class="grid-3">
        ${giftEntries.length ? giftEntries.map(([gid, count]) => {
          const g = (window.VEXONA_GIFTS || []).find(x => x.id === gid)
            || (window.LOBI_GIFTS_CATALOG || []).find(x => x.id === gid)
            || { icon: '🎁', name: gid };
          return `<div class="store-card" style="padding:10px;"><div style="font-size:28px;line-height:1;">${typeof window.renderGiftIcon === 'function' ? window.renderGiftIcon(g, 40) : g.icon}</div><div style="font-size:11px;font-weight:700;">${window.esc(g.name)}</div><span class="badge-pill amber">x${count}</span></div>`;
        }).join('') : ''}
      </div>
      <div style="margin-top:6px;">
        <div style="font-size:12px;font-weight:700;color:var(--text-secondary);margin-bottom:7px;">Alınan Hediyeler & Aura</div>
        <div style="display:flex;flex-direction:column;gap:7px;">
          ${receivedHistory.length ? receivedHistory.map(gh => {
            const sender = gh.senderId ? window.getUser(gh.senderId) : null;
            const senderName = sender?.name || gh.from || 'Kullanıcı';
            const isAura = gh.kind === 'aura' || String(gh.name || '').toLowerCase().includes('aura');
            const costVal = gh.totalCost ?? gh.cost ?? 0;
            return `
            <div class="list-card" style="padding:8px 11px;">
              <div class="list-card-left"><span style="font-size:18px;display:inline-flex;align-items:center;">${typeof window.renderGiftIcon === 'function' ? window.renderGiftIcon(gh, 24) : (gh.icon || (isAura ? '✨' : '🎁'))}</span><div><div class="list-card-title" style="font-size:12px;">${window.esc(senderName)} → ${window.esc(u.name)}</div><div class="list-card-sub">${window.esc(gh.name || 'Hediye')}${(gh.qty || 1) > 1 ? ` ×${gh.qty}` : ''}${(gh.time || gh.ts) ? ` • ${window.esc(gh.time || gh.ts)}` : ''}</div></div></div>
              ${isAura
                ? `<span class="badge-pill amber" style="font-size:10.5px;">✨ Aura</span>`
                : `<span style="font-size:11.5px;font-weight:700;color:#fde68a;">${costVal.toLocaleString('tr-TR')} Loby Gold</span>`}
            </div>`;
          }).join('') : `<div class="list-card"><span style="font-size:12px;color:var(--text-secondary);">Henüz alınan hediye veya Aura yok.</span></div>`}
        </div>
      </div>
    ` : `
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${(window.VEXONA_BADGES || []).map(b => {
          const earned = b.id === 'b_vip' ? isVipActive : (u.badges || []).includes(b.label);
          const iconHtml = (b.customIcon && typeof window.renderFamilyBadgeSvg === 'function')
            ? `<span style="flex-shrink:0;display:inline-flex;align-items:center;">${window.renderFamilyBadgeSvg(b.customIcon, 30)}</span>`
            : '';
          return `<div class="list-card" style="gap:10px;"><div class="list-card-left">${iconHtml}<div><div class="list-card-title">${window.esc(b.label)}</div><div class="list-card-sub">${window.esc(b.desc)}</div></div></div><span class="badge-pill ${earned ? 'emerald' : ''}">${earned ? 'Kazanıldı' : 'Kilitli'}</span></div>`;
        }).join('')}
      </div>
    `}
  </div>`;
};

window.renderAvatarEditor = function(me) {
  const cfg = me.avatarConfig;
  const hairColors = ['#6d28d9', '#ec4899', '#0ea5e9', '#f59e0b', '#10b981', '#1e293b', '#f43f5e'];
  const topColors = ['#4f46e5', '#be185d', '#0f766e', '#7c3aed', '#0f172a', '#d97706'];
  const skins = ['#fae0cb', '#f1c29b', '#e5b288', '#d9a074', '#a8724e'];

  return `
  <div class="post-card" style="gap:12px;">
    <div style="display:flex;align-items:center;justify-content:space-between;">
      <div class="section-title">🧑‍🎤 Dijital Karakter Atölyesi</div>
      <span class="badge-pill cyan">Canlı Önizleme</span>
    </div>
    <div style="display:flex;justify-content:center;">
      <div class="avatar-showcase" style="width:146px;height:172px;">${window.renderAvatarSVG(cfg, 'full')}</div>
    </div>

    <div class="field"><label>Ten Tonu</label>
      <div class="swatch-row">${skins.map(c => `<button class="swatch ${cfg.skin === c ? 'active' : ''}" style="background:${c};" onclick="window.updateAvatarCfg('skin','${c}')"></button>`).join('')}</div>
    </div>
    <div class="field"><label>Saç Rengi</label>
      <div class="swatch-row">${hairColors.map(c => `<button class="swatch ${cfg.hairColor === c ? 'active' : ''}" style="background:${c};" onclick="window.updateAvatarCfg('hairColor','${c}')"></button>`).join('')}</div>
    </div>
    <div class="field"><label>Üst Kıyafet Rengi</label>
      <div class="swatch-row">${topColors.map(c => `<button class="swatch ${cfg.topColor === c ? 'active' : ''}" style="background:${c};" onclick="window.updateAvatarCfg('topColor','${c}')"></button>`).join('')}</div>
    </div>

    <div class="grid-2">
      <div class="field"><label>Saç Modeli</label>
        <select onchange="window.updateAvatarCfg('hairStyle', this.value)">
          ${[['spiky','Dikenli'],['long','Uzun'],['bob','Kısa Bob'],['curl','Bukle'],['ponytail','At Kuyruğu'],['mohawk','Siber Mohawk'],['wave','Okyanus Dalga']].map(([v,l]) => `<option value="${v}" ${cfg.hairStyle === v ? 'selected' : ''}>${l}</option>`).join('')}
        </select>
      </div>
      <div class="field"><label>Duruş / Poz</label>
        <select onchange="window.updateAvatarCfg('pose', this.value)">
          ${[['idle','Rahat'],['wave','Selam'],['hero','Kahraman']].map(([v,l]) => `<option value="${v}" ${cfg.pose === v ? 'selected' : ''}>${l}</option>`).join('')}
        </select>
      </div>
      <div class="field"><label>Şapka</label>
        <select onchange="window.updateAvatarCfg('hat', this.value)">
          ${[['none','Yok'],['cap','Neon Kep'],['crown','Altın Taç'],['beanie','Bere'],['halo','Astral Hale']].map(([v,l]) => `<option value="${v}" ${cfg.hat === v ? 'selected' : ''}>${l}</option>`).join('')}
        </select>
      </div>
      <div class="field"><label>Aksesuar</label>
        <select onchange="window.updateAvatarCfg('accessory', this.value)">
          ${[['none','Yok'],['visor','Holo Vizör'],['glasses','Gözlük'],['headset','Kulaklık']].map(([v,l]) => `<option value="${v}" ${cfg.accessory === v ? 'selected' : ''}>${l}</option>`).join('')}
        </select>
      </div>
      <div class="field"><label>Kıyafet Stili</label>
        <select onchange="window.updateAvatarCfg('outfitStyle', this.value)">
          ${[['solid','Düz Klasik'],['cyber','Siber Neon'],['sport','Spor Şerit'],['royal','Kraliyet Yıldız']].map(([v,l]) => `<option value="${v}" ${(cfg.outfitStyle || 'solid') === v ? 'selected' : ''}>${l}</option>`).join('')}
        </select>
      </div>
      <div class="field"><label>Profil Çerçevesi</label>
        <select onchange="window.updateAvatarFrame(this.value)">
          ${[['neon','Neon'],['gold','Altın'],['violet','Mor'],['rose','Plazma'],['cyber','Siber'],['aurora','Aurora'],['diamond','Elmas']].map(([v,l]) => `<option value="${v}" ${(me.frame || 'neon') === v ? 'selected' : ''}>${l}</option>`).join('')}
        </select>
      </div>
      <div class="field"><label>Kanat</label>
        <select onchange="window.updateAvatarCfg('wings', this.value)">
          ${[['none','Yok'],['cyber','Siber Kanat'],['astral','Astral Kanat']].map(([v,l]) => `<option value="${v}" ${cfg.wings === v ? 'selected' : ''}>${l}</option>`).join('')}
        </select>
      </div>
      <div class="field"><label>Aura Efekti</label>
        <select onchange="window.updateAvatarCfg('aura', this.value)">
          ${[['none','Yok'],['neon','Neon Halka'],['solar','Güneş'],['void','Mor Gölge']].map(([v,l]) => `<option value="${v}" ${cfg.aura === v ? 'selected' : ''}>${l}</option>`).join('')}
        </select>
      </div>
    </div>
    <div class="grid-2">
      <button class="btn-secondary" onclick="window.randomizeAvatar()">🎲 Rastgele</button>
      <button class="btn-primary" onclick="window.saveAvatarLook()">Kaydet</button>
    </div>
  </div>`;
};
