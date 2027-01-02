/* Main Application Controller & Interactive Actions for VEXONA */

window.renderTopbar = function() {
  const me = window.getMe();
  const top = document.getElementById('topbar');
  if (!top) return;
  if (typeof window.pruneExpiredNotifications === 'function') window.pruneExpiredNotifications();
  const canGoBack = window.state.activeTab !== 'discover' || Boolean(window.ui.storeOrigin);
  const unreadNotifs = (window.state.notifications || []).filter(n => !n.read).length + ((window.state.followRequests || []).length);
  top.innerHTML = `
    <div class="topbar-left">
      ${canGoBack ? `<button class="topbar-back-btn" onclick="window.handleBackNavigation()" aria-label="Geri dön" title="Geri">←</button>` : ''}
      <button class="brand-mark" onclick="window.setTab('discover')" aria-label="LOBIYOGO Ana Sayfa">
        ${window.VEXONA_ICONS.logo(canGoBack ? 26 : 29)}
        <span class="brand-text-stack">
          <span class="welcome-kicker">${window.t ? window.t('welcome') : 'Hoş geldiniz'}</span>
          <span class="brand-title">LOBIYOGO</span>
        </span>
      </button>
    </div>
    <div class="topbar-right">
      <button class="coin-pill" onclick="window.openOrbStore()" title="Loby Gold Bakiyesi & Yükle">
        ${window.VEXONA_ICONS.orb(14)}
        <span>${me.orbs.toLocaleString('tr-TR')}</span>
        <span class="coin-plus">+</span>
      </button>
      <button class="icon-btn" onclick="window.openModal('notifications')" title="Bildirim Merkezi">
        ${window.VEXONA_ICONS.bell}
        ${unreadNotifs > 0 ? `<span class="notif-dot"></span>` : ''}
      </button>
      <button class="user-mini-btn" onclick="window.setTab('profile')" title="Profilim">
        ${window.renderUserAvatar(me, 36, true)}
        <span class="level-tiny-badge">Sv.${me.level}</span>
      </button>
    </div>`;
};

window.renderBottomNav = function() {
  const nav = document.getElementById('bottom-nav');
  if (!nav) return;
  const unread = (window.state.conversations || []).reduce((sum, c) => sum + (Number(c.unread) || 0), 0);
  const tr = window.t || (k => k);
  const items = [
    { id: 'discover', label: tr('nav_discover'), icon: window.VEXONA_ICONS.discover },
    { id: 'messages', label: tr('nav_messages'), icon: window.VEXONA_ICONS.messages, badge: unread },
    { id: 'feed', label: tr('nav_feed'), icon: window.VEXONA_ICONS.feed },
    { id: 'store', label: tr('nav_store'), icon: window.VEXONA_ICONS.store },
    { id: 'profile', label: tr('nav_profile'), icon: window.VEXONA_ICONS.profile }
  ];
  nav.innerHTML = items.map(it => `
    <button class="nav-item ${window.state.activeTab === it.id ? 'active' : ''}" onclick="window.setTab('${it.id}')" id="nav-${it.id}">
      ${it.icon}
      <span>${it.label}</span>
      ${it.badge ? `<span class="nav-badge">${it.badge}</span>` : ''}
    </button>
  `).join('');
};

window.renderApp = function() {
  if (window.applyGlobalDirAndLang) window.applyGlobalDirAndLang();
  const sideLogo = document.getElementById('side-logo-mount');
  if (sideLogo) sideLogo.innerHTML = window.VEXONA_ICONS.logo(36);
  window.renderTopbar();
  window.renderBottomNav();

  const main = document.getElementById('app-main');
  if (main) {
    switch (window.state.activeTab) {
      case 'messages': main.innerHTML = window.renderMessagesScreen(); break;
      case 'feed': main.innerHTML = window.renderFeedScreen(); break;
      case 'store': main.innerHTML = window.renderStoreScreen(); break;
      case 'profile': main.innerHTML = window.renderProfileScreen(); break;
      default: main.innerHTML = window.renderDiscoverScreen();
    }
  }
  window.renderOverlays();
  window.saveVexonaState();
};

/* Smart Origin-Aware Centralized Back Navigation Manager */
window.ui.modalHistory = window.ui.modalHistory || [];
window.ui.navHistory = window.ui.navHistory || [];
window.ui.storeOrigin = window.ui.storeOrigin || null;
window.ui.roomOrigin = window.ui.roomOrigin || null;
window.ui._lastBackTs = window.ui._lastBackTs || 0;

function captureNavSnapshot() {
  return {
    activeTab: window.state.activeTab || 'discover',
    discoverFilter: window.state.discoverFilter || 'daily',
    storeTab: window.state.storeTab || 'gifts',
    profileSubTab: window.state.profileSubTab || 'overview',
    messagesFilter: window.ui.messagesFilter || 'chats'
  };
}

function navSnapshotKey(snap) {
  if (!snap) return '';
  return `${snap.activeTab}|${snap.storeTab}|${snap.profileSubTab}|${snap.messagesFilter}`;
}

function modalEntryKey(entry) {
  if (!entry) return '';
  try {
    return `${entry.type}:${typeof entry.payload === 'object' ? JSON.stringify(entry.payload) : String(entry.payload ?? '')}`;
  } catch {
    return String(entry.type || '');
  }
}

function isModalEntryValid(entry) {
  if (!entry || !entry.type) return false;
  if (entry.type === 'room_admin' || entry.type === 'room_bg_store' || entry.type === 'room_password') {
    return (window.state.rooms || []).some(r => r && r.id === entry.payload);
  }
  if (entry.type === 'seat_actions' && entry.payload && entry.payload.roomId) {
    return (window.state.rooms || []).some(r => r && r.id === entry.payload.roomId);
  }
  return true;
}

function restoreNavSnapshot(snap) {
  if (!snap) return;
  window.state.activeTab = snap.activeTab || 'discover';
  window.state.discoverFilter = snap.discoverFilter || 'daily';
  window.state.storeTab = snap.storeTab || 'gifts';
  window.state.profileSubTab = snap.profileSubTab || 'overview';
  window.ui.messagesFilter = snap.messagesFilter || 'chats';
}

function pushNavSnapshot(snap) {
  const key = navSnapshotKey(snap);
  if (!key) return;
  // Remove any duplicate earlier occurrence to prevent infinite back loops
  window.ui.navHistory = (window.ui.navHistory || []).filter(item => navSnapshotKey(item) !== key);
  window.ui.navHistory.push(snap);
  if (window.ui.navHistory.length > 12) window.ui.navHistory.shift();
}

window.openOrbStore = function() {
  if (window.state.activeTab !== 'store' || window.state.storeTab !== 'orbs') {
    const snap = captureNavSnapshot();
    window.ui.storeOrigin = snap;
    pushNavSnapshot(snap);
  }
  window.state.storeTab = 'orbs';
  window.state.activeTab = 'store';
  window.renderApp();
  window.scrollActiveTabsIntoView();
  const main = document.getElementById('app-main');
  if (main) main.scrollTop = 0;
};

window.setTab = function(tab) {
  window.vibrateTap(8);
  const currentTab = window.state.activeTab || 'discover';
  if (tab === currentTab) return;
  if (tab !== 'store') window.ui.storeOrigin = null;
  if (tab === 'discover') {
    // Returning to root Discover clears stale tab back history
    window.ui.navHistory = [];
  } else {
    pushNavSnapshot(captureNavSnapshot());
  }
  window.state.activeTab = tab;
  window.renderApp();
  const main = document.getElementById('app-main');
  if (main) main.scrollTop = 0;
};
window.scrollActiveTabsIntoView = function() {
  requestAnimationFrame(() => {
    document.querySelectorAll('.pill-tabs').forEach(bar => {
      const active = bar.querySelector('.pill-tab.active');
      if (!active || bar.scrollWidth <= bar.clientWidth) return;
      const barRect = bar.getBoundingClientRect();
      const actRect = active.getBoundingClientRect();
      if (actRect.left < barRect.left + 8 || actRect.right > barRect.right - 8) {
        bar.scrollLeft += (actRect.left - barRect.left) - (bar.clientWidth / 2 - actRect.width / 2);
      }
    });
  });
};

window.setDiscoverFilter = f => { window.state.discoverFilter = f; window.renderApp(); window.scrollActiveTabsIntoView(); };
window.setStoreTab = t => { window.state.storeTab = t; window.renderApp(); window.scrollActiveTabsIntoView(); };
window.setGiftCatFilter = f => { window.vibrateTap(8); window.ui.giftCatFilter = f; window.renderApp(); window.scrollActiveTabsIntoView(); };
window.setProfileSubTab = t => {
  if (t === 'visitors' && typeof window.flappyMarkVisitorsSeen === 'function') {
    window.flappyMarkVisitorsSeen();
  }
  window.state.profileSubTab = t;
  window.renderApp();
  window.scrollActiveTabsIntoView();
};
window.setMessagesFilter = f => { window.ui.messagesFilter = f; window.renderApp(); window.scrollActiveTabsIntoView(); };
window.setAdminTab = t => { window.state.adminTab = t; window.renderOverlays(); };

/* Modals with deduplicated, valid-only nested back history */
window.openModal = (type, payload = null) => {
  const nextEntry = { type, payload };
  const nextKey = modalEntryKey(nextEntry);
  if (type !== 'exit_confirm' && window.ui.modal && window.ui.modal.type !== 'exit_confirm') {
    const curKey = modalEntryKey(window.ui.modal);
    if (curKey !== nextKey) {
      // Remove any duplicate earlier occurrence of either current or next modal to avoid loops
      window.ui.modalHistory = (window.ui.modalHistory || []).filter(e => {
        const k = modalEntryKey(e);
        return k !== curKey && k !== nextKey && isModalEntryValid(e);
      });
      if (isModalEntryValid(window.ui.modal)) {
        window.ui.modalHistory.push({ type: window.ui.modal.type, payload: window.ui.modal.payload });
      }
      if (window.ui.modalHistory.length > 15) window.ui.modalHistory.shift();
    }
  }
  window.ui.modal = nextEntry;
  window.renderOverlays();
};
window.closeModal = () => {
  window.ui.dmEmojiOpen = false;
  window.ui.dmGiftOpen = false;
  if (window.ui.modal?.type === 'exit_confirm') {
    window.ui.modal = null;
    window.renderOverlays();
    return;
  }
  let prev = null;
  while (window.ui.modalHistory && window.ui.modalHistory.length > 0) {
    const candidate = window.ui.modalHistory.pop();
    if (isModalEntryValid(candidate)) {
      prev = candidate;
      break;
    }
  }
  window.ui.modal = prev;
  window.renderOverlays();
};
window.closeAllModals = () => {
  window.ui.modalHistory = [];
  window.ui.modal = null;
  window.renderOverlays();
};

window.handleBackNavigation = function() {
  // Guard against rapid double-back / duplicate gesture fires
  const now = Date.now();
  if (now - (window.ui._lastBackTs || 0) < 180) {
    return 'debounced';
  }
  window.ui._lastBackTs = now;

  // 1. If centered exit dialog is open, treat Back as "VAZGEÇTİM" (stay on Discover)
  if (window.ui.modal && window.ui.modal.type === 'exit_confirm') {
    window.closeModal();
    return 'handled';
  }
  // 2. Close inline sub-menus/pickers BEFORE closing parent modal or voice room
  if (window.ui.dmGiftOpen || window.ui.dmEmojiOpen) {
    window.ui.dmGiftOpen = false;
    window.ui.dmEmojiOpen = false;
    window.renderOverlays();
    return 'handled';
  }
  if (window.ui.emojiPickerOpen) {
    window.ui.emojiPickerOpen = false;
    window.renderOverlays();
    return 'handled';
  }
  // 2.6 Dedicated back-button, keyboard-first & discard-progress guard for Marketplace listing composer
  if (window.ui.modal && window.ui.modal.type === 'mkt_create') {
    if (typeof window.mktHandleBackNavigation === 'function') {
      const res = window.mktHandleBackNavigation();
      if (res === 'handled') return 'handled';
    }
  }
  // 2.7 Dedicated back-button, keyboard-first & save-progress guard for Create Room modal
  if (window.ui.modal && window.ui.modal.type === 'create_room') {
    if (typeof window.crHandleBackNavigation === 'function') {
      const res = window.crHandleBackNavigation();
      if (res === 'handled') return 'handled';
    }
  }
  // 2.8 Dedicated back-button, keyboard-first & discard guard for Post composer (Bloğum & Akış)
  if (window.ui.modal && (window.ui.modal.type === 'eco_new_post' || window.ui.modal.type === 'new_post')) {
    if (typeof window.ecoHandleBackNavigation === 'function') {
      const res = window.ecoHandleBackNavigation();
      if (res === 'handled') return 'handled';
    }
  }
  // 3. If a modal/panel/detail sheet is open, return to its valid parent modal or close it
  if (window.ui.modal) {
    window.closeModal();
    return 'handled';
  }
  // 4. If inside a voice room:
  //    - 1st Back while keyboard/input is focused -> dismiss keyboard, KEEP draft text
  //    - 2nd Back while keyboard is closed and draft text exists -> clear draft text
  //    - Back when empty & unfocused -> normal room exit confirmation
  if (window.ui.activeRoomId) {
    const roomInput = document.getElementById('room-chat-input');
    const draftMap = window.ui._roomChatDraftByRoom || {};
    const currentDraft = roomInput ? roomInput.value : (draftMap[window.ui.activeRoomId] || '');
    const isInputFocused = !!(roomInput && document.activeElement === roomInput);
    if (isInputFocused) {
      if (window.ui.activeRoomId) {
        window.ui._roomChatDraftByRoom = draftMap;
        window.ui._roomChatDraftByRoom[window.ui.activeRoomId] = roomInput.value;
      }
      roomInput.blur();
      if (typeof window.syncRoomInputTypingState === 'function') window.syncRoomInputTypingState(false);
      return 'handled';
    }
    if (currentDraft && currentDraft.length > 0) {
      if (roomInput) roomInput.value = '';
      if (window.ui._roomChatDraftByRoom) delete window.ui._roomChatDraftByRoom[window.ui.activeRoomId];
      if (typeof window.syncRoomInputTypingState === 'function') window.syncRoomInputTypingState(false);
      return 'handled';
    }
    window.leaveVoiceRoom();
    return 'handled';
  }
  // 5. If in Store / Gold purchase opened from elsewhere, jump straight back to origin
  if (window.state.activeTab === 'store' && window.ui.storeOrigin) {
    const origin = window.ui.storeOrigin;
    window.ui.storeOrigin = null;
    window.ui.navHistory = [];
    restoreNavSnapshot(origin);
    window.renderApp();
    window.scrollActiveTabsIntoView();
    return 'handled';
  }
  // 6. Step back through deduplicated tab navigation history
  if (window.ui.navHistory && window.ui.navHistory.length > 0) {
    const prevSnap = window.ui.navHistory.pop();
    if (prevSnap.activeTab === 'discover') window.ui.navHistory = [];
    restoreNavSnapshot(prevSnap);
    window.renderApp();
    window.scrollActiveTabsIntoView();
    return 'handled';
  }
  // 7. If stack is empty and user is not on Discover, return safely to Discover root
  if (window.state.activeTab !== 'discover') {
    window.ui.navHistory = [];
    window.state.activeTab = 'discover';
    window.renderApp();
    return 'handled';
  }
  // 8. On root Discover screen -> show centered exit confirmation dialog (NEVER auto-exit)
  window.openModal('exit_confirm');
  return 'handled';
};

