/* Persistent State & Core Utilities for VEXONA */
const STORAGE_KEY = 'vexona_state_v1';

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function safeJsonParse(raw) {
  return JSON.parse(raw, (key, value) => {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') return undefined;
    return value;
  });
}

window.loadVexonaState = function() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = safeJsonParse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const base = clone(window.VEXONA_INITIAL_STATE);
        const merged = { ...base, ...parsed };
        if (!Array.isArray(merged.users) || !merged.users.length) merged.users = base.users;
        else {
          const usedIds = new Set();
          merged.users = merged.users.map((u, i) => {
            if (!u || typeof u !== 'object') return u;
            let pid = (typeof u.profileId === 'string' && /^VX-\d{6}$/.test(u.profileId)) ? u.profileId : '';
            if (!pid || usedIds.has(pid)) {
              const seed = 100101 + i * 137;
              pid = `VX-${String(seed).slice(0, 6)}`;
              while (usedIds.has(pid)) {
                const buf = new Uint32Array(1);
                (window.crypto || globalThis.crypto).getRandomValues(buf);
                pid = `VX-${100000 + (buf[0] % 900000)}`;
              }
            }
            usedIds.add(pid);
            const blogPosts = Array.isArray(u.blogPosts) ? u.blogPosts : (u.id === merged.currentUserId && Array.isArray(base.users[0]?.blogPosts) ? base.users[0].blogPosts : []);
            const seedUser = base.users.find(bu => bu.id === u.id);
            const gender = u.gender || seedUser?.gender || '';
            return { ...u, profileId: pid, blogPosts, gender };
          });
        }
        if (!Array.isArray(merged.rooms)) merged.rooms = base.rooms;
        else {
          const EMPTY_TTL_MS = 24 * 60 * 60 * 1000;
          const now = Date.now();
          merged.rooms = merged.rooms.map(r => {
            if (!r || typeof r !== 'object') return r;
            const MAX_SEATS = 10;
            const rawSeats = Array.isArray(r.seats) ? r.seats.slice() : [];
            const targetMax = Math.min(MAX_SEATS, Math.max(4, Number(r.maxUsers) || MAX_SEATS));
            const seats = rawSeats.slice(0, targetMax);
            // Move any occupied seat from index >= targetMax into an earlier empty slot
            for (let i = targetMax; i < rawSeats.length; i++) {
              if (rawSeats[i]) {
                const emptyIdx = seats.findIndex(s => !s);
                if (emptyIdx !== -1) seats[emptyIdx] = rawSeats[i];
              }
            }
            while (seats.length < targetMax) seats.push(null);
            const lockedSeats = Array.isArray(r.lockedSeats) ? r.lockedSeats.filter(idx => idx >= 0 && idx < targetMax) : [];
            const occupied = seats.some(Boolean) || (Array.isArray(r.audienceIds) && r.audienceIds.length > 0);
            const emptySince = occupied ? null : (typeof r.emptySince === 'number' ? r.emptySince : now);
            const roomCode = (r.roomCode && typeof r.roomCode === 'string')
              ? r.roomCode.toUpperCase()
              : (typeof window.generateUniqueRoomCode === 'function' ? window.generateUniqueRoomCode(r.categoryId) : `RM-${String(r.id || '').slice(-6).toUpperCase()}`);
            return { ...r, roomCode, maxUsers: targetMax, seats, lockedSeats, emptySince };
          }).filter(r => {
            if (!r || typeof r !== 'object') return false;
            if (!r.emptySince) return true;
            return (now - r.emptySince) < EMPTY_TTL_MS;
          });
        }
        if (!Array.isArray(merged.posts)) merged.posts = base.posts;
        if (!Array.isArray(merged.conversations)) merged.conversations = base.conversations;
        if (!Array.isArray(merged.quests)) merged.quests = base.quests;
        if (!Array.isArray(merged.exchangeListings)) merged.exchangeListings = base.exchangeListings;
        if (!Array.isArray(merged.blockedUsers)) merged.blockedUsers = [];
        if (!Array.isArray(merged.stories)) merged.stories = base.stories || [];
        if (typeof merged.loginStreak !== 'number') merged.loginStreak = base.loginStreak || 1;
        if (!Array.isArray(merged.ownedRoomBgs)) merged.ownedRoomBgs = [];
        if (!Array.isArray(merged.goldLedger)) merged.goldLedger = [];
        if (!Array.isArray(merged.appliedGoldGrants)) merged.appliedGoldGrants = [];
        const curUser = (merged.users || []).find(u => u && u.id === merged.currentUserId);
        if (curUser) {
          if (typeof curUser.orbs !== 'number') curUser.orbs = 0;
          if (!merged.lobbyGoldUnified) {
            const legacyGold = (typeof merged.gold === 'number' && merged.gold > 0) ? merged.gold : 0;
            if (legacyGold > 0) {
              const prev = curUser.orbs;
              curUser.orbs = prev + legacyGold;
              merged.goldLedger.unshift({
                id: 'gtx_mig_' + Date.now(),
                userId: curUser.id,
                type: 'currency_migration_lobby_gold',
                amount: legacyGold,
                prevBalance: prev,
                newBalance: curUser.orbs,
                refId: '1:1_legacy_gold_to_lobby_gold',
                createdAt: new Date().toISOString(),
              });
            }
            merged.gold = 0;
            merged.lobbyGoldUnified = true;
          }
          const grantId = 'grant_vx100101_100k_gold_v1';
          if (curUser.profileId === 'VX-100101' && !merged.appliedGoldGrants.includes(grantId)) {
            const prev = curUser.orbs;
            curUser.orbs = prev + 100000;
            merged.appliedGoldGrants.push(grantId);
            merged.goldLedger.unshift({
              id: 'gtx_' + Date.now(),
              userId: curUser.id,
              type: 'admin_grant',
              amount: 100000,
              prevBalance: prev,
              newBalance: curUser.orbs,
              refId: 'VX-100101:' + grantId,
              createdAt: new Date().toISOString(),
            });
          }
        }
        return merged;
      }
    }
  } catch (e) {
    console.warn('State restore failed:', e);
  }
  return clone(window.VEXONA_INITIAL_STATE);
};

