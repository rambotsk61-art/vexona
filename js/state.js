/* Persistent State & Core Utilities for VEXONA */
const STORAGE_KEY = 'vexona_state_v1';

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

window.loadVexonaState = function() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return { ...clone(window.VEXONA_INITIAL_STATE), ...parsed };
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
  realMicStream: null
};

window.getMe = function() {
  return window.state.users.find(u => u.id === window.state.currentUserId) || window.state.users[0];
};

window.getUser = function(id) {
  return window.state.users.find(u => u.id === id) || { id, name: 'Misafir', username: '@misafir', level: 1, popularity: 0, protection: 0, avatarConfig: {} };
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
  window.ui.giftAnim = { gift, fromName, toName };
  window.renderOverlays();
  setTimeout(() => {
    window.ui.giftAnim = null;
    window.renderOverlays();
  }, 2450);
};

window.esc = function(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
};

/* Speaking visualizer pulse simulation inside active voice room */
setInterval(() => {
  if (!window.ui.activeRoomId) return;
  const room = window.state.rooms.find(r => r.id === window.ui.activeRoomId);
  if (!room) return;
  let changed = false;
  room.seats.forEach(seat => {
    if (!seat || !seat.micOn || seat.muted) return;
    if (seat.userId === window.state.currentUserId) return;
    const next = Math.random() > 0.45;
    if (seat.speaking !== next) {
      seat.speaking = next;
      changed = true;
    }
  });
  if (changed && !document.activeElement?.classList?.contains('room-chat-input')) {
    window.renderOverlays();
  }
}, 2400);