window.confirmExitApp = function() {
  window.ui.modalHistory = [];
  window.ui.modal = null;
  window.renderOverlays();
  if (window.VexonaNative && typeof window.VexonaNative.exitApp === 'function') {
    window.VexonaNative.exitApp();
  } else {
    window.showToast('Uygulamadan çıkış onaylandı');
  }
};

window.openCategoryActionModal = catId => window.openModal('category_action', catId);
window.openFullUserProfile = uid => {
  if (!uid) return;
  if (typeof window.flappyRecordProfileVisit === 'function') {
    window.flappyRecordProfileVisit(uid);
  }
  window.openModal('user_profile', uid);
};
window.openUserProfileModal = uid => {
  const me = typeof window.getMe === 'function' ? window.getMe() : null;
  if (me && uid && uid !== me.id && typeof window.flappyOpenMiniUserCard === 'function') {
    window.flappyOpenMiniUserCard(uid);
    return;
  }
  window.openModal('user_profile', uid);
};
window.openUserFullProfilePage = uid => {
  if (!uid) return;
  const me = typeof window.getMe === 'function' ? window.getMe() : null;
  if (me && uid === me.id) {
    if (typeof window.closeAllModals === 'function') window.closeAllModals();
    window.state.tab = 'profile';
    window.renderApp();
    return;
  }
  if (typeof window.flappyRecordProfileVisit === 'function') {
    window.flappyRecordProfileVisit(uid);
  }
  window.ui.otherProfileSubTab = 'blog';
  window.openModal('full_user_profile', uid);
};
window.setOtherProfileSubTab = tab => {
  window.ui.otherProfileSubTab = tab;
  window.renderOverlays();
};
window.openDirectChat = uid => window.openModal('direct_chat', uid);
window.openSendGiftModal = (giftId, roomId = '', targetUserId = '') => {
  window.ui.sendGiftCat = 'all';
  window.ui._giftTargetId = targetUserId || '';
  window.ui.giftPickerState = null;
  window.openModal('send_gift', { giftId, roomId, targetUserId });
};
window.openCommentsModal = pid => window.openModal('comments', pid);
window.openExternalShareModal = pid => window.openModal('external_share', pid);
window.LOBYGO_SHARE_URL = 'https://lobiyogo-545997846589.europe-west2.run.app';
window.shareExternally = async function(mode, postId) {
  const me = typeof window.getMe === 'function' ? window.getMe() : { name: 'Kullanıcı', username: '', profileId: '' };
  const appUrl = window.LOBYGO_SHARE_URL;
  let title = 'LOBIYOGO';
  let text = '';
  if (mode === 'post') {
    const post = (window.state?.posts || []).find(p => p.id === postId);
    const author = post ? (window.getUser ? window.getUser(post.userId) : null) : null;
    const authorName = author?.name || me.name || 'Kullanıcı';
    const postBody = String(post?.text || '').trim();
    title = `${authorName} — LOBIYOGO Paylaşımı`;
    text = postBody ? `${authorName}: "${postBody}"\n\n${appUrl}` : `${authorName} LOBIYOGO'da bir paylaşım yaptı!\n\n${appUrl}`;
  } else if (mode === 'profile') {
    const pid = me.profileId || 'VX-100101';
    const handle = me.username ? ` (${me.username})` : '';
    title = `${me.name} — LOBIYOGO Profili`;
    text = `LOBIYOGO'da beni bul: ${me.name}${handle}\nKullanıcı ID: ${pid}\n\n${appUrl}`;
  } else {
    title = 'LOBIYOGO — Sosyal Keşif & Sohbet';
    text = `LOBIYOGO'ya katıl, sohbet odalarında yeni arkadaşlarla tanış!\n\n${appUrl}`;
  }
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      await navigator.share({ title, text, url: appUrl });
      window.closeModal?.();
      window.showToast?.('📤 Paylaşıldı!');
      return;
    }
  } catch (err) {
    if (err && err.name === 'AbortError') return;
  }
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
    } else if (typeof document !== 'undefined') {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    window.closeModal?.();
    window.showToast?.('📋 Panoya kopyalandı! Diğer uygulamalara yapıştırıp paylaşabilirsin.');
  } catch (_) {
    window.showToast?.('⛔ Paylaşım bağlantısı kopyalanamadı.');
  }
};
window.openAuthScreen = () => { window.state.authenticated = false; window.renderOverlays(); };

window.completeAuth = function() {
  const consentEl = document.getElementById('auth-consent');
  if (consentEl && !consentEl.checked) {
    window.showToast('Devam etmek için 18+ ve kullanım koşullarını onayla');
    return;
  }
  const kvkkEl = document.getElementById('auth-kvkk-read');
  if (kvkkEl && !kvkkEl.checked) {
    window.showToast('Devam etmek için KVKK Aydınlatma Metni kutucuğunu onayla');
    return;
  }
  const email = (document.getElementById('auth-email')?.value || '').trim().toLowerCase();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    window.showToast('Lütfen geçerli bir Gmail veya e-posta adresi gir.');
    return;
  }
  const passEl = document.getElementById('auth-pass');
  const confirmEl = document.getElementById('auth-pass-confirm');
  if (passEl && passEl.value) {
    if (passEl.value.length < 10) {
      window.showToast('Uygulamaya özel şifre en az 10 karakter olmalıdır.');
      return;
    }
    if (confirmEl && passEl.value !== confirmEl.value) {
      window.showToast('Girilen şifreler birbiriyle eşleşmiyor.');
      return;
    }
  } else if (passEl) {
    window.showToast('Lütfen uygulamaya özel bir şifre belirle.');
    return;
  }
  const name = (document.getElementById('auth-name')?.value || '').trim();
  const gender = (document.getElementById('auth-gender')?.value || '').trim();
  const me = window.getMe();
  if (gender === 'male' || gender === 'female') {
    me.gender = gender;
  } else if (!me.gender) {
    window.showToast('Lütfen cinsiyetini seçiniz.');
    return;
  }
  if (name) {
    me.name = name;
    me.username = '@' + name.toLowerCase().replace(/[^a-z0-9_]/g, '');
  }
  window.state.authenticated = true;
  window.saveVexonaState();
  window.renderApp();
  window.showToast('Hoş geldin, ' + me.name + '!');
};

window.openSafetyFeedback = function() {
  const note = window.prompt('Güvenlik veya CSAE (çocuk güvenliği) bildiriminizi kısaca yazın:');
  if (!note || !note.trim()) return;
  const clean = note.trim().slice(0, 240);
  if (window.state.reports) {
    window.state.reports.unshift({
      id: 'rep_csae_' + Date.now(),
      target: 'Güvenlik / CSAE Bildirimi',
      reason: clean,
      status: 'Öncelikli',
      time: window.nowTime ? window.nowTime() : 'Şimdi',
    });
  }
  window.SENTINEL.logSecurityEvent('SAFETY_CSAE_REPORT', 'YÜKSEK', 'Uygulama içi güvenlik/CSAE bildirimi kaydedildi');
  window.saveVexonaState();
  window.renderOverlays();
  window.showToast('🚨 Bildirimin öncelikli incelemeye alındı');
};

/* Daily Reward & 7-Day Login Streak */
window.earnBadge = function(label) {
  const me = window.getMe();
  me.badges = me.badges || [];
  if (!me.badges.includes(label)) {
    me.badges.push(label);
    window.showToast(`🏅 Yeni rozet kazandın: ${label}`);
  }
};

window.claimDailyReward = function() {
  const today = new Date().toISOString().slice(0, 10);
  if (window.state.dailyClaimedDate === today) return;
  const rewards = window.VEXONA_STREAK_REWARDS || [100, 125, 150, 175, 225, 300, 500];
  const day = Math.min(7, Math.max(1, window.state.loginStreak || 1));
  const bonus = rewards[day - 1] || 150;
  const me = window.getMe();
  me.orbs += bonus;
  window.state.dailyClaimedDate = today;
  window.state.loginStreak = day >= 7 ? 1 : day + 1;
  if (day >= 7) window.earnBadge('⚡ 7 Gün Seri');
  window.addTx(`Günlük Seri Ödülü (G${day}/7)`, +bonus, 'reward');
  window.progressQuest('q1');
  window.vibrateTap(25);
  window.renderApp();
  window.showToast(`🎁 Gün ${day}/7: +${bonus} Loby Gold hesabına eklendi!`);
};

window.claimQuest = function(qid) {
  const q = window.state.quests.find(x => x.id === qid);
  if (!q || q.claimed || q.progress < q.target) return;
  q.claimed = true;
  window.getMe().orbs += q.reward;
  window.addTx('Görev: ' + q.title, +q.reward, 'reward');
  window.renderApp();
  window.showToast(`+${q.reward} Loby Gold kazandın!`);
};

/* Voice Rooms & Real-Time Matching (Strict Category Isolation) */
window.autoMatchRoom = function(catId = null) {
  const pool = window.state.rooms.filter(r => !r.locked && !r.isPrivate && r.autoMatch !== false && r.seats.some(s => !s) && (!catId || r.categoryId === catId));
  const target = pool[0] || null;
  if (!target) {
    window.showToast('Bu kategoride uygun eşleşme odası bulunamadı. Yeni oda açabilirsin!');
    window.openModal('create_room', catId);
    return;
  }
  window.closeModal();
  window.joinVoiceRoom(target.id);
  window.showToast('⚡ Eşleşme bulundu: ' + target.name);
};

window.submitCreateRoom = async function() {
  const name = (document.getElementById('cr-name')?.value || '').trim() || 'LOBIYOGO Toplu Sohbet Odası';
  const desc = (document.getElementById('cr-desc')?.value || '').trim() || 'Keyifli sohbet ve oyun odası';
  const catId = document.getElementById('cr-cat')?.value || 'battle_royale';
  const maxUsers = Math.min(10, Math.max(2, parseInt(document.getElementById('cr-max')?.value || '10', 10) || 10));
  const rules = (document.getElementById('cr-rules')?.value || '').trim() || 'Saygılı iletişim.';
  const isPrivate = !!document.getElementById('cr-private')?.checked;
  const rawPw = isPrivate ? (document.getElementById('cr-password')?.value || '').trim() : '';
  const pwObj = rawPw ? await window.SENTINEL.hashRoomSecret(rawPw) : null;
  const autoMatch = !!document.getElementById('cr-match')?.checked;
  const cat = window.getCat(catId);
  const me = window.getMe();
  const MAX_ROOMS_PER_USER = 4;
  if (typeof window.pruneEmptyRooms === 'function') window.pruneEmptyRooms();
  const myRoomCount = (window.state.rooms || []).filter(r => r && r.ownerId === me.id).length;
  if (myRoomCount >= MAX_ROOMS_PER_USER) {
    window.showToast(`⚠️ Her kullanıcı tüm kategorilerde en fazla ${MAX_ROOMS_PER_USER} oda açabilir. Yeni oda açmak için mevcut bir odanı kapat.`);
    return;
  }

  const fee = window.ROOM_CREATION_FEE_GOLD || 10;
  if (typeof window.ensureGoldState === 'function') window.ensureGoldState();
  const goldBal = typeof window.getGoldBalance === 'function' ? window.getGoldBalance() : 0;
  if (goldBal < fee) {
    window.showToast(`⚠️ Oda açmak için ${fee} Loby Gold gerekli. Mevcut bakiyen: ${goldBal} Loby Gold.`);
    return;
  }

  const roomCode = typeof window.generateUniqueRoomCode === 'function'
    ? window.generateUniqueRoomCode(catId)
    : `${catId.slice(0, 2).toUpperCase()}-${Date.now().toString(36).toUpperCase().slice(-6)}`;
  const nowMs = Date.now();
  const roomId = 'rm_' + nowMs;
  if (typeof window.recordGoldTx === 'function' && !window.recordGoldTx('room_creation_fee', -fee, roomId)) {
    window.showToast(`⚠️ Yeterli Loby Gold bulunamadı.`);
    return;
  }
  const seats = Array.from({ length: maxUsers }, (_, i) => i === 0 ? { userId: me.id, micOn: true, speaking: false, muted: false } : null);
  const room = {
    id: roomId, roomCode, name, desc, categoryId: catId, cover: cat.img,
    ownerId: me.id, modIds: [], maxUsers, isPrivate,
    passwordHash: pwObj?.hash || '', passwordSalt: pwObj?.salt || '',
    autoMatch, locked: false, isNew: true, roomStatus: 'active',
    textMutedUsers: [], miniChatBlockedUsers: [], lockedSeats: [],
    createdAt: nowMs, lastActivityAt: nowMs, emptySince: null, everUsed: false,
    rules, seats,
    messages: [{ id: 'ms_' + nowMs, type: 'system', text: `Oda kuruldu! Oda ID: ${roomCode} (-${fee} Loby Gold)` }]
  };
  window.state.rooms.unshift(room);
  if (window.LOBI_FIREBASE && typeof window.LOBI_FIREBASE.createRoomInFirestore === 'function') {
    window.LOBI_FIREBASE.createRoomInFirestore(room);
  }
  window.addLog(`Yeni oda açıldı: ${name}`);
  window.SENTINEL.logSecurityEvent('ROOM_CREATED', 'DÜŞÜK', `Oda oluşturuldu (${isPrivate ? 'özel' : 'açık'})`);
  window.ui.createRoomDraft = null;
  window.ui.crExitConfirm = false;
  window.closeAllModals();
  window.ui.activeRoomId = room.id;
  if (window.LOBI_FIREBASE && typeof window.LOBI_FIREBASE.subscribeRoomMessages === 'function') {
    window.LOBI_FIREBASE.subscribeRoomMessages(room.id);
  }
  window.progressQuest('q2');
  window.renderApp();
  window.renderOverlays();
  window.showToast('💬 Toplu sohbet odan açıldı!');
};

window.crSyncDraft = function() {
  const prev = window.ui.createRoomDraft || {};
  const g = id => document.getElementById(id);
  window.ui.createRoomDraft = {
    name: g('cr-name') ? g('cr-name').value : (prev.name || ''),
    desc: g('cr-desc') ? g('cr-desc').value : (prev.desc || ''),
    cat: g('cr-cat') ? g('cr-cat').value : (prev.cat || ''),
    max: g('cr-max') ? g('cr-max').value : (prev.max || '10'),
    rules: g('cr-rules') ? g('cr-rules').value : (prev.rules || 'Saygılı iletişim, spam yasak.'),
    isPrivate: g('cr-private') ? g('cr-private').checked : Boolean(prev.isPrivate),
    autoMatch: g('cr-match') ? g('cr-match').checked : (prev.autoMatch !== undefined ? prev.autoMatch : true),
    password: g('cr-password') ? g('cr-password').value : (prev.password || ''),
  };
};