window.saveVexonaState = function() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(window.state));
  } catch (e) {
    console.warn('State save failed:', e);
  }
};

window.resetVexonaState = function() {
  localStorage.removeItem(STORAGE_KEY);
  window.state = clone(window.VEXONA_INITIAL_STATE);
  window.renderApp();
  window.showToast('Demo verileri sıfırlandı');
};

window.vibrateTap = function(ms = 12) {
  try {
    if (navigator && typeof navigator.vibrate === 'function') navigator.vibrate(ms);
  } catch {}
};

window.renderGenderBadge = function(user) {
  if (!user || !user.gender) return '';
  if (user.gender === 'male') return '<span class="gender-badge male" title="Erkek" aria-label="Erkek">♂</span>';
  if (user.gender === 'female') return '<span class="gender-badge female" title="Kadın" aria-label="Kadın">♀</span>';
  return '';
};

window.state = window.loadVexonaState();
window.ui = {
  activeRoomId: null,
  modal: null, // { type, payload }
  activeChatId: null,
  giftAnim: null,
  searchQuery: '',
  exchangeFilter: 'Tümü',
  messagesFilter: 'chats', // chats | requests | friends
  selectedCatId: null,
  realMicStream: null,
  wheelSpinning: false,
  wheelAngle: 0,
  playingVoiceId: null,
  playingProfileTrack: false
};

window.getMe = function() {
  return window.state.users.find(u => u.id === window.state.currentUserId) || window.state.users[0];
};

window.getUser = function(id) {
  return window.state.users.find(u => u.id === id) || { id, name: 'Misafir', username: '@misafir', level: 1, popularity: 0, protection: 0, avatarConfig: {} };
};
window.getUserAura = function(u) {
  if (!u) return 0;
  return (Number(u.popularity) || 0) + (Number(u.protection) || 0);
};

