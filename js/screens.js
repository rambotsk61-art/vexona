/* 5 Primary Tab Screens for VEXONA: Discover, Messages, Feed, Store, Profile */

window.renderStoriesStrip = function() {
  const me = window.getMe();
  const groups = typeof window.getGroupedStoryUsers === 'function' ? window.getGroupedStoryUsers() : [];
  const myGroup = groups.find(g => g.userId === me.id) || null;
  const otherGroups = groups.filter(g => g.userId !== me.id);
  const myRingCls = myGroup ? (myGroup.hasUnseen ? 'fresh' : 'seen') : 'add-ring';

  return `
  <section class="stories-strip" aria-label="Hikâyeler ve durum halkaları">
    <div class="story-item" style="position:relative;">
      <button class="story-ring ${myRingCls}" style="border:none;cursor:pointer;position:relative;" onclick="${myGroup ? `window.onProfileAvatarTap('${me.id}')` : `window.openNewStatusStudio('photo')`}" aria-label="Senin durumun">
        ${window.renderUserAvatar(me, 48, false)}
        ${myGroup && myGroup.totalCount > 1 ? `<span style="position:absolute;top:-2px;right:-2px;background:#0ea5e9;color:#fff;font-size:9px;font-weight:800;border-radius:99px;padding:1px 5px;border:1.5px solid #090d1f;">${myGroup.totalCount}</span>` : ''}
      </button>
      <button class="story-add-badge" style="position:absolute;right:2px;bottom:18px;border:none;cursor:pointer;" onclick="event.stopPropagation();window.openNewStatusStudio('photo')" title="Yeni Durum Ekle">+</button>
      <span class="story-name">Senin</span>
    </div>
    ${otherGroups.map(grp => {
      const u = window.getUser(grp.userId);
      if (!u) return '';
      return `<button class="story-item" onclick="window.openStory('${grp.firstUnseenId}')">
        <div class="story-ring ${grp.hasUnseen ? 'fresh' : 'seen'}" style="position:relative;">
          ${window.renderUserAvatar(u, 48, false)}
          ${grp.totalCount > 1 ? `<span style="position:absolute;top:-2px;right:-2px;background:#a855f7;color:#fff;font-size:9px;font-weight:800;border-radius:99px;padding:1px 5px;border:1.5px solid #090d1f;">${grp.totalCount}</span>` : ''}
        </div>
        <span class="story-name">${window.esc(u.name)}</span>
      </button>`;
    }).join('')}
  </section>`;
};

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
    <!-- 3 Equal Circular Shortcuts: Görevler, Çevrimiçi Arkadaşlar, Sıralama -->
    <section class="discover-circles-row" aria-label="Hızlı erişim">
      <button class="discover-circle-btn" onclick="window.openModal('quests')" aria-label="Görevler">
        <div class="discover-circle-icon circle-quests">🎯</div>
        <span class="discover-circle-lbl">Görevler</span>
      </button>
      <button class="discover-circle-btn" onclick="window.openModal('online_friends')" aria-label="Çevrimiçi Arkadaşlar">
        <div class="discover-circle-icon circle-online">
          👥
          ${onlineFriendsCount > 0 ? `<span class="online-count-badge">${onlineFriendsCount}</span>` : ''}
        </div>
        <span class="discover-circle-lbl">Çevrimiçi Arkadaşlar</span>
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

    <!-- 6 Equal Room Entry Cards (3 rows x 2 columns) — moved up & renamed -->
    <section>
      ${(() => {
        const myOpenCount = (window.state.rooms || []).filter(r => r && r.ownerId === me.id).length;
        const activeCount = (window.state.rooms || []).filter(r => window.isRoomOccupied ? window.isRoomOccupied(r) : (r.seats || []).some(Boolean)).length;
        const emptyCount = Math.max(0, (window.state.rooms || []).length - activeCount);
        return `
      <div class="section-header" style="flex-direction:column;align-items:stretch;gap:7px;">
        <h2 class="section-title" style="font-size:18.5px;font-weight:800;letter-spacing:-0.01em;">🎙️ Sohbet Odaları</h2>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;">
          <button class="badge-pill cyan" style="cursor:pointer;border:1px solid rgba(34,211,238,0.45);padding:4px 9px;" onclick="window.openModal('my_rooms')" title="Odalarını yönet">${activeCount} Aktif • ${emptyCount} Boş</button>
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
        }).slice(0, 6);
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
                <div class="list-card-sub" style="font-size:11px;">${gh.icon || '🎁'} ${window.esc(gh.name || 'Hediye')}${(gh.qty || 1) > 1 ? ` ×${gh.qty}` : ''}${timeLbl ? ` • ${window.esc(timeLbl)}` : ''}</div>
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
  const me = window.getMe();
  const filter = window.ui.messagesFilter || 'chats';
  const convs = window.state.conversations.filter(c => filter === 'requests' ? c.request : !c.request);
  const friends = window.state.users.filter(u => u.id !== me.id && (me.followingIds || []).includes(u.id));

  return `
  <div class="screen-pad">
    <div class="section-header" style="margin-bottom:0;">
      <h1 class="section-title" style="font-size:18px;">💬 Mesajlar</h1>
      <span class="badge-pill emerald">${window.state.users.filter(u => u.online).length} Çevrimiçi</span>
    </div>

    ${typeof window.renderDiscoverMessagesBar === 'function' ? window.renderDiscoverMessagesBar() : ''}

    <div class="pill-tabs" style="margin-bottom:2px;">
      <button class="pill-tab ${filter === 'chats' ? 'active' : ''}" onclick="window.setMessagesFilter('chats')">Sohbetler</button>
      <button class="pill-tab ${filter === 'requests' ? 'active' : ''}" onclick="window.setMessagesFilter('requests')">İstekler (${window.state.conversations.filter(c => c.request).length})</button>
      <button class="pill-tab ${filter === 'friends' ? 'active' : ''}" onclick="window.setMessagesFilter('friends')">Takip Edilenler</button>
    </div>

    ${filter === 'friends' ? `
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
  const me = window.getMe();
  const ftab = window.ui.feedFilter || 'all';
  const blocked = window.state.blockedUsers || [];
  let posts = window.state.posts.filter(p =>
    typeof window.canViewerSeeLocalItem === 'function'
      ? window.canViewerSeeLocalItem(p.userId, p.visibility || 'followers', 'post')
      : !blocked.includes(p.userId)
  );
  if (ftab === 'popular') {
    posts = [...posts].sort((a, b) => b.likes - a.likes);
  } else if (ftab === 'saved') {
    posts = posts.filter(p => p.saved);
  }

  return `
  <div class="screen-pad">
    <div class="section-header" style="margin-bottom:0;gap:6px;">
      <h1 class="section-title" style="font-size:18px;">📰 Sosyal Akış</h1>
      <div style="display:flex;gap:6px;">
        <button class="btn-secondary" style="padding:6px 10px;font-size:11.5px;" onclick="window.openModal('privacy_settings')">🔒 Gizlilik</button>
        <button class="btn-primary" style="padding:6px 12px;font-size:12px;" onclick="window.openEcoNewPost ? window.openEcoNewPost() : window.openModal('new_post')">+ Paylaş</button>
      </div>
    </div>

    <!-- Stories / Status Rings -->
    ${window.renderStoriesStrip()}

    <!-- Hashtag Discovery, Pending Meet Requests & Smart People Discovery -->
    ${typeof window.renderFeedDiscoveryHeader === 'function' ? window.renderFeedDiscoveryHeader() : ''}

    <div class="pill-tabs" style="margin-bottom:2px;">
      <button class="pill-tab ${ftab === 'all' ? 'active' : ''}" onclick="window.setFeedFilter('all')">Takip Ettiklerim</button>
      <button class="pill-tab ${ftab === 'popular' ? 'active' : ''}" onclick="window.setFeedFilter('popular')">En Beğenilen</button>
      <button class="pill-tab ${ftab === 'saved' ? 'active' : ''}" onclick="window.setFeedFilter('saved')">Kayıtlılar</button>
    </div>

    <div style="display:flex;flex-direction:column;gap:12px;">
      ${posts.length ? posts.map(p => {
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
            <button class="post-action-btn ${p.saved ? 'saved' : ''}" onclick="window.togglePostSave('${p.id}')">${p.saved ? '🔖 Kayıtlı' : '📑 Kaydet'}</button>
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

/* Reusable Classified Board (Sahibinden-style Game Exchange) */
window.renderExchangeBoard = function() {
  const me = window.getMe();
  const ef = window.ui.exchangeFilter || 'Tümü';
  const exCats = ['Tümü', ...new Set((window.state.exchangeListings || []).map(x => x.category))];
  const list = ef === 'Tümü' ? (window.state.exchangeListings || []) : (window.state.exchangeListings || []).filter(x => x.category === ef);

  return `
    <div style="display:flex;flex-direction:column;gap:11px;">
      <div class="exchange-disclaimer">
        📢 <b>Yalnızca İlan Panosu:</b> LOBIYOGO bu ilanlarda ödeme, escrow, transfer veya aracılık yapmaz. Beğendiğin hesabın sahibiyle <b>Arkadaş Ekle</b> / <b>DM'den Yaz</b> üzerinden kendi aranızda anlaşabilirsiniz.
      </div>
      <div class="pill-tabs" style="margin-bottom:0;">
        ${exCats.map(c => `<button class="pill-tab ${ef === c ? 'active' : ''}" onclick="window.setExchangeFilter('${window.SENTINEL.escAttr(c)}')">${window.esc(c)}</button>`).join('')}
      </div>
      <button class="btn-primary" style="width:100%;padding:11px;" onclick="window.openModal('new_listing')">+ Yeni İlan Ver (En fazla 4 Fotoğraf)</button>
      <div style="display:flex;flex-direction:column;gap:12px;">
        ${list.map(ex => {
          const seller = window.getUser(ex.sellerId);
          const isMe = seller.id === me.id;
          const isFriend = (me.followingIds || []).includes(seller.id);
          const imgs = Array.isArray(ex.images) && ex.images.length
            ? ex.images.slice(0, 4)
            : (ex.img ? [ex.img] : []);
          const safeImgs = imgs.filter(src => typeof src === 'string' && (/^assets\//.test(src) || /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(src)));
          return `<article class="listing-card">
            ${safeImgs.length ? `
              <div class="listing-photo-grid ${safeImgs.length === 1 ? 'single' : 'multi'}">
                ${safeImgs.map(src => `<img src="${src}" alt="${window.esc(ex.title)}" loading="lazy" />`).join('')}
                <span class="room-live-tag" style="background:rgba(16,185,129,0.92);">📷 ${safeImgs.length}/4 Foto</span>
                <span class="room-count-tag">${window.esc(ex.category)}</span>
              </div>` : ''}
            <div class="room-card-body" style="gap:8px;">
              <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">
                <div class="room-title" style="font-size:14px;">${window.esc(ex.title)}</div>
                <span style="font-family:var(--font-display);font-size:15.5px;font-weight:800;color:#fde68a;white-space:nowrap;">${window.esc(ex.price)}</span>
              </div>
              <div style="font-size:11.5px;color:var(--text-secondary);line-height:1.4;">${window.esc(ex.desc)}</div>
              <div class="listing-seller-row">
                <button class="list-card-left" style="background:transparent;padding:0;min-width:0;text-align:left;" onclick="window.openUserProfileModal('${seller.id}')">
                  ${window.renderUserAvatar(seller, 32, true)}
                  <div style="min-width:0;">
                    <div style="font-size:12px;font-weight:700;color:#fff;">${window.esc(seller.name)}</div>
                    <div style="font-size:10px;color:var(--accent-cyan);">ID: ${window.esc(seller.profileId || 'VX-100100')}</div>
                  </div>
                </button>
                <div style="display:flex;gap:5px;flex-shrink:0;">
                  <button class="btn-secondary" style="padding:5px 7px;font-size:11px;" onclick="window.toggleFavListing('${ex.id}')" title="Favori">${ex.fav ? '★' : '☆'}</button>
                </div>
              </div>
              ${!isMe ? `
                <div class="grid-2" style="gap:7px;">
                  <button class="${isFriend ? 'btn-secondary' : 'btn-primary'}" style="padding:8px;font-size:11.5px;" onclick="window.toggleFollow('${seller.id}')">${isFriend ? '✓ Arkadaş' : '➕ Arkadaş Ekle'}</button>
                  <button class="btn-gold" style="padding:8px;font-size:11.5px;" onclick="window.openDirectChat('${seller.id}')">💬 DM'den Yaz</button>
                </div>` : `<div class="badge-pill emerald" style="align-self:flex-start;">Senin İlanın</div>`}
            </div>
          </article>`;
        }).join('') || `<div class="list-card"><span style="font-size:12px;color:var(--text-secondary);">Bu kategoride henüz ilan yok.</span></div>`}
      </div>
    </div>`;
};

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
      <span class="coin-pill">${window.VEXONA_ICONS.orb(14)} ${me.orbs.toLocaleString('tr-TR')}</span>
    </div>

    <button class="lucky-promo-card" onclick="window.openModal('lucky_wheel')">
      <span style="font-size:30px;">🎡</span>
      <div style="text-align:left;flex:1;min-width:0;">
        <div style="font-family:var(--font-display);font-size:14px;font-weight:700;color:#fff;">Günlük Şans Çarkı ${wheelReady ? '<span class="badge-pill emerald" style="margin-left:4px;">HAZIR</span>' : ''}</div>
        <div style="font-size:11.5px;color:#e9d5ff;">${wheelReady ? 'Bugünkü ücretsiz dönüşünü kullan, +500 Loby Gold\'a kadar kazan!' : 'Bugün çevirdin • Yarın tekrar dene'}</div>
      </div>
      <span style="font-weight:700;color:var(--accent-cyan);">Aç →</span>
    </button>

    <div class="pill-tabs" style="margin-bottom:2px;">
      <button class="pill-tab ${tab === 'exchange' ? 'active' : ''}" onclick="window.setStoreTab('exchange')">Oyun Hesabı Alım Satım</button>
      <button class="pill-tab ${tab === 'orbs' ? 'active' : ''}" onclick="window.setStoreTab('orbs')">Loby Gold Paketleri</button>
      <button class="pill-tab ${tab === 'gifts' ? 'active' : ''}" onclick="window.setStoreTab('gifts')">Dijital Hediyeler</button>
      <button class="pill-tab ${tab === 'avatar' ? 'active' : ''}" onclick="window.setStoreTab('avatar')">Avatar & Efekt</button>
      <button class="pill-tab ${tab === 'vip' ? 'active' : ''}" onclick="window.setStoreTab('vip')">VIP Üyelik</button>
    </div>

    ${tab === 'exchange' ? window.renderExchangeBoard() : tab === 'orbs' ? (() => {
      const gp = window.getGlobalPrefs ? window.getGlobalPrefs() : { country: 'TR', currency: 'TRY' };
      const cObj = (window.LOBI_COUNTRIES || []).find(c => c.code === gp.country) || { flag: '🌍', name: gp.country };
      return `
      <div style="display:flex;flex-direction:column;gap:9px;">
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
    })() : tab === 'gifts' ? (window.renderGiftWorldStore ? window.renderGiftWorldStore() : '') : tab === 'avatar' ? `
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
    ` : `
      <div class="daily-banner" style="flex-direction:column;align-items:flex-start;gap:10px;">
        <div style="display:flex;align-items:center;justify-content:space-between;width:100%;">
          <div class="daily-banner-title" style="font-size:18px;">👑 LOBIYOGO VIP PASS</div>
          <span class="badge-pill amber">${me.vip ? 'AKTİF' : 'Aylık'}</span>
        </div>
        <div style="font-size:12.5px;color:#e2e8f0;line-height:1.5;">
          • Profilde özel altın çerçeve ve VIP rozeti<br/>
          • Sesli odalarda öncelikli eşleşme ve animasyonlu giriş<br/>
          • Her gün ekstra +100 Loby Gold ve %20 hediye puan bonusu<br/>
          • Özel avatar efektlerine sınırsız erişim
        </div>
        <button class="btn-gold" style="width:100%;" onclick="window.activateVIP()">${me.vip ? 'VIP Üyeliğin Aktif ✓' : 'VIP Ol — 1.000 Loby Gold'}</button>
      </div>
    `}
  </div>`;
};

/* 5. PROFILE SCREEN */
window.renderProfileScreen = function() {
  const me = window.getMe();
  const sub = window.state.profileSubTab || 'overview';
  const giftEntries = Object.entries(me.giftCollection || {});
  const popPct = Math.min(100, Math.round((me.popularity % 20000) / 200));
  const proPct = Math.min(100, Math.round((me.protection % 10000) / 100));

  return `
  <div class="screen-pad">
    <section class="profile-hero">
      <div class="profile-dual-visual">
        <div style="display:flex;flex-direction:column;gap:6px;min-width:0;flex:1;">
          <div style="display:flex;align-items:center;gap:10px;">
            ${(() => {
              const myStories = typeof window.getActiveStoriesForUser === 'function' ? window.getActiveStoriesForUser(me.id) : [];
              const hasActive = myStories.length > 0;
              const ringCls = hasActive ? (myStories.some(s => !s.seen) ? 'fresh' : 'seen') : '';
              return `<div style="position:relative;flex-shrink:0;">
                <button type="button" onclick="window.onProfileAvatarTap('${me.id}')" title="${hasActive ? 'Profil fotoğrafı veya durumlarım' : 'Profil fotoğrafını büyüt'}"
                  class="${hasActive ? `story-ring ${ringCls}` : ''}" style="border:none;background:none;padding:${hasActive ? '3px' : '0'};cursor:pointer;border-radius:50%;display:flex;align-items:center;justify-content:center;">
                  ${window.renderUserAvatar(me, 54, !hasActive)}
                </button>
                <label class="av-cam-badge" title="Galeriden profil fotoğrafı seç" style="cursor:pointer;">
                  📷
                  <input type="file" hidden accept="image/*" onchange="window.uploadProfilePhoto(this.files[0]);this.value=''" />
                </label>
              </div>`;
            })()}
            <div style="min-width:0;">
              <div style="font-family:var(--font-display);font-size:17px;font-weight:700;color:#fff;display:flex;align-items:center;gap:6px;">
                ${window.esc(me.name)}${window.renderGenderBadge(me)} ${me.vip ? '<span class="badge-pill amber">VIP</span>' : ''}
              </div>
              <div style="font-size:12px;color:var(--accent-cyan);">${window.esc(me.username)} • Sv.${me.level}</div>
              <button class="profile-id-pill" onclick="window.copyProfileId('${window.SENTINEL.escAttr(me.profileId || 'VX-100101')}')" title="ID'yi Kopyala">
                <span>ID: <b>${window.esc(me.profileId || 'VX-100101')}</b></span>
                <span style="opacity:0.8;">📋</span>
              </button>
            </div>
          </div>
          <p style="font-size:12px;color:#cbd5f5;margin-top:2px;">${window.esc(me.bio)}</p>
          ${me.statusQuote ? `<div class="status-quote-pill">💭 ${window.esc(me.statusQuote)}</div>` : ''}
          ${(() => {
            const tr = (window.VEXONA_PROFILE_TRACKS || []).find(t => t.id === (me.profileTrack || 'lofi_night')) || { name: 'Gece Lo-Fi Beats', artist: 'LOBIYOGO Radio', icon: '🌙' };
            const playing = !!window.ui.playingProfileTrack;
            return `<button class="profile-music-chip ${playing ? 'playing' : ''}" onclick="window.toggleProfileTrack()" title="Profil Müziği (Demo simülasyon)">
              <span>${playing ? '⏸' : '▶'}</span>
              <span>${tr.icon} ${window.esc(tr.name)}</span>
              ${playing ? `<span class="voice-eq-bar"><span></span><span></span><span></span></span>` : ''}
            </button>`;
          })()}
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
        <div class="stat-box"><div class="stat-val">${window.formatNum(me.followers)}</div><div class="stat-lbl">Takipçi</div></div>
        <div class="stat-box"><div class="stat-val">${(me.followingIds || []).length}</div><div class="stat-lbl">Takip</div></div>
        <div class="stat-box"><div class="stat-val" style="color:#fde68a;">${window.VEXONA_ICONS.orb(13)} ${window.formatNum(typeof window.getGoldBalance === 'function' ? window.getGoldBalance() : (me.orbs || 0))}</div><div class="stat-lbl">Loby Gold</div></div>
        <div class="stat-box"><div class="stat-val">${window.formatNum(me.giftsReceived || 0)}</div><div class="stat-lbl">Hediye</div></div>
      </div>

      <!-- Separate Popularity & Protection Score Meters -->
      <div class="score-dual">
        <div class="score-meter">
          <div style="display:flex;justify-content:space-between;font-size:11px;font-weight:700;">
            <span style="color:#f472b6;">🔥 Popülerlik</span>
            <span>${me.popularity.toLocaleString('tr-TR')}</span>
          </div>
          <div class="meter-track"><div class="meter-fill" style="width:${popPct}%;background:var(--grad-rose);"></div></div>
        </div>
        <div class="score-meter">
          <div style="display:flex;justify-content:space-between;font-size:11px;font-weight:700;">
            <span style="color:#22d3ee;">🛡️ Koruma</span>
            <span>${me.protection.toLocaleString('tr-TR')}</span>
          </div>
          <div class="meter-track"><div class="meter-fill" style="width:${proPct}%;background:var(--grad-shield);"></div></div>
        </div>
      </div>
    </section>

    <div class="pill-tabs" style="margin-bottom:2px;">
      <button class="pill-tab ${sub === 'overview' ? 'active' : ''}" onclick="window.setProfileSubTab('overview')">Genel</button>
      <button class="pill-tab ${sub === 'blog' ? 'active' : ''}" onclick="window.setProfileSubTab('blog')">Bloğum</button>
      <button class="pill-tab ${sub === 'avatar' ? 'active' : ''}" onclick="window.setProfileSubTab('avatar')">Avatar Atölyesi</button>
      <button class="pill-tab ${sub === 'gifts' ? 'active' : ''}" onclick="window.setProfileSubTab('gifts')">Hediyeler</button>
      <button class="pill-tab ${sub === 'badges' ? 'active' : ''}" onclick="window.setProfileSubTab('badges')">Rozetler</button>
      <button class="pill-tab ${sub === 'wallet' ? 'active' : ''}" onclick="window.setProfileSubTab('wallet')">Cüzdan</button>
    </div>

    ${sub === 'blog' ? window.renderMyBlogTab(me) :
      sub === 'avatar' ? window.renderAvatarEditor(me) :
      sub === 'gifts' ? `
        <div class="grid-3">
          ${giftEntries.map(([gid, count]) => {
            const g = window.VEXONA_GIFTS.find(x => x.id === gid) || { icon: '🎁', name: gid };
            return `<div class="store-card" style="padding:10px;"><div style="font-size:28px;">${g.icon}</div><div style="font-size:11px;font-weight:700;">${window.esc(g.name)}</div><span class="badge-pill amber">x${count}</span></div>`;
          }).join('')}
        </div>
        <div style="margin-top:6px;">
          <div style="font-size:12px;font-weight:700;color:var(--text-secondary);margin-bottom:7px;">Son Hediye Geçmişi</div>
          <div style="display:flex;flex-direction:column;gap:7px;">
            ${(window.state.giftHistory || []).length ? window.state.giftHistory.slice(0, 6).map(gh => `
              <div class="list-card" style="padding:8px 11px;">
                <div class="list-card-left"><span style="font-size:18px;">${gh.icon}</span><div><div class="list-card-title" style="font-size:12px;">${window.esc(gh.from)} → ${window.esc(gh.to)}</div><div class="list-card-sub">${window.esc(gh.name)} • ${window.esc(gh.time)}</div></div></div>
                <span style="font-size:11.5px;font-weight:700;color:#fde68a;">${gh.cost} Loby Gold</span>
              </div>
            `).join('') : `<div class="list-card"><span style="font-size:12px;color:var(--text-secondary);">Henüz hediye gönderimi yok.</span></div>`}
          </div>
        </div>
      ` :
      sub === 'badges' ? `
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${(window.VEXONA_BADGES || []).map(b => {
            const earned = (me.badges || []).includes(b.label);
            return `<div class="list-card"><div><div class="list-card-title">${window.esc(b.label)}</div><div class="list-card-sub">${window.esc(b.desc)}</div></div><span class="badge-pill ${earned ? 'emerald' : ''}">${earned ? 'Kazanıldı' : 'Kilitli'}</span></div>`;
          }).join('')}
        </div>
      ` :
      sub === 'wallet' ? `
        <div style="display:flex;flex-direction:column;gap:8px;">
          <button class="btn-gold" style="width:100%;" onclick="window.openOrbStore()">+ Loby Gold Yükle</button>
          ${window.state.transactions.slice(0, 8).map(tx => `
            <div class="list-card">
              <div><div class="list-card-title" style="font-size:12.5px;">${window.esc(tx.title)}</div><div class="list-card-sub">${window.esc(tx.time)}</div></div>
              <span style="font-weight:800;color:${tx.amount >= 0 ? '#6ee7b7' : '#fda4af'};">${tx.amount >= 0 ? '+' : ''}${tx.amount} Loby Gold</span>
            </div>
          `).join('')}
        </div>
      ` : `
        <div style="display:flex;flex-direction:column;gap:9px;">
          <button class="list-card" style="cursor:pointer;" onclick="window.openModal('quests')"><div class="list-card-left"><span>🎯</span><div><div class="list-card-title">Günlük Görevler & Etkinlikler</div><div class="list-card-sub">${window.state.quests.filter(q => q.claimed).length}/${window.state.quests.length} tamamlandı</div></div></div><span>→</span></button>
          <button class="list-card" style="cursor:pointer;" onclick="window.openExchangeBoard()"><div class="list-card-left"><span>📋</span><div><div class="list-card-title">Oyun Hesabı Alım Satım Panosu</div><div class="list-card-sub">Mağaza → İlan Panosu (${window.state.exchangeListings.length} ilan)</div></div></div><span>→</span></button>
          <button class="list-card" style="cursor:pointer;" onclick="window.openModal('admin')"><div class="list-card-left"><span>🛡️</span><div><div class="list-card-title">Yönetici Paneli</div><div class="list-card-sub">Kullanıcı, oda, mağaza ve şikâyet yönetimi</div></div></div><span>→</span></button>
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
    <div style="display:flex;align-items:center;justify-content:space-between;">
      <div class="section-title" style="font-size:14px;">📝 Bloğum'a Yeni Kayıt</div>
      <span class="badge-pill cyan">${posts.length} Kayıt</span>
    </div>
    <textarea id="blog-draft-text" rows="3" maxlength="500" placeholder="Bugün neler oldu? Fotoğraf ve yazı ekle...">${window.esc(window.ui.blogDraftText || '')}</textarea>
    ${draftPhoto ? `
      <div class="blog-draft-preview">
        <img src="${draftPhoto}" alt="Seçilen fotoğraf" />
        <button class="icon-btn blog-draft-rm" onclick="window.clearBlogDraftPhoto()" aria-label="Fotoğrafı kaldır">✕</button>
      </div>` : ''}
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
      <label class="btn-secondary" style="padding:7px 11px;font-size:11.5px;cursor:pointer;">
        📷 Galeriden Fotoğraf
        <input type="file" hidden accept="image/*" onchange="window.handleBlogPhotoPick(this.files[0]);this.value=''" />
      </label>
      <button class="btn-primary" style="padding:7px 16px;font-size:12px;" onclick="window.submitBlogPost()">Paylaş</button>
    </div>
  </div>
  <div style="display:flex;flex-direction:column;gap:10px;margin-top:4px;">
    ${posts.length ? posts.map(bp => {
      const safeImg = (typeof bp.photoUrl === 'string' && /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(bp.photoUrl)) ? bp.photoUrl : '';
      return `
      <article class="blog-card">
        <div class="blog-card-head">
          <span class="blog-date-pill">📅 ${window.esc(bp.date || '')}</span>
          <button style="font-size:12px;color:var(--accent-rose);" onclick="window.deleteBlogPost('${window.SENTINEL.escAttr(bp.id)}')" title="Sil">🗑️</button>
        </div>
        ${bp.text ? `<p class="post-text" style="margin:0;">${window.esc(bp.text)}</p>` : ''}
        ${safeImg ? `<img class="blog-img" src="${safeImg}" alt="Blog fotoğrafı" loading="lazy" />` : ''}
      </article>`;
    }).join('') : `<div class="list-card"><span style="font-size:12px;color:var(--text-secondary);">Henüz blog kaydın yok. İlk fotoğrafını veya notunu yukarıdan paylaş!</span></div>`}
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