window.crSaveDraftAndClose = function() {
  window.ui.createRoomDraft = null;
  window.ui.crExitConfirm = false;
  window.ui.crKeyboardOpen = false;
  window.closeModal();
};

window.crHandleBackNavigation = function() {
  window.crSyncDraft();
  // 1) If exit-confirm overlay is already visible, dismiss it and stay in form
  if (window.ui.crExitConfirm) {
    window.ui.crExitConfirm = false;
    window.renderOverlays();
    return 'handled';
  }
  // 2) If keyboard / text input is focused, close keyboard FIRST without closing modal
  const ae = typeof document !== 'undefined' ? document.activeElement : null;
  const inputFocused = ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT');
  if (window.ui.crKeyboardOpen || inputFocused) {
    try { if (inputFocused) ae.blur(); } catch (_) {}
    try {
      if (window.VexonaNative && typeof window.VexonaNative.hideKeyboard === 'function') {
        window.VexonaNative.hideKeyboard();
      }
    } catch (_) {}
    window.ui.crKeyboardOpen = false;
    return 'handled';
  }
  // 3) Keyboard is already closed → show "İlerleme kaydedilecek" prompt
  window.ui.crExitConfirm = true;
  window.renderOverlays();
  return 'handled';
};

window.ROOM_KICK_BAN_MS = 9 * 60 * 1000;

window.setRoomKickBan = function(room, userId) {
  if (!room || !userId) return;
  room.kickedBans = (room.kickedBans && typeof room.kickedBans === 'object') ? room.kickedBans : {};
  room.kickedBans[userId] = Date.now() + window.ROOM_KICK_BAN_MS;
};

window.checkRoomKickBan = function(room, userId) {
  if (!room || !userId || !room.kickedBans || typeof room.kickedBans !== 'object') return false;
  const until = Number(room.kickedBans[userId] || 0);
  if (until > Date.now()) return true;
  if (until > 0) delete room.kickedBans[userId];
  return false;
};

window.joinVoiceRoom = function(roomId, bypassed = false) {
  const room = window.state.rooms.find(r => r.id === roomId);
  if (!room) return;
  const me = window.getMe();
  const isOwner = room.ownerId === me.id;
  if (!isOwner && window.checkRoomKickBan(room, me.id)) {
    window.showToast('⛔ Bu odadan atıldınız, 9 dk boyunca giremezsiniz.');
    return;
  }
  if (room.followersOnly && !isOwner) {
    const owner = window.getUser ? window.getUser(room.ownerId) : null;
    const ownerFollowsMe = Array.isArray(owner?.followingIds) && owner.followingIds.includes(me.id);
    if (!ownerFollowsMe) {
      window.showToast('👥 Bu odaya sadece oda sahibinin takip ettiği kişiler girebilir.');
      return;
    }
  }
  const hasPassword = !!(room.passwordHash || room.password);
  if ((room.locked || hasPassword) && !isOwner && !bypassed) {
    if (hasPassword) {
      window.openModal('room_password', room.id);
      return;
    }
    window.showToast('🔒 Bu oda kilitli!');
    return;
  }
  const isAlreadyHere = window.ui.activeRoomId === room.id;
  if (!window.ui.activeRoomId) {
    window.ui.roomOrigin = captureNavSnapshot();
  }
  window.ui.activeRoomId = room.id;
  room.emptySince = null;
  room.audienceIds = room.audienceIds || [];
  if (String(room.roomCode || '').trim().toUpperCase() === 'BR-9T3PGW' && window.PK_BATTLE && typeof window.PK_BATTLE.addTestBotToRoom === 'function') {
    window.PK_BATTLE.addTestBotToRoom(room.id, true);
  }
  const seated = room.seats.some(s => s && s.userId === me.id);
  if (!seated && !room.audienceIds.includes(me.id)) {
    room.audienceIds.push(me.id);
  }
  if (!isAlreadyHere) {
    room.messages.push({ id: 'join_' + Date.now(), type: 'system', text: `${me.name} odaya girdi.` });
    if (window.GROWTH && typeof window.GROWTH.showRoomEntryBanner === 'function') {
      window.GROWTH.showRoomEntryBanner(room.id, me);
    }
    if (typeof window.addLobyPassXp === 'function') window.addLobyPassXp(15);
  }
  window.progressQuest('q2');
  window.renderOverlays();
  window.saveVexonaState();
};

window.verifyRoomPassword = async function(roomId) {
  const rl = window.SENTINEL.checkRateLimit('room_pw_' + roomId, 5, 30000);
  if (!rl.allowed) {
    window.showToast('Çok fazla deneme! 30 sn sonra tekrar dene.');
    return;
  }
  const room = window.state.rooms.find(r => r.id === roomId);
  const inp = (document.getElementById('rp-input')?.value || '').trim();
  if (!room) return;
  let ok = false;
  if (room.passwordHash && room.passwordSalt) {
    const check = await window.SENTINEL.hashRoomSecret(inp, room.passwordSalt);
    ok = window.SENTINEL.timingSafeEqual(check.hash, room.passwordHash);
  } else if (room.password) {
    ok = window.SENTINEL.timingSafeEqual(inp, room.password);
  }
  if (ok) {
    window.closeModal();
    window.joinVoiceRoom(roomId, true);
    window.showToast('🔓 Odaya giriş yapıldı!');
  } else {
    window.SENTINEL.logSecurityEvent('ROOM_PW_FAIL', 'ORTA', `Başarısız oda şifresi denemesi (${roomId})`);
    window.showToast('Hatalı oda şifresi!');
  }
};

window.ROOM_EMPTY_TTL_MS = 24 * 60 * 60 * 1000;

window.isRoomOccupied = function(r) {
  if (!r || typeof r !== 'object') return false;
  const seated = Array.isArray(r.seats) && r.seats.some(Boolean);
  const audience = Array.isArray(r.audienceIds) && r.audienceIds.length > 0;
  return seated || audience;
};

window.pruneEmptyRooms = function() {
  if (!Array.isArray(window.state.rooms)) return;
  const now = Date.now();
  const before = window.state.rooms.length;
  window.state.rooms = window.state.rooms.filter(r => {
    if (!r || typeof r !== 'object') return false;
    if (window.isRoomOccupied(r)) {
      r.emptySince = null;
      return true;
    }
    if (typeof r.emptySince !== 'number') {
      r.emptySince = now;
      return true;
    }
    return (now - r.emptySince) < window.ROOM_EMPTY_TTL_MS;
  });
  if (window.state.rooms.length < before && window.ui.activeRoomId && !window.state.rooms.some(r => r.id === window.ui.activeRoomId)) {
    window.ui.activeRoomId = null;
  }
};

window.requestDeleteOwnRoom = function(roomId) {
  window.openModal('delete_room_confirm', roomId);
};

window.deleteOwnRoom = function(roomId) {
  const me = window.getMe();
  const target = (window.state.rooms || []).find(r => r.id === roomId);
  if (!target) {
    if (window.ui.modal && window.ui.modal.type === 'delete_room_confirm') window.closeModal();
    return;
  }
  if (target.ownerId !== me.id && me.role !== 'admin') {
    if (window.ui.modal && window.ui.modal.type === 'delete_room_confirm') window.closeModal();
    window.showToast('Bu odayı yalnızca oda sahibi silebilir.');
    return;
  }
  if (window.PK_BATTLE && typeof window.PK_BATTLE.isActivePk === 'function' && window.PK_BATTLE.isActivePk(target)) {
    if (window.ui.modal && window.ui.modal.type === 'delete_room_confirm') window.closeModal();
    window.showToast('⛔ PK bitmeden bu ekran kapatılamaz.');
    return;
  }
  window.state.rooms = window.state.rooms.filter(r => r.id !== roomId);
  if (window.ui.activeRoomId === roomId) window.ui.activeRoomId = null;
  if (window.ui.modal && window.ui.modal.type === 'delete_room_confirm') window.closeModal();
  window.saveVexonaState();
  window.vibrateTap?.(12);
  window.renderApp();
  window.showToast('🗑️ Oda kapatıldı ve silindi. Yeni oda açabilirsin.');
};

window.leaveVoiceRoom = function(confirmed = false) {
  if (!confirmed) {
    if (window.ui.activeRoomId) {
      window.openModal('room_exit_confirm');
    }
    return;
  }
  window.closeAllModals();
  const leavingId = window.ui.activeRoomId;
  if (leavingId) {
    const room = window.state.rooms.find(r => r.id === leavingId);
    const me = window.getMe();
    if (room) {
      room.audienceIds = (room.audienceIds || []).filter(uid => uid !== me.id);
      if (Array.isArray(room.seats)) {
        room.seats = room.seats.map(s => (s && s.userId === me.id) ? null : s);
      }
      room.messages.push({ id: 'lv_' + Date.now(), type: 'system', text: `${me.name} odadan çıktı.` });
    }
  }
  window.ui.activeRoomId = null;
  window.pruneEmptyRooms();
  window.saveVexonaState();
  if (window.ui.roomOrigin) {
    const origin = window.ui.roomOrigin;
    window.ui.roomOrigin = null;
    restoreNavSnapshot(origin);
    window.renderApp();
    window.scrollActiveTabsIntoView();
    return;
  }
  window.renderOverlays();
};

window.clickSeat = function(roomId, idx) {
  const room = window.state.rooms.find(r => r.id === roomId);
  if (!room) return;
  const me = window.getMe();
  const isModOrOwner = room.ownerId === me.id || (room.modIds || []).includes(me.id);
  const lockedSeats = room.lockedSeats || [];
  const seat = room.seats[idx];
  window.vibrateTap(10);
  if (!seat) {
    if (lockedSeats.includes(idx)) {
      window.showToast('🔒 Bu koltuk kilitli.');
      return;
    }
    // Move from previous seat if seated
    const prev = room.seats.findIndex(s => s && s.userId === me.id);
    if (prev >= 0) room.seats[prev] = null;
    room.seats[idx] = { userId: me.id, micOn: false, speaking: false, muted: false };
    room.audienceIds = (room.audienceIds || []).filter(uid => uid !== me.id);
    window.renderOverlays();
    window.saveVexonaState();
  } else if (seat.userId === me.id) {
    window.openFullUserProfile(seat.userId);
  } else if (isModOrOwner) {
    window.openModal('seat_actions', { roomId, seatIdx: idx });
  } else {
    window.openFullUserProfile(seat.userId);
  }
};

window.standUpSeat = function(roomId) {
  const room = window.state.rooms.find(r => r.id === roomId);
  if (!room) return;
  const me = window.getMe();
  const idx = room.seats.findIndex(s => s && s.userId === me.id);
  if (idx >= 0) {
    room.seats[idx] = null;
    room.audienceIds = room.audienceIds || [];
    if (!room.audienceIds.includes(me.id)) room.audienceIds.push(me.id);
    window.renderOverlays();
    window.saveVexonaState();
  }
};

window.toggleMyMic = function() {};

window.sendRoomMessage = function(roomId) {
  const input = document.getElementById('room-chat-input');
  const text = (input?.value || '').trim();
  if (!text) return;
  const rl = window.SENTINEL.checkRateLimit('room_msg', 6, 8000);
  if (!rl.allowed) { window.showToast('🛡️ Çok hızlı mesaj gönderiyorsun. Biraz bekle.'); return; }
  const check = window.SENTINEL.analyzeContentRisk(text);
  if (!check.allowed) { window.showToast('⛔ ' + (check.reasons[0] || 'İçerik engellendi')); return; }
  const room = window.state.rooms.find(r => r.id === roomId);
  if (!room) return;
  const me = window.getMe();
  if ((room.miniChatBlockedUsers || []).includes(me.id)) {
    window.showToast('🚫 Bu odada mini chat mesajı göndermen oda sahibi tarafından engellendi.');
    return;
  }
  if ((room.textMutedUsers || []).includes(me.id)) {
    window.showToast('🔇 Bu odada yazılı mesajların oda sahibi tarafından susturuldu.');
    return;
  }
  const mySeatIdx = Array.isArray(room.seats) ? room.seats.findIndex(s => s && s.userId === me.id) : -1;
  const msgObj = { id: 'rm_' + Date.now(), author: me.name, text };
  if (mySeatIdx >= 0) msgObj.seatNum = mySeatIdx + 1;
  room.messages.push(msgObj);
  if (window.LOBI_FIREBASE && typeof window.LOBI_FIREBASE.sendRoomMessageToFirestore === 'function') {
    window.LOBI_FIREBASE.sendRoomMessageToFirestore(roomId, msgObj);
  }
  if (window.ui._roomChatDraftByRoom) {
    delete window.ui._roomChatDraftByRoom[roomId];
  }
  window.ui._kbClosingFromSend = true;
  if (input) {
    input.value = '';
    input.blur();
  }
  window.ui._kbClosingFromSend = false;
  window.syncRoomInputTypingState(false, true);
  window.renderOverlays();
  window.saveVexonaState();
};

window.syncRoomInputTypingState = function(isFocused, immediate = false) {
  const bar = document.getElementById('room-controls-bar');
  const input = document.getElementById('room-chat-input');
  const overlay = document.querySelector('.voice-room-overlay');
  if (window.ui && window.ui.activeRoomId && input) {
    window.ui._roomChatDraftByRoom = window.ui._roomChatDraftByRoom || {};
    if (input.value.length > 0) {
      window.ui._roomChatDraftByRoom[window.ui.activeRoomId] = input.value;
    } else {
      delete window.ui._roomChatDraftByRoom[window.ui.activeRoomId];
    }
  }
  if (window.ui._kbClosingFromSend && !immediate) return;
  const hasText = !!(input && input.value.trim().length > 0);
  if (bar) {
    bar.classList.toggle('typing-active', !!isFocused || hasText);
  }
  if (!isFocused && !immediate) {
    if (window._lobiKbBlurTimer) clearTimeout(window._lobiKbBlurTimer);
    window._lobiKbBlurTimer = setTimeout(() => {
      window._lobiKbBlurTimer = null;
      const stillFocused = document.activeElement && document.activeElement.id === 'room-chat-input';
      if (stillFocused) return;
      window._lobiApplyRoomKbState(false);
    }, 60);
    return;
  }
  if (window._lobiKbBlurTimer) {
    clearTimeout(window._lobiKbBlurTimer);
    window._lobiKbBlurTimer = null;
  }
  window._lobiApplyRoomKbState(!!isFocused);
};

window._lobiApplyRoomKbState = function(isKbActive) {
  const bar = document.getElementById('room-controls-bar');
  const overlay = document.querySelector('.voice-room-overlay');
  if (!bar || !overlay) return;
  const vv = window.visualViewport;
  const kbInset = vv ? Math.max(0, Math.round((window.innerHeight || 0) - vv.height - (vv.offsetTop || 0))) : 0;
  const active = Boolean(isKbActive || kbInset > 80);

  if (overlay._lastKbActive === active && overlay._lastKbInset === kbInset) return;
  overlay._lastKbActive = active;
  overlay._lastKbInset = kbInset;

  if (active) {
    if (!overlay.dataset.baseHeight) {
      const h = Math.max(window.innerHeight || 0, overlay.getBoundingClientRect().height || 0);
      if (h > 300) {
        overlay.dataset.baseHeight = String(Math.round(h));
        overlay.style.height = `${Math.round(h)}px`;
      }
    }
    overlay.classList.add('kb-open');
    bar.classList.add('kb-float');
    bar.style.setProperty('--kb-offset', `${kbInset}px`);
    if (overlay.scrollTop !== 0) overlay.scrollTop = 0;
  } else {
    bar.classList.remove('kb-float');
    bar.style.removeProperty('--kb-offset');
    overlay.classList.remove('kb-open');
    if (overlay.dataset.baseHeight) {
      overlay.style.removeProperty('height');
      delete overlay.dataset.baseHeight;
    }
  }
};