window.getCat = function(id) {
  return window.VEXONA_CATEGORIES.find(c => c.id === id) || window.VEXONA_CATEGORIES[0];
};

window.formatNum = function(n) {
  if (n >= 1000) return (n / 1000).toFixed(n % 1000 === 0 ? 0 : 1) + 'K';
  return String(n ?? 0);
};

window.nowTime = function() {
  const d = new Date();
  return d.getHours().toString().padStart(2, '0') + ':' + d.getMinutes().toString().padStart(2, '0');
};

window.addLog = function(text) {
  window.state.auditLogs.unshift({ id: 'al_' + Date.now(), time: window.nowTime(), text });
  if (window.state.auditLogs.length > 30) window.state.auditLogs.pop();
};

window.addTx = function(title, amount, type = 'spend') {
  window.state.transactions.unshift({ id: 'tx_' + Date.now(), title, amount, time: 'Şimdi ' + window.nowTime(), type });
};

window.progressQuest = function(id) {
  const q = window.state.quests.find(x => x.id === id);
  if (q && q.progress < q.target) {
    q.progress = Math.min(q.target, q.progress + 1);
  }
};

window.showToast = function(msg) {
  const box = document.getElementById('toast-container');
  if (!box) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(-6px)';
    setTimeout(() => el.remove(), 220);
  }, 2400);
};

window.triggerGiftAnim = function(gift, fromName, toName) {
  if (!gift) return;
  const old = document.getElementById('room-gift-rise-stage');
  if (old) old.remove();
  const el = document.createElement('div');
  el.id = 'room-gift-rise-stage';
  el.className = 'room-gift-rise-stage';
  el.innerHTML = `
    <div class="room-gift-rise-card">
      <div class="room-gift-rise-icon">${gift.icon || '🎁'}</div>
      <div class="room-gift-rise-name">${window.esc(gift.name || 'Hediye')}</div>
      <div class="room-gift-rise-meta"><b>${window.esc(fromName || '')}</b> → <b>${window.esc(toName || '')}</b></div>
    </div>`;
  document.body.appendChild(el);
  if (window._giftRiseTimer) clearTimeout(window._giftRiseTimer);
  window._giftRiseTimer = setTimeout(() => {
    el.remove();
  }, 1720);
};

window.esc = function(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
};

/* Speaking visualizer pulse simulation inside active voice room (in-place DOM update, no re-render/flicker) */
setInterval(() => {
  if (!window.ui.activeRoomId) return;
  const room = window.state.rooms.find(r => r.id === window.ui.activeRoomId);
  if (!room) return;
  room.seats.forEach((seat, idx) => {
    if (!seat || !seat.micOn || seat.muted) return;
    if (seat.userId === window.state.currentUserId) return;
    const next = Math.random() > 0.45;
    if (seat.speaking === next) return;
    seat.speaking = next;
    const slot = document.querySelector(`.seat-slot[data-seat-idx="${idx}"]`);
    if (!slot) return;
    const circle = slot.querySelector('.seat-circle');
    if (circle) {
      circle.classList.toggle('speaking', next);
      const waves = circle.querySelector('.seat-speaking-waves');
      const micTop = circle.querySelector('.seat-speaking-mic');
      if (next && !waves) {
        const w = document.createElement('span');
        w.className = 'seat-speaking-waves';
        w.setAttribute('aria-hidden', 'true');
        w.innerHTML = '<span></span><span></span>';
        circle.prepend(w);
      } else if (!next && waves) {
        waves.remove();
      }
      if (next && !micTop) {
        const m = document.createElement('span');
        m.className = 'seat-speaking-mic';
        m.setAttribute('aria-label', 'Konuşuyor');
        m.textContent = '🎤';
        circle.appendChild(m);
      } else if (!next && micTop) {
        micTop.remove();
      }
    }
  });
}, 2400);