window._lobiSyncRoomKbOffset = function() {
  if (window._lobiKbRaf) return;
  window._lobiKbRaf = requestAnimationFrame(() => {
    window._lobiKbRaf = null;
    const inputFocused = document.activeElement && document.activeElement.id === 'room-chat-input';
    window._lobiApplyRoomKbState(inputFocused);
  });
};

if (typeof window !== 'undefined' && window.visualViewport && !window._lobiVvBound) {
  window._lobiVvBound = true;
  window.visualViewport.addEventListener('resize', () => {
    window._lobiSyncRoomKbOffset();
  });
  window.visualViewport.addEventListener('scroll', () => {
    window._lobiSyncRoomKbOffset();
  });
}

window.toggleEmojiPicker = function() {
  window.ui.emojiPickerOpen = !window.ui.emojiPickerOpen;
  window.renderOverlays();
};

window.sendRoomEmoji = function(roomId, emoji = '') {
  const emojis = ['🔥', '🎉', '👏', '💜', '⚡', '🎧', '😂'];
  const pick = emoji || emojis[Math.floor(Math.random() * emojis.length)];
  const room = window.state.rooms.find(r => r.id === roomId);
  if (!room) return;
  room.messages.push({ id: 'rm_' + Date.now(), author: window.getMe().name, text: pick });
  window.ui.emojiPickerOpen = false;
  window.renderOverlays();
  window.saveVexonaState();
};

/* Room Moderation */
window.saveRoomRules = id => {
  const r = window.state.rooms.find(x => x.id === id);
  const val = (document.getElementById('ra-rules')?.value || '').trim();
  if (r && val) {
    r.rules = val;
    window.addLog(`${r.name}: oda kuralları güncellendi`);
    window.renderOverlays();
    window.saveVexonaState();
    window.showToast('Oda kuralları kaydedildi');
  }
};
window.toggleRoomLock = function(id) {
  const r = window.state.rooms.find(x => x.id === id);
  const me = window.getMe();
  if (!r || !me) return;
  if (r.ownerId !== me.id) {
    window.showToast('⚠️ Bu işlem yalnızca oda sahibi içindir.');
    return;
  }
  const isLockedOrPw = !!(r.locked || r.passwordHash || r.password);
  if (isLockedOrPw) {
    r.locked = false;
    r.password = '';
    r.passwordHash = '';
    r.passwordSalt = '';
    r.isPrivate = !!r.followersOnly;
    window.addLog(`${r.name}: oda şifresi kaldırıldı`);
    window.renderOverlays();
    window.saveVexonaState();
    window.showToast('🔓 Oda şifresi kaldırıldı. Oda artık şifresiz açık.');
  } else {
    window.openModal('room_set_password', r.id);
  }
};

window.returnToRoomAdmin = function(roomId) {
  window.ui.modalHistory = [];
  window.ui.modal = { type: 'room_admin', payload: roomId };
  window.renderOverlays();
};

window.setRoomLockPassword = async function(id) {
  const r = window.state.rooms.find(x => x.id === id);
  const me = window.getMe();
  if (!r || !me || r.ownerId !== me.id) {
    window.showToast('⚠️ Bu işlem yalnızca oda sahibi içindir.');
    return;
  }
  const rawPw = (document.getElementById('rsp-input')?.value || '').trim();
  if (!rawPw) {
    window.showToast('⚠️ Lütfen bir oda şifresi yaz.');
    return;
  }
  r.locked = true;
  window.addLog(`${r.name}: şifre ile kilitlendi`);
  window.returnToRoomAdmin(r.id);
  window.showToast('🔒 Oda şifrelendi ve kilitlendi.');
  try {
    if (window.SENTINEL && typeof window.SENTINEL.hashRoomSecret === 'function') {
      const pwObj = await window.SENTINEL.hashRoomSecret(rawPw);
      r.passwordHash = pwObj.hash;
      r.passwordSalt = pwObj.salt;
      r.password = '';
    } else {
      r.password = rawPw;
      r.passwordHash = '';
      r.passwordSalt = '';
    }
  } catch (err) {
    r.password = rawPw;
    r.passwordHash = '';
    r.passwordSalt = '';
  }
  if (typeof window.saveVexonaState === 'function') window.saveVexonaState();
};

window.toggleRoomMatch = id => { const r = window.state.rooms.find(x => x.id === id); if (r) { r.autoMatch = !r.autoMatch; window.renderOverlays(); window.saveVexonaState(); } };

window.toggleRoomFollowersOnly = function(id) {
  const r = window.state.rooms.find(x => x.id === id);
  const me = window.getMe();
  if (!r || !me) return;
  if (r.ownerId !== me.id) {
    window.showToast('⚠️ Bu işlem yalnızca oda sahibi içindir.');
    return;
  }
  r.followersOnly = !r.followersOnly;
  r.isPrivate = !!r.followersOnly;
  window.addLog(`${r.name}: ${r.followersOnly ? 'sadece takip edilenlere özel yapıldı' : 'herkese açık yapıldı'}`);
  window.renderOverlays();
  window.saveVexonaState();
  window.showToast(r.followersOnly ? '👥 Oda artık sadece takip ettiklerine açık.' : '🌍 Oda artık herkese açık.');
};

window.toggleRoomPrivacy = window.toggleRoomFollowersOnly;
window.requestCloseRoom = id => {
  window.openModal('close_room_confirm', id);
};
window.closeRoomPermanently = id => {
  window.state.rooms = window.state.rooms.filter(x => x.id !== id);
  window.ui.activeRoomId = null;
  if (typeof window.closeAllModals === 'function') window.closeAllModals();
  else window.closeModal();
  window.addLog(`Oda kapatıldı (${id})`);
  if (typeof window.saveVexonaState === 'function') window.saveVexonaState();
  window.renderApp();
  window.showToast('Oda kapatıldı');
};
window.modMuteSeat = (id, idx) => { const r = window.state.rooms.find(x => x.id === id); if (r && r.seats[idx]) { r.seats[idx].muted = !r.seats[idx].muted; r.seats[idx].speaking = false; window.addLog(`Moderatör: Koltuk ${idx + 1} susturma değiştirildi`); window.renderOverlays(); window.saveVexonaState(); } };
window.modToggleRole = (id, uid) => { const r = window.state.rooms.find(x => x.id === id); if (!r) return; r.modIds = r.modIds || []; const i = r.modIds.indexOf(uid); if (i >= 0) r.modIds.splice(i, 1); else r.modIds.push(uid); window.renderOverlays(); window.saveVexonaState(); };
window.modKickSeat = (id, idx) => { const r = window.state.rooms.find(x => x.id === id); if (r && r.seats[idx]) { const u = window.getUser(r.seats[idx].userId); r.seats[idx] = null; r.audienceIds = (r.audienceIds || []).filter(uid => uid !== u.id); if (typeof window.setRoomKickBan === 'function') window.setRoomKickBan(r, u.id); r.messages.push({ id: 'k_' + Date.now(), type: 'system', text: `${u.name} odadan atıldı.` }); window.renderOverlays(); window.saveVexonaState(); window.showToast(`🚪 ${u.name} odadan atıldı (9 dk boyunca giremez).`); } };

window.openKickAudienceConfirm = function(roomId, userId) {
  const r = (window.state.rooms || []).find(x => x && x.id === roomId);
  const me = window.getMe();
  if (!r || !me || r.ownerId !== me.id) {
    window.showToast('⚠️ Bu işlem yalnızca oda sahibi içindir.');
    return;
  }
  if (!userId || userId === me.id) return;
  window.openModal('room_kick_confirm', { roomId, userId });
};

window.kickAudienceUser = function(roomId, userId) {
  const r = (window.state.rooms || []).find(x => x && x.id === roomId);
  const me = window.getMe();
  if (!r || !me || r.ownerId !== me.id) {
    window.showToast('⚠️ Bu işlem yalnızca oda sahibi içindir.');
    return;
  }
  if (!userId || userId === me.id) return;
  const u = window.getUser ? window.getUser(userId) : null;
  const name = u?.name || 'Kullanıcı';
  r.audienceIds = (r.audienceIds || []).filter(uid => uid !== userId);
  if (Array.isArray(r.seats)) {
    r.seats = r.seats.map(s => (s && s.userId === userId ? null : s));
  }
  r.kickedUserIds = Array.isArray(r.kickedUserIds) ? r.kickedUserIds : [];
  if (!r.kickedUserIds.includes(userId)) r.kickedUserIds.push(userId);
  if (typeof window.setRoomKickBan === 'function') window.setRoomKickBan(r, userId);
  r.messages = Array.isArray(r.messages) ? r.messages : [];
  r.messages.push({ id: 'k_' + Date.now(), type: 'system', text: `${name} odadan atıldı.` });
  window.closeModal();
  window.renderOverlays();
  if (typeof window.saveVexonaState === 'function') window.saveVexonaState();
  window.showToast(`🚪 ${name} odadan atıldı (9 dk boyunca giremez).`);
};

/* Gifts, Store & Economy */
window.buyOrbPack = function(packId) {
  const pk = window.VEXONA_ORB_PACKS.find(x => x.id === packId);
  if (!pk) return;
  window.getMe().orbs += pk.orbs;
  window.addTx(pk.name + ' Satın Alındı', +pk.orbs, 'reward');
  window.renderApp();
  window.showToast(`+${pk.orbs.toLocaleString('tr-TR')} Loby Gold yüklendi!`);
};

window.sendDmGiftNotification = function(targetId, { icon = '🎁', name = 'Hediye', qty = 1, cost = 0, text = '', kind = 'gift' } = {}) {
  if (!targetId) return;
  const me = window.getMe();
  if (!me || targetId === me.id) return;
  window.state.conversations = Array.isArray(window.state.conversations) ? window.state.conversations : [];
  let conv = window.state.conversations.find(c => c.userId === targetId);
  if (!conv) {
    conv = { id: 'c_' + targetId, userId: targetId, unread: 0, request: false, messages: [] };
    window.state.conversations.unshift(conv);
  }
  conv.request = false;
  const target = window.getUser(targetId);
  const label = qty > 1 ? `${name} ×${qty}` : name;
  const msgObj = {
    id: 'dmg_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
    from: 'me',
    type: 'gift',
    giftKind: kind,
    giftIcon: icon,
    giftName: label,
    cost,
    text: text || `${icon} ${me.name}, ${target?.name || 'kullanıcı'} kişisine ${label} gönderdi!`,
    time: window.nowTime()
  };
  conv.messages.push(msgObj);
  if (window.LOBI_FIREBASE && typeof window.LOBI_FIREBASE.sendDmMessageToFirestore === 'function') {
    window.LOBI_FIREBASE.sendDmMessageToFirestore(targetId, msgObj);
  }
};

window.startDmAuraFabDrag = function(ev, btn) {
  if (!ev || !btn) return;
  const container = btn.closest('.dm-fullscreen');
  if (!container) return;
  ev.preventDefault();
  const cRect = container.getBoundingClientRect();
  const bRect = btn.getBoundingClientRect();
  const startX = ev.clientX;
  const startY = ev.clientY;
  const origLeft = bRect.left - cRect.left;
  const origTop = bRect.top - cRect.top;
  let moved = false;
  let latestLeft = origLeft;
  let latestTop = origTop;
  const pad = 6;
  const minTop = 58;
  const maxLeft = Math.max(pad, cRect.width - bRect.width - pad);
  const maxTop = Math.max(minTop, cRect.height - bRect.height - 64);

  const onMove = (me) => {
    const dx = me.clientX - startX;
    const dy = me.clientY - startY;
    if (!moved && Math.hypot(dx, dy) >= 6) {
      moved = true;
      btn.classList.add('dragging');
      btn.style.transform = 'none';
      btn.style.bottom = 'auto';
    }
    if (!moved) return;
    latestLeft = Math.max(pad, Math.min(maxLeft, origLeft + dx));
    latestTop = Math.max(minTop, Math.min(maxTop, origTop + dy));
    btn.style.left = `${latestLeft}px`;
    btn.style.top = `${latestTop}px`;
  };

  const onUp = () => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
    btn.classList.remove('dragging');
    if (moved) {
      const xPct = (latestLeft / Math.max(1, cRect.width)) * 100;
      const yPct = (latestTop / Math.max(1, cRect.height)) * 100;
      if (window.state) {
        window.state.dmAuraFabPos = {
          xPct: Math.max(2, Math.min(92, Number(xPct.toFixed(2)))),
          yPct: Math.max(10, Math.min(88, Number(yPct.toFixed(2)))),
        };
        if (typeof window.saveVexonaState === 'function') window.saveVexonaState();
      }
      return;
    }
    const peerUid = btn.getAttribute('data-peer-uid') || '';
    if (peerUid && typeof window.openModal === 'function') {
      window.openModal('dm_aura_panel', peerUid);
    }
  };

  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerup', onUp, { passive: true });
  window.addEventListener('pointercancel', onUp, { passive: true });
};

window.getLocalDayKey = function() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

window.ensureDmAuraBondState = function() {
  if (!window.state) return;
  if (!window.state.dmAuraBonds || typeof window.state.dmAuraBonds !== 'object') {
    window.state.dmAuraBonds = {};
  }
  if (!window.state.dmDailyAuraLog || typeof window.state.dmDailyAuraLog !== 'object') {
    window.state.dmDailyAuraLog = {};
  }
};

window.getDmAuraBondScore = function(peerUid) {
  window.ensureDmAuraBondState();
  return Math.max(0, Math.round(Number(window.state.dmAuraBonds[peerUid]) || 0));
};

window.hasSentDailyAuraToday = function(peerUid) {
  window.ensureDmAuraBondState();
  return window.state.dmDailyAuraLog[peerUid] === window.getLocalDayKey();
};

window.addDmAuraBond = function(peerUid, delta) {
  window.ensureDmAuraBondState();
  const amt = Math.max(0, Math.round(Number(delta) || 0));
  if (!peerUid || amt <= 0) return 0;
  const prev = window.getDmAuraBondScore(peerUid);
  const next = prev + amt;
  window.state.dmAuraBonds[peerUid] = next;
  if (prev < 1000 && next >= 1000) {
    if (typeof window.ensureSocialPrivacyState === 'function') window.ensureSocialPrivacyState();
    window.state.closeFriends = Array.isArray(window.state.closeFriends) ? window.state.closeFriends : [];
    if (!window.state.closeFriends.includes(peerUid)) {
      window.state.closeFriends.push(peerUid);
    }
  }
  return next;
};

window.getVipAuraMultiplier = function(sender, recipient) {
  const multFor = u => {
    if (!u) return 1;
    if (window.GROWTH && typeof window.GROWTH.getUserVipTier === 'function') {
      const t = window.GROWTH.getUserVipTier(u);
      if (t === 'royal') return 2;
      if (t === 'gold') return 1.2;
      return 1;
    }
    const act = (typeof window.flappyIsUserVipActive === 'function')
      ? window.flappyIsUserVipActive(u)
      : Boolean(u.vip && (!u.vipUntilMs || Number(u.vipUntilMs) > Date.now()));
    return act ? 2 : 1;
  };
  return Math.max(multFor(sender), multFor(recipient));
};

window.sendDailyDmAura = function(peerUid) {
  window.ensureDmAuraBondState();
  const me = window.getMe();
  const target = window.getUser(peerUid);
  if (!me || !target || target.id === me.id) return;
  if (typeof window.isDmBlockedBetween === 'function' && window.isDmBlockedBetween(peerUid)) {
    window.showToast('⛔ Engellenen kullanıcıya Aura gönderilemez.');
    return;
  }
  if (window.hasSentDailyAuraToday(peerUid)) {
    window.showToast('✨ Bugünkü günlük Aura hakkını kullandın. 00:00\'da yenilenir.');
    return;
  }
  const mult = window.getVipAuraMultiplier(me, target);
  const auraGain = 20 * mult;
  window.state.dmDailyAuraLog[peerUid] = window.getLocalDayKey();
  target.protection = (target.protection || 0) + auraGain;
  window.recordSocialGiftEvent({
    targetId: target.id,
    kind: 'aura',
    icon: '✨',
    name: `+${auraGain} Aura`,
    auraAmount: auraGain,
    qty: 1,
    cost: 0,
    skipDm: true,
    skipBond: true,
  });
  const nextScore = window.addDmAuraBond(peerUid, auraGain);
  if (typeof window.vibrateTap === 'function') window.vibrateTap(16);
  if (typeof window.saveVexonaState === 'function') window.saveVexonaState();
  window.renderApp();
  window.renderOverlays();
  if (nextScore >= 1000 && nextScore - auraGain < 1000) {
    window.showToast(`💚 Tebrikler! ${target.name} ile yakın arkadaş oldunuz (1000/1000)!`);
  } else {
    window.showToast(`✨ ${target.name} kişisine +${auraGain} Aura${mult > 1 ? ' (VIP 2x)' : ''} gönderildi!`);
  }
};

window.recordSocialGiftEvent = function({ targetId, kind = 'gift', icon = '🎁', img = '', name = 'Hediye', qty = 1, cost = 0, auraAmount = 0, dmText = '', skipHistory = false, skipDm = false, skipBond = false } = {}) {
  const me = window.getMe();
  const target = window.getUser(targetId);
  if (!me || !target) return;
  if (!skipHistory) {
    window.state.giftHistory = Array.isArray(window.state.giftHistory) ? window.state.giftHistory : [];
    const entry = {
      id: 'gh_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
      senderId: me.id,
      recipientId: target.id,
      recipientName: target.name,
      from: me.name,
      to: target.name,
      kind,
      name,
      icon,
      img: img || '',
      qty,
      cost,
      totalCost: cost * qty,
      ts: window.nowTime(),
      time: 'Şimdi ' + window.nowTime()
    };
    if (Number(auraAmount) > 0) entry.auraAmount = Number(auraAmount);
    window.state.giftHistory.unshift(entry);
  }
  if (!skipBond && target.id !== me.id) {
    const bondDelta = kind === 'aura'
      ? (Number(auraAmount) > 0 ? Number(auraAmount) : 20)
      : Math.max(10, Math.round((Number(cost) || 0) * (Number(qty) || 1)));
    window.addDmAuraBond(target.id, bondDelta);
    if (window.FAMILY && typeof window.FAMILY.recordMutualAura === 'function') {
      window.FAMILY.recordMutualAura(me.id, target.id, bondDelta);
    }
  }
  if (!skipDm) {
    window.sendDmGiftNotification(target.id, { icon, name, qty, cost: cost * qty, text: dmText, kind });
  }
  if (typeof window.saveVexonaState === 'function') window.saveVexonaState();
};

window.handleGiftCardClick = function(giftId, targetId, roomId = '', fromDm = false) {
  const ctxKey = fromDm ? `dm:${targetId}` : `room:${roomId || 'modal'}`;
  const prev = window.ui.giftPickerState || {};
  if (prev.ctxKey === ctxKey && prev.giftId === giftId && prev.stage === 'confirm') {
    window.ui.giftPickerState = null;
    window.sendGift(giftId, targetId, roomId, fromDm);
    return;
  }
  if (prev.ctxKey === ctxKey && prev.giftId === giftId && prev.stage === 'selected') {
    window.ui.giftPickerState = { ctxKey, giftId, stage: 'confirm' };
  } else {
    window.ui.giftPickerState = { ctxKey, giftId, stage: 'selected' };
  }
  if (!fromDm && targetId) window.ui._giftTargetId = targetId;
  window.vibrateTap?.(8);
  window.renderOverlays();
};

window.sendGift = function(giftId, targetId, roomId = '', fromDm = false) {
  window.ui.giftPickerState = null;
  window.ui._giftTargetId = null;
  const gift = window.VEXONA_GIFTS.find(g => g.id === giftId);
  const me = window.getMe();
  const target = window.getUser(targetId);
  if (!gift) return;
  if (me.orbs < gift.cost) {
    window.showToast('Yetersiz Loby Gold! Mağazadan yükleyebilirsin.');
    return;
  }
  const auraMult = typeof window.getVipAuraMultiplier === 'function' ? window.getVipAuraMultiplier(me, target) : 1;
  const baseAura = Math.max(0, (Number(gift.cost) || 0) * 2);
  const popGain = baseAura * auraMult;
  const protGain = (Number(gift.protection) || 0) * auraMult;
  const totalAuraGain = baseAura * auraMult;
  me.orbs -= gift.cost;
  target.popularity = (target.popularity || 0) + popGain;
  target.protection = (target.protection || 0) + protGain;
  target.giftsReceived = (target.giftsReceived || 0) + 1;
  target.giftCollection = target.giftCollection || {};
  target.giftCollection[gift.id] = (target.giftCollection[gift.id] || 0) + 1;
  const effectiveRoomId = roomId || (!fromDm ? (window.ui.activeRoomId || '') : '');
  const pkTxId = 'gf_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
  if (effectiveRoomId && window.PK_BATTLE && typeof window.PK_BATTLE.recordGift === 'function') {
    window.PK_BATTLE.recordGift({
      roomId: effectiveRoomId,
      senderId: me.id,
      targetId: target.id,
      gift,
      baseAuraValue: totalAuraGain,
      txId: pkTxId,
    });
  }
  window.recordSocialGiftEvent({
    targetId: target.id,
    kind: 'gift',
    icon: gift.icon,
    img: gift.img || '',
    name: gift.name,
    qty: 1,
    cost: gift.cost,
    auraAmount: totalAuraGain,
    skipDm: Boolean(effectiveRoomId),
    dmText: `${gift.icon} ${gift.name} gönderildi (${gift.cost} Loby Gold${auraMult > 1 ? ' • VIP 2x Aura' : ''})`
  });
  window.addTx(`${target.name} ← ${gift.name}`, -gift.cost, 'spend');
  window.progressQuest('q3');
  window.vibrateTap(22);

  if (fromDm) {
    window.ui.dmGiftOpen = false;
  } else if (effectiveRoomId) {
    window.closeAllModals();
  } else {
    window.closeModal();
  }
  window.renderApp();
  window.renderOverlays();

  if (effectiveRoomId) {
    if (typeof window.showToast === 'function') {
      window.showToast(`🎁 ${gift.name} gönderildi! 3 saniye içinde odada görünecek...`);
    }
    const senderName = me.name;
    const targetName = target.name;
    setTimeout(() => {
      const r = (window.state.rooms || []).find(x => x.id === effectiveRoomId);
      if (r) {
        r.messages.push({ id: 'gf_' + Date.now(), type: 'gift', author: senderName, text: `${targetName} kişisine ${gift.icon} ${gift.name} gönderdi!` });
        if (typeof window.saveVexonaState === 'function') window.saveVexonaState();
      }
      window.renderOverlays();
      if (typeof window.triggerGiftAnim === 'function') {
        window.triggerGiftAnim(gift, senderName, targetName);
      }
    }, 3000);
  } else {
    window.triggerGiftAnim(gift, me.name, target.name);
  }
};

window.toggleRoomSpeaker = function() {};

window.rollRoomDice = function(roomId) {
  const room = (window.state.rooms || []).find(r => r.id === roomId);
  if (!room) return;
  const me = window.getMe();
  const diceFaces = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
  const secureRand = () => {
    const buf = new Uint32Array(1);
    (window.crypto || globalThis.crypto).getRandomValues(buf);
    return (buf[0] % 6) + 1;
  };
  const finalVal = secureRand();
  const finalFace = diceFaces[finalVal - 1];
  const mySeatIdx = (room.seats || []).findIndex(s => s && s.userId === me.id);
  window.ui.emojiPickerOpen = false;
  window.vibrateTap?.(16);

  window.renderOverlays();

  const animateBadge = (badgeEl, onDone) => {
    let ticks = 0;
    const iv = setInterval(() => {
      ticks++;
      if (ticks < 10) {
        const tmp = secureRand();
        badgeEl.textContent = diceFaces[tmp - 1];
      } else {
        clearInterval(iv);
        badgeEl.classList.remove('spinning');
        badgeEl.classList.add('landed');
        badgeEl.textContent = `${finalFace} ${finalVal}`;
        setTimeout(() => {
          badgeEl.remove();
          if (onDone) onDone();
        }, 2400);
      }
    }, 85);
  };

  if (mySeatIdx >= 0) {
    const slot = document.querySelector(`.seat-slot[data-seat-idx="${mySeatIdx}"] .seat-circle`);
    if (slot) {
      const old = slot.querySelector('.seat-dice-badge');
      if (old) old.remove();
      const badge = document.createElement('span');
      badge.className = 'seat-dice-badge spinning';
      badge.textContent = '🎲';
      slot.appendChild(badge);
      animateBadge(badge);
      return;
    }
  }

  // Fallback floating dice card over center stage if user is not seated
  const oldStage = document.getElementById('dice-float-stage');
  if (oldStage) oldStage.remove();
  const stage = document.createElement('div');
  stage.id = 'dice-float-stage';
  stage.className = 'dice-float-stage';
  const badge = document.createElement('div');
  badge.className = 'dice-float-badge spinning';
  badge.textContent = '🎲';
  const lbl = document.createElement('div');
  lbl.className = 'dice-float-lbl';
  lbl.textContent = me.name;
  stage.appendChild(badge);
  stage.appendChild(lbl);
  document.body.appendChild(stage);
  animateBadge(badge, () => stage.remove());
};

window.toggleDmEmoji = function() {
  window.ui.dmEmojiOpen = !window.ui.dmEmojiOpen;
  if (window.ui.dmEmojiOpen) window.ui.dmGiftOpen = false;
  window.vibrateTap(8);
  window.renderOverlays();
};
window.toggleDmGift = function() {
  window.ui.dmGiftOpen = !window.ui.dmGiftOpen;
  if (window.ui.dmGiftOpen) window.ui.dmEmojiOpen = false;
  window.vibrateTap(8);
  window.renderOverlays();
};
window.sendDirectEmoji = function(targetId, emoji) {
  if (typeof window.isDmBlockedBetween === 'function' && window.isDmBlockedBetween(targetId)) {
    window.showToast('⛔ Bu kullanıcıyla mesajlaşma engellendi.');
    return;
  }
  let conv = window.state.conversations.find(c => c.userId === targetId);
  if (!conv) { conv = { id: 'c_' + targetId, userId: targetId, unread: 0, request: false, messages: [] }; window.state.conversations.unshift(conv); }
  conv.request = false;
  conv.messages.push({ id: 'dme_' + Date.now(), from: 'me', text: emoji, time: window.nowTime() });
  window.ui.dmEmojiOpen = false;
  window.vibrateTap(10);
  window.renderOverlays();
  window.saveVexonaState();
};

window.supportUserProtection = function(targetId) {
  const me = window.getMe();
  const target = window.getUser(targetId);
  if (!target) return;
  if (me.orbs < 50) { window.showToast('Yetersiz Loby Gold!'); return; }
  const auraMult = typeof window.getVipAuraMultiplier === 'function' ? window.getVipAuraMultiplier(me, target) : 1;
  const auraGain = 250 * auraMult;
  me.orbs -= 50;
  target.protection = (target.protection || 0) + auraGain;
  window.recordSocialGiftEvent({
    targetId: target.id,
    kind: 'aura',
    icon: '✨',
    name: `+${auraGain} Aura Puanı`,
    auraAmount: auraGain,
    qty: 1,
    cost: 50,
    dmText: `✨ ${target.name} kişisine +${auraGain} Aura Puanı gönderildi (50 Loby Gold${auraMult > 1 ? ' • VIP 2x' : ''})`
  });
  window.addTx(`${target.name} Aura Desteği`, -50, 'spend');
  window.renderApp();
  window.showToast(`✨ ${target.name} kişisine +${auraGain} Aura Puanı${auraMult > 1 ? ' (VIP 2x)' : ''} eklendi!`);
};

window.applyFollowListSearch = function() {
  const inp = document.getElementById('follow-list-search');
  window.ui.followListQuery = String(inp?.value || '');
  window.renderOverlays();
};

window.giftVipMembership = function(targetId) {
  const me = window.getMe();
  const target = window.getUser(targetId);
  if (!me || !target || target.id === me.id) return;
  const p = typeof window.flappyGetPricing === 'function' ? window.flappyGetPricing() : { vipMonthlyMinor: 99900 };
  if (!window.FLAPPY_PAYMENT_PROVIDER_CONFIGURED) {
    if (typeof window.flappyOpenPaymentRequiredModal === 'function') {
      window.flappyOpenPaymentRequiredModal({
        type: 'vip_gift',
        title: `${target.name} için VIP Üyelik (1 Ay)`,
        amountMinor: p.vipMonthlyMinor,
        autoRenewRequested: false,
        description: `${target.name} kişisine 1 aylık VIP üyelik hediye edilecek. Ödeme onaylandığında DM bildirimi ve Keşfet son hediyeler kaydı oluşturulur.`,
      });
    } else {
      window.showToast('⛔ Gerçek ödeme sağlayıcısı henüz yapılandırılmadı.');
    }
    return;
  }
  const now = Date.now();
  const base = Math.max(now, Number(target.vipUntilMs) || 0);
  target.vip = true;
  target.vipUntilMs = base + 30 * 24 * 60 * 60 * 1000;
  window.recordSocialGiftEvent({
    targetId: target.id,
    kind: 'vip',
    icon: '👑',
    name: 'VIP Üyelik (1 Ay)',
    qty: 1,
    cost: 0,
    dmText: `👑 ${me.name}, ${target.name} kişisine 1 aylık VIP Üyelik hediye etti!`
  });
  window.renderApp();
  window.showToast(`👑 ${target.name} kişisine 1 aylık VIP üyelik gönderildi!`);
};

window.buyStoreItem = function(itemId) {
  const it = window.VEXONA_STORE_ITEMS.find(x => x.id === itemId);
  const me = window.getMe();
  if (!it) return;
  if (me.orbs < it.cost) { window.showToast('Yetersiz Loby Gold bakiyesi!'); return; }
  me.orbs -= it.cost;
  me.inventory = me.inventory || [];
  if (!me.inventory.includes(it.id)) me.inventory.push(it.id);
  window.addTx('Mağaza: ' + it.name, -it.cost, 'spend');
  window.equipStoreItem(it.id);
};

window.equipStoreItem = function(itemId) {
  const it = window.VEXONA_STORE_ITEMS.find(x => x.id === itemId);
  const me = window.getMe();
  if (!it) return;
  if (it.slot === 'frame') me.frame = it.value;
  else me.avatarConfig[it.slot] = it.value;
  window.progressQuest('q4');
  window.renderApp();
  window.showToast(`${it.name} kuşanıldı ✨`);
};

window.activateVIP = function() {
  const me = window.getMe();
  if (me.vip) { window.showToast('VIP üyeliğin zaten aktif!'); return; }
  const vq = typeof window.quoteVipPlan === 'function' ? window.quoteVipPlan() : { currency: 'TRY', subtotalMinor: 20000, displayPrice: '200,00 ₺' };
  const ok = typeof window.confirm === 'function'
    ? window.confirm(`LOBIYOGO VIP PASS (Aylık) — ${vq.displayPrice}\n\nGerçek para ile ödeme (Google Play Billing / Kart) onaylansın mı?\n(Loby Gold bakiyenizden kesinti yapılmaz.)`)
    : true;
  if (!ok) return;
  me.vip = true;
  me.frame = 'gold';
  if (!Array.isArray(window.state.paymentHistory)) window.state.paymentHistory = [];
  window.state.paymentHistory.unshift({
    id: 'vip_' + Date.now(),
    packId: 'vip_monthly',
    coins: 0,
    totalDisplay: vq.displayPrice,
    currency: vq.currency,
    method: 'Google Play Billing / Kart',
    status: 'paid',
    ts: new Date().toLocaleString('tr-TR'),
  });
  if (typeof window.saveVexonaState === 'function') window.saveVexonaState();
  window.renderApp();
  window.showToast(`👑 Tebrikler! VIP üye oldun (${vq.displayPrice}).`);
};

/* Social Actions & Follow Requests */
window.ensureFollowRequestState = function() {
  if (!window.state) return;
  if (!Array.isArray(window.state.followRequests)) window.state.followRequests = [];
  if (!Array.isArray(window.state.sentFollowRequests)) window.state.sentFollowRequests = [];
  if (!Array.isArray(window.state.notifications)) window.state.notifications = [];
  if (typeof window.ensureSocialPrivacyState === 'function') window.ensureSocialPrivacyState();
  if (window.state.privacySettings && typeof window.state.privacySettings.requireFollowApproval !== 'boolean') {
    window.state.privacySettings.requireFollowApproval = true;
  }
};

window.doesUserRequireFollowApproval = function(target) {
  window.ensureFollowRequestState();
  const me = window.getMe();
  if (!target) return true;
  if (me && target.id === me.id) {
    return window.state.privacySettings.requireFollowApproval !== false;
  }
  if (typeof target.requireFollowApproval === 'boolean') return target.requireFollowApproval;
  if (target.profileMode === 'public') return false;
  return true;
};

window.getFollowButtonLabel = function(uid) {
  window.ensureFollowRequestState();
  const me = window.getMe();
  if ((me?.followingIds || []).includes(uid)) return 'Takipte';
  if ((window.state.sentFollowRequests || []).includes(uid)) return 'İstek Gönderildi';
  return 'Takip Et';
};

window.toggleFollowApprovalSetting = function() {
  window.ensureFollowRequestState();
  const next = !(window.state.privacySettings.requireFollowApproval !== false);
  window.state.privacySettings.requireFollowApproval = next;
  window.state.privacySettings.profileMode = next ? 'private' : 'public';
  if (typeof window.saveVexonaState === 'function') window.saveVexonaState();
  window.renderApp();
  window.renderOverlays();
  window.showToast(next
    ? '🔐 Takip isteği onayı açıldı (takip etmek isteyenler istek gönderir).'
    : '🌍 Doğrudan takip açıldı (herkes istek göndermeden takip edebilir).');
};

window.pushSocialNotification = function({ type = 'follow', senderId = '', recipientId = '', text = '' } = {}) {
  window.ensureFollowRequestState();
  const now = new Date();
  const timeStr = now.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  window.state.notifications.unshift({
    id: 'sn_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
    type,
    senderId,
    recipientId,
    text,
    ts: timeStr,
    time: timeStr,
    createdAtMs: now.getTime(),
    read: false
  });
  if (window.state.notifications.length > 80) {
    window.state.notifications = window.state.notifications.slice(0, 80);
  }
};

window.NOTIFICATION_TTL_MS = 24 * 60 * 60 * 1000;

window.pruneExpiredNotifications = function() {
  if (!window.state) return false;
  const now = Date.now();
  const ttl = window.NOTIFICATION_TTL_MS;
  let changed = false;

  const keepRecent = (item) => {
    if (!item || typeof item !== 'object') { changed = true; return false; }
    let ts = Number(item.createdAtMs);
    if (!Number.isFinite(ts) || ts <= 0) {
      const parsed = item.createdAt ? Date.parse(item.createdAt) : NaN;
      ts = Number.isFinite(parsed) && parsed > 0 ? parsed : now;
      item.createdAtMs = ts;
      changed = true;
    }
    if ((now - ts) >= ttl) {
      changed = true;
      return false;
    }
    return true;
  };

  if (Array.isArray(window.state.notifications)) {
    const next = window.state.notifications.filter(keepRecent);
    if (next.length !== window.state.notifications.length) window.state.notifications = next;
  }
  if (Array.isArray(window.state.familyNotifications)) {
    const next = window.state.familyNotifications.filter(keepRecent);
    if (next.length !== window.state.familyNotifications.length) window.state.familyNotifications = next;
  }
  if (Array.isArray(window.state.chatInvites)) {
    const next = window.state.chatInvites.filter(keepRecent);
    if (next.length !== window.state.chatInvites.length) window.state.chatInvites = next;
  }

  if (changed && typeof window.saveVexonaState === 'function') {
    window.saveVexonaState();
  }
  return changed;
};

if (!window._vexonaNotifPruneTimer) {
  window._vexonaNotifPruneTimer = setInterval(() => {
    if (typeof window.pruneExpiredNotifications === 'function' && window.pruneExpiredNotifications()) {
      if (typeof window.renderTopbar === 'function') window.renderTopbar();
      if (window.ui && window.ui.modal && window.ui.modal.type === 'notifications' && typeof window.renderOverlays === 'function') {
        window.renderOverlays();
      }
    }
  }, 5 * 60 * 1000);
}

window.acceptFollowRequest = function(reqId) {
  window.ensureFollowRequestState();
  const me = window.getMe();
  const idx = window.state.followRequests.findIndex(r => r.id === reqId);
  if (idx < 0) return;
  const req = window.state.followRequests.splice(idx, 1)[0];
  const sender = window.getUser(req.fromUserId) || { id: req.fromUserId, name: req.fromName || 'Kullanıcı' };
  me.followerIds = Array.isArray(me.followerIds) ? me.followerIds : [];
  if (!me.followerIds.includes(sender.id)) {
    me.followerIds.push(sender.id);
    me.followers = (Number(me.followers) || 0) + 1;
  }
  window.pushSocialNotification({
    type: 'follow',
    senderId: sender.id,
    recipientId: me.id,
    text: `${sender.name} seni takip etmeye başladı.`
  });
  window.state.notifications = window.state.notifications.filter(n => !(n.type === 'follow_request' && n.senderId === sender.id && n.recipientId === me.id));
  if (typeof window.saveVexonaState === 'function') window.saveVexonaState();
  window.renderApp();
  window.renderOverlays();
  window.showToast(`✅ ${sender.name} takip isteği kabul edildi.`);
};

window.rejectFollowRequest = function(reqId) {
  window.ensureFollowRequestState();
  const me = window.getMe();
  const idx = window.state.followRequests.findIndex(r => r.id === reqId);
  if (idx < 0) return;
  const req = window.state.followRequests.splice(idx, 1)[0];
  const sender = window.getUser(req.fromUserId) || { id: req.fromUserId, name: req.fromName || 'Kullanıcı' };
  window.state.notifications = window.state.notifications.filter(n => !(n.type === 'follow_request' && n.senderId === sender.id && n.recipientId === me.id));
  if (typeof window.saveVexonaState === 'function') window.saveVexonaState();
  window.renderApp();
  window.renderOverlays();
  window.showToast(`❌ ${sender.name} takip isteği reddedildi.`);
};

window.deleteNotificationItem = function(kind, id) {
  if (!id) return;
  if (kind === 'notif') {
    window.state.notifications = (window.state.notifications || []).filter(n => n && n.id !== id);
  } else if (kind === 'tx') {
    window.state.hiddenNotifTxIds = Array.isArray(window.state.hiddenNotifTxIds) ? window.state.hiddenNotifTxIds : [];
    if (!window.state.hiddenNotifTxIds.includes(id)) window.state.hiddenNotifTxIds.push(id);
    if (window.state.hiddenNotifTxIds.length > 200) window.state.hiddenNotifTxIds = window.state.hiddenNotifTxIds.slice(-200);
  } else if (kind === 'audit') {
    window.state.hiddenNotifAuditIds = Array.isArray(window.state.hiddenNotifAuditIds) ? window.state.hiddenNotifAuditIds : [];
    if (!window.state.hiddenNotifAuditIds.includes(id)) window.state.hiddenNotifAuditIds.push(id);
    if (window.state.hiddenNotifAuditIds.length > 200) window.state.hiddenNotifAuditIds = window.state.hiddenNotifAuditIds.slice(-200);
  } else if (kind === 'invite') {
    window.state.chatInvites = (window.state.chatInvites || []).filter(inv => inv && inv.id !== id);
    window.state.notifications = (window.state.notifications || []).filter(n => !(n && n.inviteId === id));
  }
  if (typeof window.saveVexonaState === 'function') window.saveVexonaState();
  window.renderApp();
  window.renderOverlays();
};

window.toggleFollow = function(uid) {
  const bh = window.SENTINEL.recordBehavior('follow', 6, 15000);
  if (bh.suspicious) { window.showToast('🛡️ ' + bh.message); return; }
  window.ensureFollowRequestState();
  const me = window.getMe();
  if (!me || !uid || uid === me.id) return;
  const target = window.getUser(uid);
  const targetName = target?.name || 'Kullanıcı';
  me.followingIds = me.followingIds || [];
  const idx = me.followingIds.indexOf(uid);
  const reqIdx = window.state.sentFollowRequests.indexOf(uid);

  if (idx >= 0) {
    me.followingIds.splice(idx, 1);
    window.showToast(`${targetName} takipten çıkarıldı`);
  } else if (reqIdx >= 0) {
    window.state.sentFollowRequests.splice(reqIdx, 1);
    window.showToast(`${targetName} için takip isteği geri çekildi`);
  } else if (window.doesUserRequireFollowApproval(target)) {
    window.state.sentFollowRequests.push(uid);
    window.pushSocialNotification({
      type: 'follow_request_sent',
      senderId: me.id,
      recipientId: uid,
      text: `${targetName} kullanıcısına takip isteği gönderildi.`
    });
    window.showToast(`📨 ${targetName} kullanıcısına takip isteği gönderildi!`);
  } else {
    me.followingIds.push(uid);
    window.pushSocialNotification({
      type: 'following',
      senderId: me.id,
      recipientId: uid,
      text: `${targetName} kullanıcısını takip etmeye başladın.`
    });
    window.showToast(`✅ ${targetName} takip ediliyor!`);
  }
  if (typeof window.saveVexonaState === 'function') window.saveVexonaState();
  window.renderApp();
  window.renderOverlays();
};

window.togglePostLike = pid => {
  const bh = window.SENTINEL.recordBehavior('like', 10, 15000);
  if (bh.suspicious) { window.showToast('🛡️ ' + bh.message); return; }
  const p = window.state.posts.find(x => x.id === pid);
  if (p) { p.liked = !p.liked; p.likes += p.liked ? 1 : -1; window.renderApp(); }
};
window.togglePostSave = pid => { const p = window.state.posts.find(x => x.id === pid); if (p) { p.saved = !p.saved; window.renderApp(); window.showToast(p.saved ? 'Gönderi kaydedildi' : 'Kayıttan çıkarıldı'); } };
window.submitNewPost = function() {
  if (typeof window.openEcoNewPost === 'function') {
    window.openEcoNewPost();
    window.showToast('Yazı paylaşımı ücretsiz; fotoğraf için 50,00 ₺ (5 hak) paketi kullanabilirsin.');
  }
};
window.submitComment = function(pid) {
  const inp = document.getElementById('cm-input');
  const text = (inp?.value || '').trim();
  if (!text) return;
  const check = window.SENTINEL.analyzeContentRisk(text);
  if (!check.allowed) { window.showToast('⛔ ' + (check.reasons[0] || 'Yorum engellendi')); return; }
  const p = window.state.posts.find(x => x.id === pid);
  if (p) { p.comments.push({ author: window.getMe().name, text }); window.renderOverlays(); window.saveVexonaState(); }
};

/* Direct Messages */
window.isDmBlockedBetween = function(targetId) {
  if (!targetId || !window.state) return false;
  const me = typeof window.getMe === 'function' ? window.getMe() : null;
  if (!me) return false;
  const blocked = Array.isArray(window.state.blockedUsers) ? window.state.blockedUsers : [];
  if (blocked.includes(targetId)) return true;
  if (typeof window.isUserBlockedEitherWay === 'function' && window.isUserBlockedEitherWay(me.id, targetId)) return true;
  const target = typeof window.getUser === 'function' ? window.getUser(targetId) : null;
  if (target && Array.isArray(target.blockedIds) && target.blockedIds.includes(me.id)) return true;
  return false;
};

window.sendDirectMessage = function(targetId) {
  if (window.isDmBlockedBetween(targetId)) {
    window.showToast('⛔ Bu kullanıcıyla mesajlaşma engellendi.');
    return;
  }
  const inp = document.getElementById('dm-input');
  const text = (inp?.value || '').trim();
  if (!text) return;
  const rl = window.SENTINEL.checkRateLimit('dm_msg', 6, 8000);
  if (!rl.allowed) { window.showToast('🛡️ Çok hızlı mesaj gönderiyorsun.'); return; }
  const check = window.SENTINEL.analyzeContentRisk(text);
  if (!check.allowed) { window.showToast('⛔ ' + (check.reasons[0] || 'Mesaj engellendi')); return; }
  let conv = window.state.conversations.find(c => c.userId === targetId);
  if (!conv) { conv = { id: 'c_' + targetId, userId: targetId, unread: 0, request: false, messages: [] }; window.state.conversations.unshift(conv); }
  conv.request = false;
  const dmObj = { id: 'dm_' + Date.now(), from: 'me', text, time: window.nowTime() };
  conv.messages.push(dmObj);
  if (window.LOBI_FIREBASE && typeof window.LOBI_FIREBASE.sendDmMessageToFirestore === 'function') {
    window.LOBI_FIREBASE.sendDmMessageToFirestore(targetId, dmObj);
  }
  if (inp) inp.value = '';
  window.renderOverlays();
  window.saveVexonaState();
};

/* Global Media Block: LobyGo is strictly text-only — block clipboard paste & drag/drop of any file/image/video */
if (typeof document !== 'undefined' && !window._lobygoMediaGuardBound) {
  window._lobygoMediaGuardBound = true;
  document.addEventListener('paste', (ev) => {
    const dt = ev.clipboardData;
    if (!dt) return;
    if (dt.files && dt.files.length > 0) {
      ev.preventDefault();
      if (typeof window.showToast === 'function') window.showToast('⛔ LobyGo metin tabanlıdır; fotoğraf, video veya dosya yapıştırılamaz.');
      return;
    }
    const items = [...(dt.items || [])];
    if (items.some(it => it.kind === 'file' || /^image\/|^video\//i.test(it.type || ''))) {
      ev.preventDefault();
      if (typeof window.showToast === 'function') window.showToast('⛔ LobyGo metin tabanlıdır; görsel veya video yapıştırılamaz.');
    }
  }, true);
  document.addEventListener('dragover', (ev) => {
    if (ev.dataTransfer && [...(ev.dataTransfer.types || [])].includes('Files')) {
      ev.preventDefault();
    }
  }, true);
  document.addEventListener('drop', (ev) => {
    if (ev.dataTransfer && ((ev.dataTransfer.files && ev.dataTransfer.files.length > 0) || [...(ev.dataTransfer.types || [])].includes('Files'))) {
      ev.preventDefault();
      if (typeof window.showToast === 'function') window.showToast('⛔ LobyGo metin tabanlıdır; dosya veya medya eklenemez.');
    }
  }, true);
}

window.requestBlockUser = uid => {
  if (!uid) return;
  window.openModal('block_user_confirm', uid);
};

window.blockUser = uid => {
  if (!uid) return;
  if (!Array.isArray(window.state.blockedUsers)) window.state.blockedUsers = [];
  if (!window.state.blockedUsers.includes(uid)) window.state.blockedUsers.push(uid);
  window.ui.dmEmojiOpen = false;
  window.ui.dmGiftOpen = false;
  if (window.ui.modal && window.ui.modal.type === 'block_user_confirm') {
    window.closeModal();
  }
  window.saveVexonaState();
  window.renderApp();
  window.renderOverlays();
  window.showToast('Kullanıcı engellendi');
};

/* Avatar Editor */
window.updateAvatarCfg = (key, val) => {
  window.getMe().avatarConfig[key] = val;
  window.renderApp();
};

/* Game Exchange Bulletin Board & Reports & Admin */
window.openExchangeBoard = function() {
  window.closeAllModals();
  window.state.activeTab = 'store';
  window.state.storeTab = 'exchange';
  window.renderApp();
  window.scrollActiveTabsIntoView();
};
window.handleExchangePhotoPick = async function() {
  if (typeof window.showToast === 'function') {
    window.showToast('⛔ LobyGo metin tabanlıdır; fotoğraf veya video eklenemez.');
  }
};
window.removeExchangeDraftPhoto = function(idx) {
  window.ui.exDraftTitle = document.getElementById('ex-title')?.value || window.ui.exDraftTitle || '';
  window.ui.exDraftPrice = document.getElementById('ex-price')?.value || window.ui.exDraftPrice || '';
  window.ui.exDraftDesc = document.getElementById('ex-desc')?.value || window.ui.exDraftDesc || '';
  if (Array.isArray(window.ui.exDraftPhotos)) {
    window.ui.exDraftPhotos.splice(idx, 1);
  }
  window.renderOverlays();
};
window.toggleFavListing = id => {
  const x = window.state.exchangeListings.find(l => l.id === id);
  if (x) {
    x.fav = !x.fav;
    window.vibrateTap(8);
    window.renderApp();
  }
};
window.submitExchangeListing = function() {
  const title = (document.getElementById('ex-title')?.value || '').trim().slice(0, 80);
  const category = document.getElementById('ex-cat')?.value || 'Battle Royale';
  const price = (document.getElementById('ex-price')?.value || '').trim().slice(0, 24) || '₺500';
  const desc = (document.getElementById('ex-desc')?.value || '').trim().slice(0, 260) || 'İlgilenenler DM üzerinden iletişime geçebilir.';
  if (!title) { window.showToast('Lütfen ilan başlığı gir'); return; }
  const images = Array.isArray(window.ui.exDraftPhotos) ? window.ui.exDraftPhotos.slice(0, 4) : [];
  const cat = window.VEXONA_CATEGORIES.find(c => c.name === category) || window.VEXONA_CATEGORIES[0];
  window.state.exchangeListings.unshift({
    id: 'ex_' + Date.now(),
    title,
    category,
    price,
    sellerId: window.state.currentUserId,
    img: images[0] || cat.img,
    images: images.length ? images : [cat.img],
    status: 'Aktif',
    fav: false,
    desc
  });
  window.ui.exDraftPhotos = [];
  window.ui.exDraftTitle = '';
  window.ui.exDraftPrice = '';
  window.ui.exDraftDesc = '';
  window.addLog('Yeni pano ilanı eklendi: ' + title);
  window.vibrateTap(18);
  window.openExchangeBoard();
  window.showToast('📋 İlanın panoya eklendi!');
};
window.setSearchQuery = function(q) {
  window.ui.searchQuery = q;
  window.renderApp();
  const inp = document.getElementById('discover-search');
  if (inp) { inp.focus(); inp.setSelectionRange(q.length, q.length); }
};
window.setFeedFilter = f => { window.ui.feedFilter = f; window.renderApp(); };
window.setExchangeFilter = f => { window.ui.exchangeFilter = f; window.renderApp(); window.scrollActiveTabsIntoView(); };
window.unblockUser = uid => {
  window.state.blockedUsers = (window.state.blockedUsers || []).filter(id => id !== uid);
  window.saveVexonaState();
  window.renderApp();
  window.renderOverlays();
  window.showToast('Kullanıcı engeli kaldırıldı');
};
window.adminAddGift = function() {
  const name = (document.getElementById('adm-g-name')?.value || '').trim().slice(0, 40);
  const icon = (document.getElementById('adm-g-icon')?.value || '💎').trim().slice(0, 8);
  const cost = Math.min(100000, Math.max(10, parseInt(document.getElementById('adm-g-cost')?.value || '300', 10) || 300));
  if (!name) { window.showToast('Hediye adı gerekli'); return; }
  const check = window.SENTINEL.analyzeContentRisk(name);
  if (!check.allowed) { window.showToast('⛔ ' + check.reasons[0]); return; }
  window.VEXONA_GIFTS.push({ id: 'g_' + Date.now(), name, icon, cost, popularity: cost * 2, protection: Math.round(cost * 0.5), desc: 'Yönetici tarafından eklendi' });
  window.addLog(`Mağazaya yeni hediye eklendi: ${name} (${cost} Loby Gold)`);
  window.SENTINEL.logSecurityEvent('ADMIN_GIFT_ADDED', 'DÜŞÜK', `Yeni hediye eklendi (${cost} Loby Gold)`);
  window.renderApp();
  window.showToast(`🎁 ${name} mağazaya eklendi!`);
};
window.adminAddQuest = function() {
  const title = (document.getElementById('adm-q-title')?.value || '').trim().slice(0, 60);
  const reward = Math.min(10000, Math.max(10, parseInt(document.getElementById('adm-q-reward')?.value || '400', 10) || 400));
  if (!title) { window.showToast('Etkinlik başlığı gerekli'); return; }
  const check = window.SENTINEL.analyzeContentRisk(title);
  if (!check.allowed) { window.showToast('⛔ ' + check.reasons[0]); return; }
  window.state.quests.unshift({ id: 'q_' + Date.now(), title, reward, progress: 0, target: 1, claimed: false, icon: '🌟' });
  window.addLog(`Yeni etkinlik/görev yayınlandı: ${title}`);
  window.SENTINEL.logSecurityEvent('ADMIN_EVENT_ADDED', 'DÜŞÜK', `Yeni etkinlik yayınlandı (${reward} Loby Gold)`);
  window.renderOverlays();
  window.saveVexonaState();
  window.showToast(`🌟 Etkinlik yayınlandı: ${title}`);
};

window.saveProfileEdit = function() {
  const me = window.getMe();
  const name = (document.getElementById('ep-name')?.value || '').trim().slice(0, 32);
  const user = (document.getElementById('ep-user')?.value || '').trim().slice(0, 24);
  const bio = (document.getElementById('ep-bio')?.value || '').trim().slice(0, 160);
  if (bio) {
    const check = window.SENTINEL.analyzeContentRisk(bio);
    if (!check.allowed) { window.showToast('⛔ ' + check.reasons[0]); return; }
  }
  if (name && name !== me.name) {
    const DAY_MS = 24 * 60 * 60 * 1000;
    const elapsed = Date.now() - (me.lastNameChangeMs || 0);
    const freeReady = !me.lastNameChangeMs || elapsed >= 7 * DAY_MS;
    if (!freeReady) {
      const daysLeft = Math.ceil((7 * DAY_MS - elapsed) / DAY_MS);
      if ((me.orbs || 0) < 1000) {
        window.showToast(`Görünen adı değiştirmek için 1.000 Loby Gold gerekli (veya ${daysLeft} gün bekle).`);
        return;
      }
      const ok = typeof window.confirm === 'function'
        ? window.confirm(`Haftalık ücretsiz isim değiştirme hakkın ${daysLeft} gün sonra yenilenecek.\n\n1.000 Loby Gold harcayarak hemen değiştirmek istiyor musun?`)
        : true;
      if (!ok) return;
      me.orbs -= 1000;
      if (typeof window.addTx === 'function') window.addTx('Görünen Ad Değişikliği', -1000, 'spend');
    }
    me.name = name;
    me.lastNameChangeMs = Date.now();
  }
  if (user) me.username = user.startsWith('@') ? user : '@' + user.replace(/[^a-zA-Z0-9_]/g, '');
  if (bio) me.bio = bio;
  delete me.statusQuote;
  if (typeof window.saveVexonaState === 'function') window.saveVexonaState();
  if (window.LOBI_FIREBASE && typeof window.LOBI_FIREBASE.saveUserProfile === 'function') {
    window.LOBI_FIREBASE.saveUserProfile(me);
  }
  window.addLog('Profil bilgileri güncellendi: ' + me.name);
  window.vibrateTap(14);
  window.closeModal();
  window.renderApp();
  window.showToast('Profilin güncellendi ✓');
};

window.randomizeAvatar = function() {
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const me = window.getMe();
  me.avatarConfig = {
    skin: pick(['#fae0cb', '#f1c29b', '#e5b288', '#d9a074', '#a8724e']),
    hairColor: pick(['#6d28d9', '#ec4899', '#0ea5e9', '#f59e0b', '#10b981', '#1e293b', '#f43f5e']),
    hairStyle: pick(['spiky', 'long', 'bob', 'curl', 'ponytail', 'mohawk', 'wave']),
    eyeColor: pick(['#22d3ee', '#a855f7', '#fbbf24', '#10b981', '#ec4899']),
    topColor: pick(['#4f46e5', '#be185d', '#0f766e', '#7c3aed', '#0f172a', '#d97706']),
    bottomColor: '#1e293b',
    shoeColor: pick(['#22d3ee', '#f472b6', '#fbbf24', '#a855f7']),
    accessory: pick(['none', 'visor', 'glasses', 'headset']),
    hat: pick(['none', 'cap', 'crown', 'beanie', 'halo']),
    wings: pick(['none', 'cyber', 'astral']),
    aura: pick(['none', 'neon', 'solar', 'void']),
    pose: pick(['idle', 'wave', 'hero']),
    outfitStyle: pick(['solid', 'cyber', 'sport', 'royal'])
  };
  window.vibrateTap(14);
  window.renderApp();
  window.showToast('🎲 Yeni rastgele karakter oluşturuldu!');
};

window.toggle2FA = function() {
  const sec = window.SENTINEL.ensureSecurityState();
  sec.twoFAEnabled = !sec.twoFAEnabled;
  window.SENTINEL.logSecurityEvent('2FA_CHANGED', sec.twoFAEnabled ? 'DÜŞÜK' : 'ORTA', `2FA ${sec.twoFAEnabled ? 'etkinleştirildi' : 'kapatıldı'}`);
  window.renderOverlays();
  window.saveVexonaState();
  window.showToast(`2FA ${sec.twoFAEnabled ? 'aktif edildi' : 'kapatıldı'}`);
};
window.toggleMinorProtection = function() {
  const sec = window.SENTINEL.ensureSecurityState();
  sec.minorProtection = !sec.minorProtection;
  window.SENTINEL.logSecurityEvent('PRIVACY_POLICY', 'DÜŞÜK', `Çocuk/gizlilik koruması ${sec.minorProtection ? 'açıldı' : 'kapatıldı'}`);
  window.renderOverlays();
  window.saveVexonaState();
};
window.revokeSession = function(sid) {
  if (window.SENTINEL.terminateSession(sid)) {
    window.renderOverlays();
    window.saveVexonaState();
    window.showToast('Oturum sonlandırıldı');
  }
};
window.revokeOtherSessions = function() {
  const n = window.SENTINEL.terminateOtherSessions();
  window.renderOverlays();
  window.saveVexonaState();
  window.showToast(`${n} diğer oturum sonlandırıldı`);
};
window.testMediaFile = async function(file) {
  if (!file) return;
  const res = await window.SENTINEL.validateMediaSignature(file);
  window.renderOverlays();
  window.showToast(res.ok ? `✅ Geçerli ${res.format} dosya imzası` : `⛔ ${res.reason}`);
};
window.verifySecurityChain = async function() {
  const res = await window.SENTINEL.verifyAuditChain();
  if (res.valid) {
    window.showToast(`✅ Güvenlik zinciri sağlam (${res.count} kayıt)`);
  } else {
    window.showToast(`⚠️ Zincir bozulması tespit edildi: ${res.brokenAt}`);
  }
};
window.checkExternalUrlSafety = function() {
  const raw = (document.getElementById('sec-url-check')?.value || '').trim();
  const safe = window.SENTINEL.sanitizeExternalUrl(raw);
  if (safe) {
    window.showToast('✅ Güvenli bağlantı (https / mailto)');
  } else {
    window.SENTINEL.logSecurityEvent('UNSAFE_URL_CHECK', 'ORTA', 'Güvensiz bağlantı engellendi');
    window.renderOverlays();
    window.showToast('⛔ Güvensiz bağlantı reddedildi!');
  }
};
window.deleteMyAccount = function() {
  if (!window.confirm('Hesabın ve tüm yerel verilerin kalıcı olarak silinecek. Emin misin?')) return;
  window.closeModal();
  window.SENTINEL.deleteAccountData();
  window.showToast('Hesap ve yerel veriler silindi');
};
window.generateRecoveryCodesUI = function() {
  window.ui.recoveryCodesPreview = window.SENTINEL.generateRecoveryCodes(6);
  window.renderOverlays();
  window.showToast('🔑 6 tek kullanımlık kurtarma kodu üretildi');
};
window.runE2EEDemoTest = async function() {
  try {
    const res = await window.VEXONA_E2EE.runSelfTest();
    window.SENTINEL.logSecurityEvent('E2EE_SELFTEST_PASS', 'DÜŞÜK', 'E2EE şifreleme ve bütünlük testi geçti');
    window.renderOverlays();
    window.showToast(`🔐 E2EE test geçti (kurcalama engellendi)`);
  } catch (e) {
    window.showToast('⚠️ E2EE test bu ortamda kullanılamadı (HTTPS gerekir)');
  }
};
const ADMIN_DEMO_SALT = 'vx_adm_s1';
const ADMIN_DEMO_HASH = 'ccd6989ffb6af0f569cc03db07238830f3e62a1cbd4d0e3afc7cd9e2035d152e';
window.unlockAdminPanel = async function() {
  const rl = window.SENTINEL.checkRateLimit('admin_pin', 5, 30000);
  if (!rl.allowed) { window.showToast('Çok fazla hatalı deneme! Lütfen bekle.'); return; }
  const pin = (document.getElementById('adm-pin')?.value || '').trim();
  const check = await window.SENTINEL.hashRoomSecret(pin, ADMIN_DEMO_SALT);
  if (window.SENTINEL.timingSafeEqual(check.hash, ADMIN_DEMO_HASH)) {
    const sec = window.SENTINEL.ensureSecurityState();
    sec.adminUnlocked = true;
    window.SENTINEL.logSecurityEvent('ADMIN_UNLOCKED', 'ORTA', 'Yönetici paneli yeniden doğrulama ile açıldı');
    window.renderOverlays();
    window.saveVexonaState();
  } else {
    window.SENTINEL.logSecurityEvent('ADMIN_AUTH_FAIL', 'YÜKSEK', 'Başarısız yönetici yeniden doğrulama denemesi');
    window.showToast('Hatalı güvenlik kodu!');
  }
};
window.lockAdminPanel = function() {
  window.SENTINEL.ensureSecurityState().adminUnlocked = false;
  window.SENTINEL.logSecurityEvent('ADMIN_LOCKED', 'DÜŞÜK', 'Yönetici paneli kilitlendi');
  window.renderOverlays();
  window.saveVexonaState();
};
window.checkAuthPassword = function(val) {
  const el = document.getElementById('auth-pw-hint');
  if (!el) return;
  const res = window.SENTINEL.validatePassword(val);
  el.style.color = res.ok ? '#6ee7b7' : '#fde68a';
  el.textContent = res.ok ? '✅ Güçlü parola (Skor: 5/5)' : `⚠️ Eksik: ${res.issues.join(', ')}`;
};

/* Voice Room Enhancements: Effects, Seat Lock, Music Bar */
window.setRoomEffect = function(roomId, fx) {
  const r = window.state.rooms.find(x => x.id === roomId);
  if (!r) return;
  r.effect = fx;
  window.vibrateTap(10);
  window.renderOverlays();
  window.saveVexonaState();
  window.showToast('Oda efekti güncellendi ✨');
};
window.toggleSeatLock = function(roomId, idx) {
  const r = window.state.rooms.find(x => x.id === roomId);
  if (!r) return;
  r.lockedSeats = r.lockedSeats || [];
  const pos = r.lockedSeats.indexOf(idx);
  if (pos >= 0) {
    r.lockedSeats.splice(pos, 1);
    window.showToast(`Koltuk ${idx + 1} kilidi açıldı`);
  } else {
    if (r.seats && r.seats[idx]) {
      window.showToast('Bu koltuk dolu.');
      return;
    }
    r.lockedSeats.push(idx);
    window.showToast(`🔒 Koltuk ${idx + 1} kilitlendi`);
  }
  window.vibrateTap(12);
  window.renderOverlays();
  window.saveVexonaState();
};
window.moveSeatToAudience = function(roomId, idx) {
  const r = (window.state.rooms || []).find(x => x.id === roomId);
  if (!r || !r.seats || !r.seats[idx]) return;
  const uid = r.seats[idx].userId;
  const u = window.getUser(uid);
  r.seats[idx] = null;
  r.audienceIds = Array.isArray(r.audienceIds) ? r.audienceIds : [];
  if (!r.audienceIds.includes(uid)) r.audienceIds.push(uid);
  r.messages = Array.isArray(r.messages) ? r.messages : [];
  r.messages.push({ id: 'aud_' + Date.now(), type: 'system', text: `${u.name} koltuktan kaldırılarak izleyici konumuna alındı.` });
  window.vibrateTap(10);
  window.renderOverlays();
  window.saveVexonaState();
  window.showToast(`👀 ${u.name} izleyici yerine alındı.`);
};
window.toggleRoomMusic = function(roomId) {
  const r = window.state.rooms.find(x => x.id === roomId);
  if (!r) return;
  r.musicPlaying = !r.musicPlaying;
  window.vibrateTap(8);
  window.renderOverlays();
  window.saveVexonaState();
};
window.cycleRoomTrack = function(roomId) {
  const r = window.state.rooms.find(x => x.id === roomId);
  const tracks = window.VEXONA_PROFILE_TRACKS || [];
  if (!r || !tracks.length) return;
  const idx = tracks.findIndex(t => t.id === r.musicTrack);
  const next = tracks[(idx + 1) % tracks.length];
  r.musicTrack = next.id;
  r.musicPlaying = true;
  window.vibrateTap(8);
  window.renderOverlays();
  window.saveVexonaState();
  window.showToast(`🎵 ${next.name}`);
};
window.setRoomVolume = function(roomId, val) {
  const r = window.state.rooms.find(x => x.id === roomId);
  if (!r) return;
  r.musicVolume = Math.max(0, Math.min(100, parseInt(val, 10) || 0));
  const pct = document.querySelector('.room-vol-pct');
  if (pct) pct.textContent = r.musicVolume + '%';
  window.saveVexonaState();
};

/* Profile Track & Avatar Frame */
window.toggleProfileTrack = function() {
  window.ui.playingProfileTrack = !window.ui.playingProfileTrack;
  window.vibrateTap(10);
  window.renderApp();
};
window.updateAvatarFrame = function(frame) {
  window.getMe().frame = frame;
  window.vibrateTap(8);
  window.renderApp();
};
window.saveAvatarLook = function() {
  window.progressQuest('q4');
  window.earnBadge('🎨 Stil İkonu');
  window.vibrateTap(16);
  window.saveVexonaState();
  window.showToast('Avatar görünümün kaydedildi ✨');
};

/* Polls, Reactions, Voice Notes */
window.votePoll = function(postId, optIdx) {
  const p = window.state.posts.find(x => x.id === postId);
  if (!p || !p.poll || !p.poll.options[optIdx]) return;
  if (p.poll.myVote === optIdx) return;
  if (typeof p.poll.myVote === 'number' && p.poll.options[p.poll.myVote]) {
    p.poll.options[p.poll.myVote].votes = Math.max(0, (p.poll.options[p.poll.myVote].votes || 0) - 1);
  }
  p.poll.options[optIdx].votes = (p.poll.options[optIdx].votes || 0) + 1;
  p.poll.myVote = optIdx;
  window.earnBadge('💬 Sosyal Kelebek');
  window.vibrateTap(12);
  window.renderApp();
};
window.togglePostReaction = function(postId, emoji) {
  const p = window.state.posts.find(x => x.id === postId);
  if (!p) return;
  p.reactions = p.reactions || {};
  p.myReactions = p.myReactions || [];
  const i = p.myReactions.indexOf(emoji);
  if (i >= 0) {
    p.myReactions.splice(i, 1);
    p.reactions[emoji] = Math.max(0, (p.reactions[emoji] || 1) - 1);
  } else {
    p.myReactions.push(emoji);
    p.reactions[emoji] = (p.reactions[emoji] || 0) + 1;
    window.earnBadge('💬 Sosyal Kelebek');
  }
  window.vibrateTap(8);
  window.renderApp();
};
window.sendVoiceNote = function() {};
window.reactDirectMessage = function(targetId, idx, emoji) {
  const conv = window.state.conversations.find(c => c.userId === targetId);
  if (!conv || !conv.messages[idx]) return;
  conv.messages[idx].reaction = conv.messages[idx].reaction === emoji ? '' : emoji;
  window.vibrateTap(8);
  window.renderOverlays();
  window.saveVexonaState();
};

/* Lucky Wheel */
window.spinLuckyWheel = function() {
  const today = new Date().toISOString().slice(0, 10);
  if (window.ui.wheelSpinning || window.state.luckyWheelLastDate === today) return;
  const prizes = window.VEXONA_WHEEL_PRIZES || [];
  if (!prizes.length) return;
  window.ui.wheelSpinning = true;
  const pickIdx = Math.floor(Math.random() * prizes.length);
  const sliceDeg = 360 / prizes.length;
  const targetOffset = 360 - (pickIdx * sliceDeg + sliceDeg / 2);
  const nextAngle = (window.ui.wheelAngle || 0) + 1800 + targetOffset;
  window.ui.wheelAngle = nextAngle;
  window.vibrateTap(20);
  const disc = document.getElementById('lucky-wheel-disc');
  if (disc) {
    disc.style.transition = 'transform 3.4s cubic-bezier(0.17, 0.67, 0.12, 0.99)';
    disc.style.transform = `rotate(${nextAngle}deg)`;
  }
  const prize = prizes[pickIdx];
  setTimeout(() => {
    window.ui.wheelSpinning = false;
    window.state.luckyWheelLastDate = today;
    window.getMe().orbs += prize.orbs;
    window.addTx(`Şans Çarkı: ${prize.label}`, +prize.orbs, 'reward');
    window.earnBadge('🎡 Şanslı Oyuncu');
    window.vibrateTap(35);
    window.renderApp();
    window.showToast(`🎉 Tebrikler! Şans çarkından ${prize.label} kazandın!`);
  }, 3450);
};

window.approveListing = id => { const x = window.state.exchangeListings.find(l => l.id === id); if (x) { x.status = 'Onaylı'; window.addLog('İlan onaylandı: ' + x.title); window.renderOverlays(); window.saveVexonaState(); } };
window.reportContent = (target, reason) => { window.state.reports.unshift({ id: 'rep_' + Date.now(), target, reason, status: 'İnceleniyor', date: 'Şimdi ' + window.nowTime() }); window.addLog(`Şikâyet alındı: ${target}`); window.SENTINEL.logSecurityEvent('USER_REPORT', 'ORTA', `Şikâyet kaydı oluşturuldu`); window.showToast('🚩 Şikâyetin moderasyon ekibine iletildi'); window.saveVexonaState(); };
window.resolveReport = id => { window.state.reports = window.state.reports.filter(r => r.id !== id); window.renderOverlays(); window.saveVexonaState(); window.showToast('Şikâyet çözüldü'); };

/* Profile ID, Gallery Photo Upload & Bloğum Handlers */
window.copyProfileId = function(pid) {
  window.vibrateTap(10);
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    navigator.clipboard.writeText(pid).then(
      () => window.showToast(`📋 ID kopyalandı: ${pid}`),
      () => window.showToast(`ID: ${pid}`)
    );
  } else {
    window.showToast(`ID: ${pid}`);
  }
};

window.readAndResizeImage = async function(file, maxDim = 480, quality = 0.82) {
  if (!file) throw new Error('Dosya seçilmedi.');
  if (window.SENTINEL && typeof window.SENTINEL.validateMediaSignature === 'function') {
    const check = await window.SENTINEL.validateMediaSignature(file);
    if (!check.ok) throw new Error(check.reason || 'Geçersiz görsel dosyası.');
  }
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Dosya okunamadı.'));
    reader.readAsDataURL(file);
  });
  return await new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      let w = img.width;
      let h = img.height;
      if (w > maxDim || h > maxDim) {
        if (w >= h) { h = Math.round(h * (maxDim / w)); w = maxDim; }
        else { w = Math.round(w * (maxDim / h)); h = maxDim; }
      }
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => reject(new Error('Görsel işlenemedi.'));
    img.src = dataUrl;
  });
};

window.uploadProfilePhoto = async function(file) {
  if (typeof window.flappyHandleProfilePhotoUpload === 'function') {
    return window.flappyHandleProfilePhotoUpload(file);
  }
  window.showToast('⛔ Fotoğraf modülü yüklenemedi.');
};

window.removeProfilePhoto = function() {
  if (typeof window.flappyRemoveProfilePhoto === 'function') {
    return window.flappyRemoveProfilePhoto();
  }
  window.getMe().photoThumbUrl = '';
  window.getMe().photoUrl = '';
  window.renderApp();
};

window.handleBlogPhotoPick = async function() {
  if (typeof window.showToast === 'function') {
    window.showToast('⛔ LobyGo metin tabanlıdır; fotoğraf veya video eklenemez.');
  }
};

window.clearBlogDraftPhoto = function() {
  const txtEl = document.getElementById('blog-draft-text');
  if (txtEl) window.ui.blogDraftText = txtEl.value;
  window.ui.blogDraftPhoto = '';
  window.renderApp();
};

function formatBlogDateTR(d = new Date()) {
  try {
    const dayMonth = d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
    const time = d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    return `${dayMonth} • ${time}`;
  } catch {
    return d.toISOString().slice(0, 16).replace('T', ' ');
  }
}

window.submitBlogPost = function() {
  if (typeof window.openEcoNewPost === 'function') {
    window.openEcoNewPost();
    window.showToast('Yazı paylaşımları tamamen ücretsizdir; fotoğraf ve video kapalıdır.');
  }
};

window.deleteBlogPost = function(id) {
  if (!id) return;
  window.openModal('delete_blog_confirm', id);
};

window.confirmDeleteBlogPost = function(id) {
  const me = window.getMe();
  if (!Array.isArray(me.blogPosts)) { window.closeModal(); return; }
  me.blogPosts = me.blogPosts.filter(bp => bp.id !== id);
  window.vibrateTap(10);
  if (typeof window.saveVexonaState === 'function') window.saveVexonaState();
  window.closeModal();
  window.renderApp();
  window.showToast('Blog kaydı silindi');
};

window.setLbPeriod = function(p) {
  window.vibrateTap(8);
  window.ui.lbPeriod = p;
  window.renderOverlays();
};

window.setLbScope = function(s) {
  window.vibrateTap(8);
  window.ui.lbScope = s;
  window.renderOverlays();
};

document.addEventListener('DOMContentLoaded', () => {
  window.renderApp();
  const splash = document.getElementById('vexona-splash');
  if (splash) {
    setTimeout(() => {
      splash.classList.add('hide');
      setTimeout(() => splash.remove(), 420);
    }, 650);
  }
});
