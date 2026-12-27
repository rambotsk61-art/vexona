/* LOBIYOGO — Gelişmiş Durum (Story) & Profil Halkası Stüdyosu (Fotoğraf & Yazı Tabanlı — Video Yok)
 * Kural: Bir kullanıcı = Bir profil fotoğrafı = Bir durum halkası = Birden fazla aktif durum (max 10).
 * Bağımsız sürüklenebilir/iki parmakla ölçeklenebilir emoji & yazı nesneleri + X kapatma + geri tuşu/klavye koruması.
 */

window.MAX_ACTIVE_STORIES_PER_USER = 10;
window.STATUS_OBJ_MIN_SCALE = 0.5;
window.STATUS_OBJ_MAX_SCALE = 2.6;

window.STATUS_BG_PRESETS = [
  { id: 'violet', label: 'Mor Neon', css: 'linear-gradient(155deg,#7c3aed 0%,#1e1b4b 70%,#090d1f 100%)', color: '#7c3aed' },
  { id: 'cyan', label: 'Siber Mavi', css: 'linear-gradient(155deg,#0284c7 0%,#0f172a 72%,#062c43 100%)', color: '#0284c7' },
  { id: 'pink', label: 'Plazma Pembe', css: 'linear-gradient(155deg,#db2777 0%,#4c1d95 70%,#090d1f 100%)', color: '#db2777' },
  { id: 'emerald', label: 'Zümrüt', css: 'linear-gradient(155deg,#059669 0%,#064e3b 65%,#090d1f 100%)', color: '#059669' },
  { id: 'sunset', label: 'Gün Batımı', css: 'linear-gradient(155deg,#f59e0b 0%,#e11d48 58%,#1e1b4b 100%)', color: '#e11d48' },
  { id: 'midnight', label: 'Gece Siyahı', css: 'linear-gradient(155deg,#1e293b 0%,#0f172a 65%,#020617 100%)', color: '#1e293b' },
];

window.STATUS_TEXT_COLORS = ['#ffffff', '#fde68a', '#38bdf8', '#f472b6', '#6ee7b7', '#fb7185', '#c4b5fd', '#0f172a'];
window.STATUS_FONT_STYLES = [
  { id: 'sans', label: 'Modern', family: 'Inter, sans-serif', weight: 700 },
  { id: 'display', label: 'Başlık', family: '"Space Grotesk", sans-serif', weight: 800 },
  { id: 'serif', label: 'Klasik', family: 'Georgia, serif', weight: 700 },
  { id: 'mono', label: 'Mono', family: 'monospace', weight: 700 },
];
window.STATUS_QUICK_EMOJIS = ['🔥', '💜', '😂', '👏', '❤️', '😮'];
window.STATUS_COMPOSER_EMOJIS = ['🔥', '❤️', '😂', '✨', '🎮', '⚽', '😍', '🙌', '🥳', '😎', '🌙', '💫', '🎧', '🤝', '💯', '🤩'];
window.STATUS_TTL_MS = 24 * 60 * 60 * 1000;

/* ─── Core Grouping: 1 User = 1 Avatar = 1 Ring = Many Active Stories (Max 10) ─── */
window.isStoryExpired = function(st) {
  return Boolean(st && st.expiresAtMs && Date.now() >= st.expiresAtMs);
};

window.getActiveStoriesForUser = function(userId) {
  const seenIds = new Set();
  const list = [];
  for (const st of (window.state?.stories || [])) {
    if (!st || st.userId !== userId) continue;
    if (window.isStoryExpired(st)) continue;
    if (seenIds.has(st.id)) continue;
    if (typeof window.canViewerSeeLocalItem === 'function') {
      if (!window.canViewerSeeLocalItem(st.userId, st.visibility || 'followers', 'story')) continue;
    } else if ((window.state?.blockedUsers || []).includes(st.userId)) {
      continue;
    }
    seenIds.add(st.id);
    list.push(st);
  }
  list.sort((a, b) => (a.createdAtMs || 0) - (b.createdAtMs || 0));
  return list;
};

window.getGroupedStoryUsers = function() {
  const me = window.getMe ? window.getMe() : null;
  const byUser = new Map();
  const seenIds = new Set();
  for (const st of (window.state?.stories || [])) {
    if (!st || !st.userId || window.isStoryExpired(st)) continue;
    if (seenIds.has(st.id)) continue;
    if (typeof window.canViewerSeeLocalItem === 'function') {
      if (!window.canViewerSeeLocalItem(st.userId, st.visibility || 'followers', 'story')) continue;
    } else if ((window.state?.blockedUsers || []).includes(st.userId)) {
      continue;
    }
    seenIds.add(st.id);
    if (!byUser.has(st.userId)) byUser.set(st.userId, []);
    byUser.get(st.userId).push(st);
  }

  const groups = [];
  for (const [userId, rawItems] of byUser.entries()) {
    const items = [...rawItems].sort((a, b) => (a.createdAtMs || 0) - (b.createdAtMs || 0));
    const hasUnseen = items.some(s => !s.seen);
    const firstUnseen = items.find(s => !s.seen) || items[0];
    groups.push({
      userId,
      stories: items,
      totalCount: items.length,
      hasUnseen,
      allSeen: !hasUnseen,
      firstUnseenId: firstUnseen.id,
      latestAtMs: items[items.length - 1].createdAtMs || 0,
    });
  }

  groups.sort((a, b) => {
    if (me && a.userId === me.id && b.userId !== me.id) return -1;
    if (me && b.userId === me.id && a.userId !== me.id) return 1;
    if (a.hasUnseen !== b.hasUnseen) return a.hasUnseen ? -1 : 1;
    return b.latestAtMs - a.latestAtMs;
  });
  return groups;
};

/* ─── Profile Photo Tap Chooser ("Ne görüntülemek istiyorsunuz?") ─── */
window.onProfileAvatarTap = function(userId) {
  const active = window.getActiveStoriesForUser(userId);
  if (active.length === 0) {
    // No active stories -> open profile photo directly (no unnecessary chooser!)
    window.ui.lightboxUserId = userId;
    window.openModal('photo_lightbox');
    return;
  }
  window.ui.avatarChoiceUserId = userId;
  window.openModal('avatar_choice');
};

window.renderAvatarChoiceModal = function() {
  const uid = window.ui.avatarChoiceUserId;
  const u = window.getUser(uid);
  const me = window.getMe();
  const isMe = u && me && u.id === me.id;
  const stories = u ? window.getActiveStoriesForUser(u.id) : [];
  if (!u) return '';
  const firstId = (stories.find(s => !s.seen) || stories[0])?.id || '';
  return `
    <div class="sheet-header">
      <div class="sheet-title">Ne görüntülemek istiyorsunuz?</div>
      <button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button>
    </div>
    <div style="display:flex;align-items:center;gap:10px;padding:6px 0;">
      ${window.renderUserAvatar(u, 46, false)}
      <div>
        <div style="font-weight:700;font-size:14px;color:#fff;">${window.esc(u.name)}</div>
        <div style="font-size:11.5px;color:#38bdf8;">${stories.length} aktif durum</div>
      </div>
    </div>
    <div style="display:flex;flex-direction:column;gap:8px;">
      <button class="btn-secondary" style="width:100%;padding:12px;font-size:13px;justify-content:center;" onclick="window.ui.lightboxUserId='${u.id}';window.openModal('photo_lightbox')">🖼️ Profil Fotoğrafını Görüntüle</button>
      <button class="btn-primary" style="width:100%;padding:12px;font-size:13px;justify-content:center;" onclick="window.openStory('${firstId}')">✨ Durumlarını Görüntüle (${stories.length})</button>
      ${isMe ? `
        <button class="btn-gold" style="width:100%;padding:10px;font-size:12.5px;justify-content:center;" onclick="window.openNewStatusStudio('photo')">+ Yeni Durum Paylaş</button>
      ` : ''}
    </div>`;
};

window.renderPhotoLightboxModal = function() {
  const uid = window.ui.lightboxUserId;
  const u = window.getUser(uid);
  if (!u) return '';
  return `
    <div class="lb-fullscreen" role="dialog" aria-modal="true" aria-label="Profil Fotoğrafı" style="background:rgba(2,6,23,0.96);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:18px;gap:16px;">
      <button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()" style="position:absolute;top:16px;right:16px;z-index:20;">${window.VEXONA_ICONS.close}</button>
      ${window.renderUserAvatar(u, 220, true)}
      <div style="text-align:center;">
        <div style="font-size:18px;font-weight:800;color:#fff;">${window.esc(u.name)}</div>
        <div style="font-size:12.5px;color:#38bdf8;">${window.esc(u.username || '')}</div>
      </div>
    </div>`;
};

/* ─── Draft & Independent Canvas Objects (Instant Emoji + Multi-Text + Drag + Pinch) ─── */
function _defaultDraft(mode = 'photo') {
  return {
    mode,
    img: '',
    crop: 'cover',
    zoom: 1,
    rotate: 0,
    text: '',
    textColor: '#ffffff',
    fontSize: 22,
    fontStyle: 'display',
    textAlign: 'center',
    bgId: 'violet',
    overlays: [], // [{ id, type: 'emoji'|'text', content, x, y, scale, color, fontSize, fontStyle, align }]
    selectedOverlayId: null,
  };
}

function _cloneDraft(d) {
  return JSON.parse(JSON.stringify(d));
}

function _ensureStatusUiFlags() {
  window.ui = window.ui || {};
  if (typeof window.ui.statusKeyboardOpen !== 'boolean') window.ui.statusKeyboardOpen = false;
  if (typeof window.ui.statusEmojiOpen !== 'boolean') window.ui.statusEmojiOpen = false;
  if (typeof window.ui.statusEditSubpanel === 'undefined') window.ui.statusEditSubpanel = null;
  if (typeof window.ui.statusDiscardConfirm !== 'boolean') window.ui.statusDiscardConfirm = false;
  if (typeof window.ui.statusPublishing !== 'boolean') window.ui.statusPublishing = false;
  if (!window.ui.storyReplyDrafts || typeof window.ui.storyReplyDrafts !== 'object') window.ui.storyReplyDrafts = {};
  if (typeof window.ui.storyReplyDiscardConfirm !== 'boolean') window.ui.storyReplyDiscardConfirm = false;
  if (typeof window.ui.storyReplyEmojiOpen !== 'boolean') window.ui.storyReplyEmojiOpen = false;
}

window.ensureStatusDraft = function() {
  _ensureStatusUiFlags();
  if (!window.ui.statusDraft) {
    window.ui.statusDraft = _defaultDraft('photo');
    window.ui.statusUndo = [];
    window.ui.statusRedo = [];
  }
  if (!Array.isArray(window.ui.statusDraft.overlays)) window.ui.statusDraft.overlays = [];
  return window.ui.statusDraft;
};

window.pushStatusHistory = function() {
  window.ui.statusUndo = window.ui.statusUndo || [];
  window.ui.statusRedo = [];
  window.ui.statusUndo.push(_cloneDraft(window.ensureStatusDraft()));
  if (window.ui.statusUndo.length > 25) window.ui.statusUndo.shift();
};

window.undoStatusEdit = function() {
  if (!window.ui.statusUndo || !window.ui.statusUndo.length) return;
  window.ui.statusRedo = window.ui.statusRedo || [];
  window.ui.statusRedo.push(_cloneDraft(window.ensureStatusDraft()));
  window.ui.statusDraft = window.ui.statusUndo.pop();
  window.renderOverlays();
};

window.redoStatusEdit = function() {
  if (!window.ui.statusRedo || !window.ui.statusRedo.length) return;
  window.ui.statusUndo = window.ui.statusUndo || [];
  window.ui.statusUndo.push(_cloneDraft(window.ensureStatusDraft()));
  window.ui.statusDraft = window.ui.statusRedo.pop();
  window.renderOverlays();
};

window.resetStatusComposerState = function() {
  _ensureStatusUiFlags();
  window.ui.statusDraft = null;
  window.ui.statusUndo = [];
  window.ui.statusRedo = [];
  window.ui.statusKeyboardOpen = false;
  window.ui.statusEmojiOpen = false;
  window.ui.statusEditSubpanel = null;
  window.ui.statusDiscardConfirm = false;
  window.ui.statusPublishing = false;
};

window.hasUnsavedStatusChanges = function() {
  _ensureStatusUiFlags();
  const d = window.ui.statusDraft;
  if (!d) return false;
  const txtEl = document.getElementById('status-text-input');
  const liveText = txtEl ? txtEl.value : (d.text || '');
  if (liveText.trim().length > 0) return true;
  if (d.img && d.img.length > 0) return true;
  if ((d.overlays || []).length > 0) return true;
  if (d.zoom !== 1 || d.rotate !== 0 || d.crop !== 'cover') return true;
  if (d.bgId !== 'violet') return true;
  return false;
};

function _hideActiveKeyboard() {
  try {
    const ae = document.activeElement;
    if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA')) ae.blur();
  } catch (e) {}
  try {
    if (window.VexonaNative && typeof window.VexonaNative.hideKeyboard === 'function') {
      window.VexonaNative.hideKeyboard();
    }
  } catch (e) {}
}

window.onStatusInputFocus = function() { _ensureStatusUiFlags(); window.ui.statusKeyboardOpen = true; };
window.onStatusInputBlur = function() { _ensureStatusUiFlags(); window.ui.statusKeyboardOpen = false; };

/* ─── Instant Emoji & Independent Text Objects ─── */
window.addEmojiOverlayInstant = function(em) {
  window.pushStatusHistory();
  const d = window.ensureStatusDraft();
  const count = (d.overlays || []).length;
  const offset = (count % 5) * 6 - 12;
  const obj = {
    id: 'ov_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
    type: 'emoji',
    content: em,
    x: Math.max(15, Math.min(85, 50 + offset)),
    y: Math.max(18, Math.min(82, 48 + (count % 3) * 7 - 7)),
    scale: 1,
    fontSize: 40,
  };
  d.overlays.push(obj);
  d.selectedOverlayId = obj.id;
  window.renderOverlays();
};

window.addTextOverlayObject = function() {
  const txtEl = document.getElementById('status-text-input');
  const d = window.ensureStatusDraft();
  const content = (txtEl ? txtEl.value : d.text || '').trim().slice(0, 120);
  if (!content) {
    window.showToast('Önce eklemek istediğin yazıyı yaz.');
    return;
  }
  window.pushStatusHistory();
  const count = (d.overlays || []).length;
  const obj = {
    id: 'ov_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
    type: 'text',
    content,
    x: 50,
    y: Math.max(18, Math.min(82, 30 + (count % 4) * 14)),
    scale: 1,
    color: d.textColor,
    fontSize: d.fontSize,
    fontStyle: d.fontStyle,
    align: d.textAlign || 'center',
  };
  d.overlays.push(obj);
  d.selectedOverlayId = obj.id;
  d.text = '';
  if (txtEl) txtEl.value = '';
  _hideActiveKeyboard();
  window.ui.statusKeyboardOpen = false;
  window.renderOverlays();
};

window.selectStatusOverlay = function(id, ev) {
  if (ev && ev.stopPropagation) ev.stopPropagation();
  const d = window.ensureStatusDraft();
  d.selectedOverlayId = id;
  window.renderOverlays();
};

window.deleteStatusOverlay = function(id, ev) {
  if (ev && ev.stopPropagation) ev.stopPropagation();
  window.pushStatusHistory();
  const d = window.ensureStatusDraft();
  d.overlays = (d.overlays || []).filter(o => o.id !== id);
  if (d.selectedOverlayId === id) d.selectedOverlayId = null;
  window.renderOverlays();
};

window.scaleSelectedOverlay = function(delta) {
  const d = window.ensureStatusDraft();
  const obj = (d.overlays || []).find(o => o.id === d.selectedOverlayId);
  if (!obj) return;
  obj.scale = Math.max(window.STATUS_OBJ_MIN_SCALE, Math.min(window.STATUS_OBJ_MAX_SCALE, Number(((obj.scale || 1) + delta).toFixed(2))));
  const el = document.querySelector(`[data-ov-id="${obj.id}"]`);
  if (el) el.style.transform = `translate(-50%,-50%) scale(${obj.scale})`;
};

/* ─── Conflict-free Drag + Two-Finger Pinch Zoom ─── */
const _gesture = { activeId: null, startDist: 0, startScale: 1, dragging: false };

function _touchDist(t1, t2) {
  const dx = t1.clientX - t2.clientX;
  const dy = t1.clientY - t2.clientY;
  return Math.hypot(dx, dy);
}

window.onOverlayTouchStart = function(id, ev) {
  const d = window.ensureStatusDraft();
  if (d.selectedOverlayId !== id) d.selectedOverlayId = id;
  _gesture.activeId = id;
  if (ev.touches && ev.touches.length === 2) {
    _gesture.dragging = false;
    _gesture.startDist = _touchDist(ev.touches[0], ev.touches[1]);
    const obj = (d.overlays || []).find(o => o.id === id);
    _gesture.startScale = obj?.scale || 1;
  } else {
    _gesture.dragging = true;
    _gesture.startDist = 0;
  }
};

window.onStatusCanvasTouchMove = function(ev) {
  const d = window.ensureStatusDraft();
  const box = document.getElementById('status-preview-box');
  if (!box) return;
  const id = _gesture.activeId || d.selectedOverlayId;
  const obj = (d.overlays || []).find(o => o.id === id);
  if (!obj) return;

  if (ev.touches && ev.touches.length === 2 && _gesture.startDist > 0) {
    if (ev.preventDefault) ev.preventDefault();
    const curDist = _touchDist(ev.touches[0], ev.touches[1]);
    const ratio = curDist / _gesture.startDist;
    const clamped = Math.max(window.STATUS_OBJ_MIN_SCALE, Math.min(window.STATUS_OBJ_MAX_SCALE, _gesture.startScale * ratio));
    obj.scale = Number(clamped.toFixed(2));
    const el = document.querySelector(`[data-ov-id="${obj.id}"]`);
    if (el) el.style.transform = `translate(-50%,-50%) scale(${obj.scale})`;
    return;
  }

  if (_gesture.dragging && ev.touches && ev.touches.length === 1) {
    if (ev.preventDefault) ev.preventDefault();
    const rect = box.getBoundingClientRect();
    obj.x = Math.max(8, Math.min(92, Math.round(((ev.touches[0].clientX - rect.left) / rect.width) * 100)));
    obj.y = Math.max(10, Math.min(90, Math.round(((ev.touches[0].clientY - rect.top) / rect.height) * 100)));
    const el = document.querySelector(`[data-ov-id="${obj.id}"]`);
    if (el) { el.style.left = obj.x + '%'; el.style.top = obj.y + '%'; }
  }
};

window.onStatusCanvasTouchEnd = function() {
  _gesture.dragging = false;
  _gesture.startDist = 0;
};

window.onStatusCanvasPointerMove = function(ev) {
  if (ev.buttons !== 1) return;
  const d = window.ensureStatusDraft();
  const box = document.getElementById('status-preview-box');
  if (!box || !d.selectedOverlayId) return;
  const obj = (d.overlays || []).find(o => o.id === d.selectedOverlayId);
  if (!obj) return;
  const rect = box.getBoundingClientRect();
  obj.x = Math.max(8, Math.min(92, Math.round(((ev.clientX - rect.left) / rect.width) * 100)));
  obj.y = Math.max(10, Math.min(90, Math.round(((ev.clientY - rect.top) / rect.height) * 100)));
  const el = document.querySelector(`[data-ov-id="${obj.id}"]`);
  if (el) { el.style.left = obj.x + '%'; el.style.top = obj.y + '%'; }
};

/* ─── Back Button Priority (Keyboard -> Emoji Panel -> Subpanel -> Discard Dialog) ─── */
window.handleStatusBackNavigation = function() {
  _ensureStatusUiFlags();
  const modal = window.ui?.modal;
  if (!modal) return null;

  if (modal.type === 'new_story') {
    const txtEl = document.getElementById('status-text-input');
    if (txtEl && window.ui.statusDraft) window.ui.statusDraft.text = txtEl.value;
    if (window.ui.statusPublishing) {
      window.showToast('Durumunuz paylaşılıyor, lütfen bekleyin...');
      return 'handled';
    }
    if (window.ui.statusDiscardConfirm) {
      window.ui.statusDiscardConfirm = false;
      window.renderOverlays();
      return 'handled';
    }
    const ae = document.activeElement;
    if (window.ui.statusKeyboardOpen || (ae && ae.id === 'status-text-input')) {
      _hideActiveKeyboard();
      window.ui.statusKeyboardOpen = false;
      return 'handled';
    }
    if (window.ui.statusEmojiOpen) {
      window.ui.statusEmojiOpen = false;
      window.renderOverlays();
      return 'handled';
    }
    if (window.ui.statusEditSubpanel) {
      window.ui.statusEditSubpanel = null;
      window.renderOverlays();
      return 'handled';
    }
    if (window.hasUnsavedStatusChanges()) {
      window.ui.statusDiscardConfirm = true;
      window.renderOverlays();
      return 'handled';
    }
    window.resetStatusComposerState();
    window.closeModal();
    return 'handled';
  }

  if (modal.type === 'story_viewer') {
    const storyId = modal.payload;
    const inp = document.getElementById('story-dm-reply-input');
    if (inp && storyId) window.ui.storyReplyDrafts[storyId] = inp.value;
    if (window.ui.storyReplyDiscardConfirm) {
      window.ui.storyReplyDiscardConfirm = false;
      window.renderOverlays();
      return 'handled';
    }
    const ae = document.activeElement;
    if (window.ui.statusKeyboardOpen || (ae && ae.id === 'story-dm-reply-input')) {
      _hideActiveKeyboard();
      window.ui.statusKeyboardOpen = false;
      return 'handled';
    }
    if (window.ui.storyReplyEmojiOpen) {
      window.ui.storyReplyEmojiOpen = false;
      window.renderOverlays();
      return 'handled';
    }
    const draftTxt = storyId ? String(window.ui.storyReplyDrafts[storyId] || '').trim() : '';
    if (draftTxt.length > 0) {
      window.ui.storyReplyDiscardConfirm = true;
      window.renderOverlays();
      return 'handled';
    }
    window.closeModal();
    return 'handled';
  }
  return null;
};

/* ─── Story Auto-Progress Timer & Swipe-Down-to-Close Engine ─── */
window.STORY_DURATION_MS = 5000;
let _storyTimerId = null;
let _storyClosingLock = false;
let _storyNavLockMs = 0;
const _swipeClose = { active: false, startX: 0, startY: 0, dy: 0, lockedAxis: null };

window.stopStoryAutoProgress = function() {
  if (_storyTimerId !== null) {
    clearTimeout(_storyTimerId);
    _storyTimerId = null;
  }
};

window.startStoryAutoProgress = function(storyId, nextStoryId) {
  window.stopStoryAutoProgress();
  if (_storyClosingLock) return;
  if (typeof setTimeout !== 'function') return;
  _storyTimerId = setTimeout(() => {
    _storyTimerId = null;
    if (!window.ui?.modal || window.ui.modal.type !== 'story_viewer') return;
    if (window.ui.modal.payload !== storyId) return;
    // Pause automatically while typing DM reply or browsing emojis
    if (window.ui.statusKeyboardOpen || window.ui.storyReplyEmojiOpen || window.ui.storyReplyDiscardConfirm) return;
    if (nextStoryId) {
      window.openStory(nextStoryId);
    } else {
      window.forceCloseStoryViewer();
    }
  }, window.STORY_DURATION_MS);
};

window.navigateStorySafe = function(targetStoryId, ev) {
  if (ev && ev.stopPropagation) ev.stopPropagation();
  if (_storyClosingLock) return;
  const now = Date.now();
  if (now - _storyNavLockMs < 140) return;
  _storyNavLockMs = now;
  window.stopStoryAutoProgress();
  if (targetStoryId) {
    window.openStory(targetStoryId);
  } else {
    window.forceCloseStoryViewer();
  }
};

window.onStoryStageTouchStart = function(ev) {
  if (!ev.touches || ev.touches.length !== 1) return;
  const t = ev.touches[0];
  _swipeClose.active = true;
  _swipeClose.startX = t.clientX;
  _swipeClose.startY = t.clientY;
  _swipeClose.dy = 0;
  _swipeClose.lockedAxis = null;
};

window.onStoryStageTouchMove = function(ev) {
  if (!_swipeClose.active || !ev.touches || ev.touches.length !== 1) return;
  const t = ev.touches[0];
  const dx = t.clientX - _swipeClose.startX;
  const dy = t.clientY - _swipeClose.startY;
  if (!_swipeClose.lockedAxis) {
    if (Math.abs(dy) > 14 && dy > Math.abs(dx) * 1.35) {
      _swipeClose.lockedAxis = 'y';
    } else if (Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.35) {
      _swipeClose.lockedAxis = 'x';
      return;
    } else {
      return;
    }
  }
  if (_swipeClose.lockedAxis !== 'y') return;
  if (ev.preventDefault) ev.preventDefault();
  _swipeClose.dy = Math.max(0, dy);
  const root = document.getElementById('story-viewer-root');
  if (root) {
    const progress = Math.min(1, _swipeClose.dy / 260);
    root.style.transition = 'none';
    root.style.transform = `translateY(${_swipeClose.dy}px) scale(${(1 - progress * 0.08).toFixed(3)})`;
    root.style.opacity = String((1 - progress * 0.45).toFixed(2));
  }
};

window.onStoryStageTouchEnd = function() {
  if (!_swipeClose.active) return;
  const dy = _swipeClose.dy;
  const axis = _swipeClose.lockedAxis;
  _swipeClose.active = false;
  _swipeClose.lockedAxis = null;
  _swipeClose.dy = 0;
  if (axis !== 'y') return;
  const root = document.getElementById('story-viewer-root');
  if (dy >= 110) {
    if (root) {
      root.style.transition = 'transform 0.18s ease, opacity 0.18s ease';
      root.style.transform = 'translateY(100%) scale(0.92)';
      root.style.opacity = '0';
    }
    window.forceCloseStoryViewer();
  } else if (root) {
    root.style.transition = 'transform 0.22s ease, opacity 0.22s ease';
    root.style.transform = 'translateY(0px) scale(1)';
    root.style.opacity = '1';
  }
};

/* Force-close X button in Status Viewer: ALWAYS closes immediately from ANY story */
window.forceCloseStoryViewer = function(ev) {
  if (ev) {
    if (ev.stopPropagation) ev.stopPropagation();
    if (ev.preventDefault) ev.preventDefault();
  }
  if (_storyClosingLock) return;
  _storyClosingLock = true;
  try {
    window.stopStoryAutoProgress();
    _ensureStatusUiFlags();
    _hideActiveKeyboard();
    _swipeClose.active = false;
    _swipeClose.lockedAxis = null;
    _swipeClose.dy = 0;
    window.ui.statusKeyboardOpen = false;
    window.ui.storyReplyEmojiOpen = false;
    window.ui.storyReplyDiscardConfirm = false;
    window.closeModal();
  } finally {
    setTimeout(() => { _storyClosingLock = false; }, 160);
  }
};

window.continueStatusEditing = function() { _ensureStatusUiFlags(); window.ui.statusDiscardConfirm = false; window.renderOverlays(); };
window.discardStatusAndExit = function() { window.resetStatusComposerState(); window.closeModal(); };
window.continueStoryReplyDraft = function() { _ensureStatusUiFlags(); window.ui.storyReplyDiscardConfirm = false; window.renderOverlays(); };
window.discardStoryReplyAndExit = function(storyId) {
  _ensureStatusUiFlags();
  if (storyId) delete window.ui.storyReplyDrafts[storyId];
  window.ui.storyReplyDiscardConfirm = false;
  window.ui.storyReplyEmojiOpen = false;
  window.closeModal();
};

window.openNewStatusStudio = function(mode = 'photo') {
  window.resetStatusComposerState();
  window.ui.statusDraft = _defaultDraft(mode);
  window.openModal('new_story');
};

window.updateStatusDraft = function(patch, skipHistory = false) {
  const txtEl = document.getElementById('status-text-input');
  const d = window.ensureStatusDraft();
  if (txtEl) d.text = txtEl.value;
  if (!skipHistory) window.pushStatusHistory();
  Object.assign(d, patch);
  // Also apply text style changes to currently selected text overlay!
  if (d.selectedOverlayId) {
    const sel = (d.overlays || []).find(o => o.id === d.selectedOverlayId && o.type === 'text');
    if (sel) {
      if (patch.textColor) sel.color = patch.textColor;
      if (patch.fontSize) sel.fontSize = patch.fontSize;
      if (patch.fontStyle) sel.fontStyle = patch.fontStyle;
      if (patch.textAlign) sel.align = patch.textAlign;
    }
  }
  window.renderOverlays();
};

window.toggleStatusEmojiPanel = function() {
  _ensureStatusUiFlags();
  const txtEl = document.getElementById('status-text-input');
  if (txtEl && window.ui.statusDraft) window.ui.statusDraft.text = txtEl.value;
  if (window.ui.statusKeyboardOpen) _hideActiveKeyboard();
  window.ui.statusKeyboardOpen = false;
  window.ui.statusEditSubpanel = null;
  window.ui.statusEmojiOpen = !window.ui.statusEmojiOpen;
  window.renderOverlays();
};

window.toggleStatusSubpanel = function(panelName) {
  _ensureStatusUiFlags();
  const txtEl = document.getElementById('status-text-input');
  if (txtEl && window.ui.statusDraft) window.ui.statusDraft.text = txtEl.value;
  window.ui.statusEmojiOpen = false;
  window.ui.statusEditSubpanel = window.ui.statusEditSubpanel === panelName ? null : panelName;
  window.renderOverlays();
};

window.handleStatusPhotoInput = function(input) {
  const file = input?.files?.[0];
  if (!file) return;
  if (!file.type || !file.type.startsWith('image/')) {
    window.showToast('⚠️ Yalnızca fotoğraf seçilebilir (video desteklenmez).');
    input.value = '';
    return;
  }
  const reader = new FileReader();
  reader.onload = ev => {
    const res = ev.target?.result;
    if (typeof res === 'string' && res.startsWith('data:image/')) {
      window.pushStatusHistory();
      const d = window.ensureStatusDraft();
      d.img = res;
      d.mode = 'photo';
      d.zoom = 1;
      d.rotate = 0;
      window.renderOverlays();
    }
  };
  reader.readAsDataURL(file);
};

window.submitEnhancedStatus = function() {
  _ensureStatusUiFlags();
  if (window.ui.statusPublishing) return;

  const me = window.getMe();
  const ownActive = window.getActiveStoriesForUser(me.id);
  if (ownActive.length >= window.MAX_ACTIVE_STORIES_PER_USER) {
    window.showToast(`⚠️ Aynı anda en fazla ${window.MAX_ACTIVE_STORIES_PER_USER} aktif durum paylaşabilirsin.`);
    return;
  }

  const d = window.ensureStatusDraft();
  const txtEl = document.getElementById('status-text-input');
  const rawText = (txtEl ? txtEl.value : d.text || '').trim();
  const hasOverlays = (d.overlays || []).length > 0;

  if (d.mode === 'photo' && !d.img) {
    window.showToast('Lütfen galeriden veya kameradan bir fotoğraf seç.');
    return;
  }
  if (d.mode === 'text' && !rawText && !hasOverlays) {
    window.showToast('Lütfen durum metni veya emoji ekle.');
    return;
  }

  window.ui.statusPublishing = true;
  _hideActiveKeyboard();

  const bg = window.STATUS_BG_PRESETS.find(b => b.id === d.bgId) || window.STATUS_BG_PRESETS[0];
  const now = Date.now();
  const story = {
    id: 'st_' + now + '_' + Math.random().toString(36).slice(2, 6),
    userId: me.id,
    mode: d.mode,
    img: d.mode === 'photo' ? d.img : '',
    text: rawText,
    overlays: _cloneDraft(d.overlays || []),
    color: bg.color,
    bgCss: bg.css,
    textColor: d.textColor,
    fontSize: d.fontSize,
    fontStyle: d.fontStyle,
    crop: d.crop,
    zoom: d.zoom,
    rotate: d.rotate,
    time: 'Az önce',
    createdAtMs: now,
    expiresAtMs: now + window.STATUS_TTL_MS,
    seen: true,
    viewers: [],
    reactions: [],
  };

  window.state.stories = window.state.stories || [];
  // Deduplicate guard
  if (!window.state.stories.some(s => s.id === story.id)) {
    window.state.stories.push(story);
  }
  window.saveState?.();
  window.resetStatusComposerState();
  window.closeModal();
  window.renderApp();
  window.showToast('✅ Durumun paylaşıldı!');
};

window.deleteOwnStory = function(storyId) {
  const me = window.getMe();
  const target = (window.state.stories || []).find(s => s.id === storyId);
  if (!target || target.userId !== me.id) return;
  window.state.stories = (window.state.stories || []).filter(s => s.id !== storyId);
  window.saveState?.();
  const remaining = window.getActiveStoriesForUser(me.id);
  if (remaining.length > 0) {
    window.openStory(remaining[0].id);
  } else {
    window.closeModal();
  }
  window.renderApp();
  window.showToast('🗑️ Durum silindi.');
};

window.isStoryStillActive = function(storyId) {
  const st = (window.state.stories || []).find(s => s.id === storyId);
  if (!st || window.isStoryExpired(st)) return null;
  return st;
};

window.openStoryFromDmRef = function(storyId) {
  const st = window.isStoryStillActive(storyId);
  if (!st) { window.showToast('Bu durum artık mevcut değil'); return; }
  window.openStory(st.id);
};

window.sendStoryQuickReaction = function(storyId, emoji) {
  const st = window.isStoryStillActive(storyId);
  if (!st) { window.showToast('Bu durum artık mevcut değil'); return; }
  const me = window.getMe();
  if (typeof window.isUserBlockedEitherWay === 'function' && window.isUserBlockedEitherWay(me.id, st.userId)) {
    window.showToast('⚠️ Engelleme nedeniyle tepki gönderilemez.');
    return;
  }
  st.reactions = st.reactions || [];
  st.reactions.push({ userId: me.id, emoji, ts: Date.now() });
  window.saveState?.();
  window.vibrateTap?.(15);
  window.showToast(`${emoji} hızlı tepkin gönderildi!`);
};

window.sendStoryDmReply = function(storyId, forcedText = null) {
  _ensureStatusUiFlags();
  const st = window.isStoryStillActive(storyId);
  if (!st) { window.showToast('Bu durum artık mevcut değil'); return; }
  const me = window.getMe();
  if (st.userId === me.id) { window.showToast('Kendi durumuna yanıt gönderemezsin.'); return; }
  if (typeof window.isUserBlockedEitherWay === 'function' && window.isUserBlockedEitherWay(me.id, st.userId)) {
    window.showToast('⚠️ Engellenen kullanıcıya mesaj gönderilemez.');
    return;
  }
  const inp = document.getElementById('story-dm-reply-input');
  const txt = (forcedText !== null ? String(forcedText) : (inp?.value || window.ui.storyReplyDrafts[storyId] || '')).trim();
  if (!txt) return;

  window.state.conversations = window.state.conversations || [];
  let conv = window.state.conversations.find(c => c.userId === st.userId);
  if (!conv) {
    conv = { userId: st.userId, unread: 0, request: false, messages: [] };
    window.state.conversations.unshift(conv);
  }
  conv.messages.push({
    id: 'dm_sr_' + Date.now(),
    from: 'me',
    type: 'story_reply',
    text: txt,
    time: new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
    storyReply: {
      storyId: st.id,
      ownerId: st.userId,
      isPhoto: Boolean(st.img),
      img: st.img || '',
      bgCss: st.bgCss || `linear-gradient(155deg,${st.color || '#7c3aed'} 0%,#090d1f 100%)`,
      textSnippet: String(st.text || '').slice(0, 90),
      expiresAtMs: st.expiresAtMs || (Date.now() + window.STATUS_TTL_MS),
    },
  });

  if (inp) inp.value = '';
  delete window.ui.storyReplyDrafts[storyId];
  window.ui.storyReplyEmojiOpen = false;
  window.ui.storyReplyDiscardConfirm = false;
  _hideActiveKeyboard();
  window.saveState?.();
  const owner = window.getUser(st.userId);
  window.showToast(`📨 ${owner?.name || 'Kullanıcı'} DM sohbetine gönderildi!`);
  window.renderOverlays();
};

window.renderStoryReplyBubble = function(m) {
  const sr = m.storyReply || {};
  const alive = Boolean(window.isStoryStillActive(sr.storyId));
  const safeImg = sr.img && (/^assets\//.test(sr.img) || /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(sr.img));
  return `
    <div style="display:flex;flex-direction:column;gap:5px;min-width:160px;">
      <div style="font-size:10px;opacity:0.8;font-weight:700;color:#c4b5fd;">↩ Durumuna yanıt verdi</div>
      <button onclick="window.openStoryFromDmRef('${window.SENTINEL.escAttr(sr.storyId || '')}')"
        style="display:flex;align-items:center;gap:8px;padding:6px;border-radius:10px;background:rgba(15,23,42,0.55);border:1px solid rgba(255,255,255,0.14);text-align:left;cursor:pointer;width:100%;">
        ${safeImg && alive
          ? `<img src="${sr.img}" alt="Durum" style="width:38px;height:48px;border-radius:7px;object-fit:cover;flex-shrink:0;" />`
          : `<div style="width:38px;height:48px;border-radius:7px;flex-shrink:0;background:${alive ? (sr.bgCss || 'linear-gradient(155deg,#7c3aed,#090d1f)') : 'rgba(51,65,85,0.6)'};display:flex;align-items:center;justify-content:center;font-size:14px;">${alive ? '✨' : '⌛'}</div>`}
        <div style="flex:1;min-width:0;font-size:10.5px;color:${alive ? '#e2e8f0' : '#94a3b8'};line-height:1.25;">
          ${alive ? window.esc(sr.textSnippet || 'Fotoğraflı durum') : 'Bu durum artık mevcut değil'}
        </div>
      </button>
      <div style="font-size:13px;color:#fff;word-break:break-word;">${window.esc(m.text)}</div>
    </div>`;
};

function _renderOverlayItemsHtml(overlays, selectedId, editable) {
  return (overlays || []).map(ov => {
    const sel = editable && ov.id === selectedId;
    const scale = ov.scale || 1;
    const font = window.STATUS_FONT_STYLES.find(f => f.id === ov.fontStyle) || window.STATUS_FONT_STYLES[1];
    const borderStyle = sel ? 'border:1.5px dashed #38bdf8;background:rgba(15,23,42,0.35);border-radius:10px;' : '';
    const inner = ov.type === 'emoji'
      ? `<span style="font-size:${ov.fontSize || 40}px;line-height:1;display:block;">${window.esc(ov.content)}</span>`
      : `<div style="color:${ov.color || '#fff'};font-size:${ov.fontSize || 22}px;font-family:${font.family};font-weight:${font.weight};text-align:${ov.align || 'center'};text-shadow:0 2px 10px rgba(0,0,0,0.75);white-space:pre-wrap;max-width:220px;">${window.esc(ov.content)}</div>`;
    return `
      <div data-ov-id="${ov.id}"
        ${editable ? `onclick="window.selectStatusOverlay('${ov.id}',event)" ontouchstart="window.onOverlayTouchStart('${ov.id}',event)"` : ''}
        style="position:absolute;left:${ov.x}%;top:${ov.y}%;transform:translate(-50%,-50%) scale(${scale});padding:4px 8px;${borderStyle}user-select:none;touch-action:none;cursor:${editable ? 'grab' : 'default'};z-index:${sel ? 12 : 6};">
        ${inner}
        ${sel ? `<button onclick="window.deleteStatusOverlay('${ov.id}',event)" aria-label="Sil" style="position:absolute;top:-10px;right:-10px;width:22px;height:22px;border-radius:50%;background:#f43f5e;color:#fff;border:1.5px solid #fff;font-size:12px;font-weight:800;display:flex;align-items:center;justify-content:center;cursor:pointer;">×</button>` : ''}
      </div>`;
  }).join('');
}

/* ─── Composer Modal Renderer ─── */
window.renderNewStatusStudioModal = function() {
  _ensureStatusUiFlags();
  const d = window.ensureStatusDraft();
  const bg = window.STATUS_BG_PRESETS.find(b => b.id === d.bgId) || window.STATUS_BG_PRESETS[0];
  const canUndo = (window.ui.statusUndo || []).length > 0;
  const canRedo = (window.ui.statusRedo || []).length > 0;
  const selObj = (d.overlays || []).find(o => o.id === d.selectedOverlayId);

  const discardDialogHtml = window.ui.statusDiscardConfirm ? `
    <div style="position:fixed;inset:0;z-index:9999;background:rgba(2,6,23,0.78);display:flex;align-items:center;justify-content:center;padding:18px;">
      <div role="alertdialog" aria-modal="true" style="width:100%;max-width:340px;background:linear-gradient(160deg,#1e1b4b,#0f172a);border:1px solid rgba(168,85,247,0.45);border-radius:18px;padding:18px;display:flex;flex-direction:column;gap:12px;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,0.6);">
        <div style="font-size:28px;">⚠️</div>
        <div style="font-size:16px;font-weight:800;color:#fff;">Değişiklikleri kaybetmek üzeresiniz!</div>
        <div style="font-size:12.5px;color:#cbd5e1;line-height:1.45;">Durumunuz üzerinde yaptığınız değişiklikler henüz kaydedilmedi. Çıkarsanız bu değişiklikler kaybolacak. Çıkmak istediğinizden emin misiniz?</div>
        <div style="display:flex;flex-direction:column;gap:8px;margin-top:4px;">
          <button class="btn-primary" style="width:100%;padding:11px;font-weight:700;" onclick="window.continueStatusEditing()">Düzenlemeye Devam Et</button>
          <button class="btn-danger" style="width:100%;padding:10px;font-weight:700;" onclick="window.discardStatusAndExit()">Değişiklikleri Sil ve Çık</button>
        </div>
      </div>
    </div>` : '';

  return `
    <div class="sheet-header">
      <div class="sheet-title">✨ Durum Oluştur</div>
      <div style="display:flex;gap:5px;">
        <button class="btn-secondary" ${!canUndo ? 'disabled' : ''} style="padding:5px 8px;font-size:12px;" title="Geri Al" onclick="window.undoStatusEdit()">↶</button>
        <button class="btn-secondary" ${!canRedo ? 'disabled' : ''} style="padding:5px 8px;font-size:12px;" title="Yinele" onclick="window.redoStatusEdit()">↷</button>
        <button class="icon-btn" aria-label="Kapat" onclick="window.handleStatusBackNavigation()">${window.VEXONA_ICONS.close}</button>
      </div>
    </div>

    <div class="pill-tabs" style="margin:0;">
      <button class="pill-tab ${d.mode === 'photo' ? 'active' : ''}" onclick="window.updateStatusDraft({mode:'photo'})">🖼️ Fotoğraflı</button>
      <button class="pill-tab ${d.mode === 'text' ? 'active' : ''}" onclick="window.updateStatusDraft({mode:'text'})">📝 Yazılı</button>
    </div>

    <!-- Interactive Canvas (Drag + Two-Finger Pinch Zoom) -->
    <div id="status-preview-box"
      onclick="if(event.target===this||event.target.tagName==='IMG'){window.ensureStatusDraft().selectedOverlayId=null;window.renderOverlays();}"
      ontouchmove="window.onStatusCanvasTouchMove(event)"
      ontouchend="window.onStatusCanvasTouchEnd()"
      onpointermove="window.onStatusCanvasPointerMove(event)"
      style="position:relative;width:100%;height:${d.crop === 'square' ? '240px' : '270px'};border-radius:16px;overflow:hidden;border:1px solid rgba(148,163,184,0.28);background:${bg.css};display:flex;align-items:center;justify-content:center;user-select:none;touch-action:none;">
      ${d.mode === 'photo' && d.img ? `
        <img src="${d.img}" alt="Durum önizleme" style="width:100%;height:100%;object-fit:${d.crop === 'contain' ? 'contain' : 'cover'};transform:scale(${d.zoom}) rotate(${d.rotate}deg);transition:transform 0.12s ease;" />
      ` : d.mode === 'photo' ? `
        <div style="text-align:center;color:#e2e8f0;font-size:12px;padding:16px;">Galeriden fotoğraf seç veya kamera ile çek<br/><span style="opacity:0.7;font-size:10.5px;">(Emoji & yazıları sürükle / iki parmakla büyüt-küçült)</span></div>
      ` : ''}
      ${_renderOverlayItemsHtml(d.overlays, d.selectedOverlayId, true)}
    </div>

    ${selObj ? `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:5px 8px;border-radius:10px;background:rgba(56,189,248,0.12);border:1px solid rgba(56,189,248,0.3);font-size:11px;">
        <span>Seçili: ${selObj.type === 'emoji' ? selObj.content : 'Yazı'} (${Math.round((selObj.scale || 1) * 100)}%)</span>
        <div style="display:flex;gap:5px;">
          <button class="btn-secondary" style="padding:3px 8px;font-size:12px;" onclick="window.scaleSelectedOverlay(-0.15)">−</button>
          <button class="btn-secondary" style="padding:3px 8px;font-size:12px;" onclick="window.scaleSelectedOverlay(0.15)">+</button>
          <button class="btn-danger" style="padding:3px 8px;font-size:11px;" onclick="window.deleteStatusOverlay('${selObj.id}')">Sil</button>
        </div>
      </div>` : ''}

    ${d.mode === 'photo' ? `
      <div class="grid-2" style="gap:6px;">
        <label class="btn-secondary" style="padding:8px;font-size:11.5px;justify-content:center;cursor:pointer;">
          🖼️ Galeriden Seç
          <input type="file" accept="image/*" style="display:none;" onchange="window.handleStatusPhotoInput(this)" />
        </label>
        <label class="btn-secondary" style="padding:8px;font-size:11.5px;justify-content:center;cursor:pointer;">
          📷 Kamera ile Çek
          <input type="file" accept="image/*" capture="environment" style="display:none;" onchange="window.handleStatusPhotoInput(this)" />
        </label>
      </div>
    ` : `
      <div style="display:flex;gap:6px;overflow-x:auto;padding-bottom:2px;">
        ${window.STATUS_BG_PRESETS.map(p => `
          <button onclick="window.updateStatusDraft({bgId:'${p.id}'})" title="${p.label}"
            style="width:32px;height:32px;border-radius:50%;flex-shrink:0;background:${p.css};border:2px solid ${d.bgId === p.id ? '#fff' : 'rgba(255,255,255,0.22)'};cursor:pointer;"></button>
        `).join('')}
      </div>
    `}

    <!-- Instant Tool Bar -->
    <div style="display:flex;gap:6px;flex-wrap:wrap;">
      ${d.mode === 'photo' && d.img ? `<button class="${window.ui.statusEditSubpanel === 'photo_edit' ? 'btn-primary' : 'btn-secondary'}" style="padding:6px 10px;font-size:11px;" onclick="window.toggleStatusSubpanel('photo_edit')">✂️ Kırp/Döndür</button>` : ''}
      <button class="${window.ui.statusEditSubpanel === 'style' ? 'btn-primary' : 'btn-secondary'}" style="padding:6px 10px;font-size:11px;" onclick="window.toggleStatusSubpanel('style')">Aa Yazı Stili</button>
      <button class="${window.ui.statusEmojiOpen ? 'btn-primary' : 'btn-secondary'}" style="padding:6px 10px;font-size:11px;" onclick="window.toggleStatusEmojiPanel()">😊 Emoji</button>
    </div>

    ${window.ui.statusEditSubpanel === 'photo_edit' && d.mode === 'photo' && d.img ? `
      <div style="padding:9px;border-radius:12px;background:rgba(15,23,42,0.8);border:1px solid var(--border-subtle);display:flex;flex-direction:column;gap:7px;">
        <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;">
          <button class="${d.crop === 'cover' ? 'btn-primary' : 'btn-secondary'}" style="padding:5px 8px;font-size:10.5px;" onclick="window.updateStatusDraft({crop:'cover'})">Dolu</button>
          <button class="${d.crop === 'square' ? 'btn-primary' : 'btn-secondary'}" style="padding:5px 8px;font-size:10.5px;" onclick="window.updateStatusDraft({crop:'square'})">Kare</button>
          <button class="${d.crop === 'contain' ? 'btn-primary' : 'btn-secondary'}" style="padding:5px 8px;font-size:10.5px;" onclick="window.updateStatusDraft({crop:'contain'})">Sığdır</button>
          <button class="btn-secondary" style="padding:5px 8px;font-size:10.5px;" onclick="window.updateStatusDraft({rotate:(window.ensureStatusDraft().rotate-90)%360})">↺</button>
          <button class="btn-secondary" style="padding:5px 8px;font-size:10.5px;" onclick="window.updateStatusDraft({rotate:(window.ensureStatusDraft().rotate+90)%360})">↻</button>
          <button class="btn-secondary" style="padding:5px 8px;font-size:10.5px;color:#fda4af;margin-left:auto;" onclick="window.updateStatusDraft({img:''});window.ui.statusEditSubpanel=null;window.renderOverlays();">Kaldır</button>
        </div>
        <div style="display:flex;align-items:center;gap:8px;font-size:11px;color:var(--text-secondary);">
          <span>Yakınlaştır</span>
          <input type="range" min="1" max="2.4" step="0.1" value="${d.zoom}" style="flex:1;" oninput="window.updateStatusDraft({zoom:Number(this.value)},true)" />
          <span>${d.zoom.toFixed(1)}x</span>
        </div>
      </div>` : ''}

    ${window.ui.statusEditSubpanel === 'style' ? `
      <div style="padding:9px;border-radius:12px;background:rgba(15,23,42,0.8);border:1px solid var(--border-subtle);display:flex;flex-direction:column;gap:7px;">
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          ${window.STATUS_TEXT_COLORS.map(c => `<button onclick="window.updateStatusDraft({textColor:'${c}'})" style="width:20px;height:20px;border-radius:50%;background:${c};border:2px solid ${d.textColor === c ? '#38bdf8' : 'rgba(255,255,255,0.3)'};cursor:pointer;"></button>`).join('')}
          <input type="range" min="14" max="34" value="${d.fontSize}" style="width:82px;margin-left:auto;" oninput="window.updateStatusDraft({fontSize:Number(this.value)},true)" />
        </div>
        <div style="display:flex;gap:5px;flex-wrap:wrap;">
          ${window.STATUS_FONT_STYLES.map(f => `<button class="${d.fontStyle === f.id ? 'btn-primary' : 'btn-secondary'}" style="padding:4px 8px;font-size:10.5px;" onclick="window.updateStatusDraft({fontStyle:'${f.id}'})">${f.label}</button>`).join('')}
          <button class="${d.textAlign === 'left' ? 'btn-primary' : 'btn-secondary'}" style="padding:4px 7px;font-size:10.5px;" onclick="window.updateStatusDraft({textAlign:'left'})">⫷</button>
          <button class="${d.textAlign === 'center' ? 'btn-primary' : 'btn-secondary'}" style="padding:4px 7px;font-size:10.5px;" onclick="window.updateStatusDraft({textAlign:'center'})">☰</button>
          <button class="${d.textAlign === 'right' ? 'btn-primary' : 'btn-secondary'}" style="padding:4px 7px;font-size:10.5px;" onclick="window.updateStatusDraft({textAlign:'right'})">⫸</button>
        </div>
      </div>` : ''}

    <!-- Instant Emoji Panel: tapping an emoji IMMEDIATELY places it on the photo! -->
    ${window.ui.statusEmojiOpen ? `
      <div style="padding:9px;border-radius:12px;background:rgba(15,23,42,0.92);border:1px solid rgba(56,189,248,0.35);display:flex;gap:6px;flex-wrap:wrap;justify-content:center;">
        ${window.STATUS_COMPOSER_EMOJIS.map(em => `<button class="reaction-pill" style="font-size:22px;padding:4px 8px;" onclick="window.addEmojiOverlayInstant('${em}')">${em}</button>`).join('')}
      </div>` : ''}

    <!-- Add Independent Text Object -->
    <div style="display:flex;gap:6px;">
      <input id="status-text-input" type="text" maxlength="120" value="${window.SENTINEL.escAttr(d.text || '')}"
        placeholder="Fotoğraf üzerine yazı yaz..."
        onfocus="window.onStatusInputFocus()"
        onblur="window.onStatusInputBlur()"
        onkeydown="if(event.key==='Enter')window.addTextOverlayObject()"
        style="flex:1;padding:8px 10px;border-radius:10px;background:rgba(15,23,42,0.85);border:1px solid var(--border-subtle);color:#fff;font-size:12px;" />
      <button class="btn-primary" style="padding:8px 12px;font-size:11.5px;white-space:nowrap;" onclick="window.addTextOverlayObject()">+ Yazı</button>
    </div>

    <button class="btn-gold" ${window.ui.statusPublishing ? 'disabled' : ''} style="width:100%;padding:12px;font-size:13.5px;" onclick="window.submitEnhancedStatus()">
      ${window.ui.statusPublishing ? 'Paylaşılıyor...' : '🚀 Durumu Paylaş'}
    </button>
    ${discardDialogHtml}
  `;
};

/* ─── Full-Screen Grouped Status Viewer (Always-On X Button + Per-User Segments!) ─── */
window.renderEnhancedStoryViewer = function(storyId) {
  _ensureStatusUiFlags();
  const groups = window.getGroupedStoryUsers();
  let groupIdx = groups.findIndex(g => g.stories.some(s => s.id === storyId));
  if (groupIdx < 0) groupIdx = 0;
  const grp = groups[groupIdx];
  if (!grp) return '';
  let storyIdx = grp.stories.findIndex(s => s.id === storyId);
  if (storyIdx < 0) storyIdx = 0;
  const st = grp.stories[storyIdx];

  const me = window.getMe();
  st.seen = true;
  if (st.userId !== me.id) {
    st.viewers = st.viewers || [];
    if (!st.viewers.includes(me.id)) st.viewers.push(me.id);
  }
  const u = window.getUser(st.userId);
  const isOwner = st.userId === me.id;
  const prevStoryId = storyIdx > 0
    ? grp.stories[storyIdx - 1].id
    : (groupIdx > 0 ? groups[groupIdx - 1].stories[groups[groupIdx - 1].stories.length - 1].id : null);
  const nextStoryId = storyIdx < grp.stories.length - 1
    ? grp.stories[storyIdx + 1].id
    : (groupIdx < groups.length - 1 ? groups[groupIdx + 1].firstUnseenId : null);

  const bgCss = st.bgCss || `linear-gradient(160deg, ${window.esc(st.color || '#7c3aed')} 0%, #090d1f 78%)`;
  const font = window.STATUS_FONT_STYLES.find(f => f.id === st.fontStyle) || window.STATUS_FONT_STYLES[1];
  const noAnim = window.ui._renderNoAnimModal ? ' no-anim' : '';
  const viewerCount = (st.viewers || []).length;
  const savedDraft = window.ui.storyReplyDrafts[st.id] || '';

  const replyDiscardHtml = window.ui.storyReplyDiscardConfirm ? `
    <div style="position:fixed;inset:0;z-index:9999;background:rgba(2,6,23,0.78);display:flex;align-items:center;justify-content:center;padding:18px;">
      <div role="alertdialog" aria-modal="true" style="width:100%;max-width:340px;background:linear-gradient(160deg,#1e1b4b,#0f172a);border:1px solid rgba(56,189,248,0.45);border-radius:18px;padding:18px;display:flex;flex-direction:column;gap:11px;text-align:center;">
        <div style="font-size:15.5px;font-weight:800;color:#fff;">Gönderilmemiş mesajınız var</div>
        <div style="font-size:12px;color:#cbd5e1;line-height:1.45;">Duruma yazdığınız mesaj henüz gönderilmedi. Çıkarsanız bu taslak silinecek.</div>
        <button class="btn-primary" style="width:100%;padding:10px;font-weight:700;" onclick="window.continueStoryReplyDraft()">Mesaja Devam Et</button>
        <button class="btn-danger" style="width:100%;padding:9px;font-weight:700;" onclick="window.discardStoryReplyAndExit('${st.id}')">Taslağı Sil ve Çık</button>
      </div>
    </div>` : '';

  if (typeof window.startStoryAutoProgress === 'function') {
    window.startStoryAutoProgress(st.id, nextStoryId);
  }

  return `
    <div id="story-viewer-root" class="lb-fullscreen${noAnim}" role="dialog" aria-modal="true" aria-label="Durum Görüntüleyici" style="background:${bgCss};display:flex;flex-direction:column;justify-content:space-between;padding:12px 14px 16px;will-change:transform,opacity;">
      <!-- Top Progress Segments (THIS USER's active stories only!) + Always-Accessible Isolated X Button -->
      <div style="display:flex;flex-direction:column;gap:10px;z-index:80;position:relative;pointer-events:auto;">
        <div style="display:flex;gap:4px;">
          ${grp.stories.map((item, i) => `<div style="flex:1;height:3px;border-radius:99px;background:rgba(255,255,255,0.28);overflow:hidden;"><div style="height:100%;width:${i <= storyIdx ? '100%' : '0%'};background:#fff;${i === storyIdx ? `transform-origin:left;animation:storyProgress ${window.STORY_DURATION_MS}ms linear forwards;` : ''}"></div></div>`).join('')}
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div class="list-card-left" style="cursor:pointer;" onclick="event.stopPropagation();window.stopStoryAutoProgress();window.openUserProfileModal('${u.id}')">
            ${window.renderUserAvatar(u, 38, true)}
            <div>
              <div style="font-weight:700;color:#fff;font-size:13.5px;">${window.esc(u.name)} <span style="font-size:10.5px;opacity:0.78;">(${storyIdx + 1}/${grp.totalCount})</span></div>
              <div style="font-size:11px;color:#e2e8f0;">${window.esc(st.time || 'Şimdi')}</div>
            </div>
          </div>
          <div style="display:flex;gap:6px;align-items:center;z-index:90;pointer-events:auto;">
            ${isOwner ? `<span class="badge-pill" style="font-size:10.5px;">👁 ${viewerCount}</span><button type="button" class="icon-btn" title="Durumu Sil" onclick="event.stopPropagation();window.stopStoryAutoProgress();window.deleteOwnStory('${st.id}')">🗑️</button>` : ''}
            <button type="button" class="icon-btn" aria-label="Durumdan Çık" title="Kapat" style="width:38px;height:38px;font-size:19px;font-weight:800;z-index:95;pointer-events:auto;background:rgba(15,23,42,0.78);border:1px solid rgba(255,255,255,0.38);" onpointerdown="event.stopPropagation()" ontouchstart="event.stopPropagation()" onclick="window.forceCloseStoryViewer(event)">✕</button>
          </div>
        </div>
      </div>

      <!-- Center Photo/Text Stage: Swipe-Down to Close + Balanced Left/Right Tap Zones -->
      <div id="story-stage-area"
        ontouchstart="window.onStoryStageTouchStart(event)"
        ontouchmove="window.onStoryStageTouchMove(event)"
        ontouchend="window.onStoryStageTouchEnd()"
        style="position:relative;flex:1;min-height:0;display:flex;align-items:center;justify-content:center;overflow:hidden;margin:10px 0;border-radius:16px;z-index:10;touch-action:none;">
        ${st.img ? `<img src="${st.img}" alt="Durum fotoğrafı" style="max-width:100%;max-height:100%;object-fit:${st.crop === 'contain' ? 'contain' : 'cover'};transform:scale(${st.zoom || 1}) rotate(${st.rotate || 0}deg);border-radius:14px;pointer-events:none;" />` : ''}
        ${st.text ? `
          <div style="position:${st.img ? 'absolute' : 'relative'};${st.img ? `left:${st.textX ?? 50}%;top:${st.textY ?? 50}%;transform:translate(-50%,-50%);` : ''}color:${st.textColor || '#fff'};font-size:${st.fontSize || 22}px;font-family:${font.family};font-weight:${font.weight};text-align:center;max-width:90%;padding:8px 14px;text-shadow:0 2px 12px rgba(0,0,0,0.75);line-height:1.35;pointer-events:none;">
            ${window.esc(st.text)}
          </div>` : ''}
        ${_renderOverlayItemsHtml(st.overlays || [], null, false)}
        <button type="button" aria-label="Önceki durum" onclick="window.navigateStorySafe(${prevStoryId ? `'${prevStoryId}'` : 'null'}, event)" style="position:absolute;left:0;top:0;bottom:0;width:46%;background:transparent;border:none;cursor:pointer;z-index:15;"></button>
        <button type="button" aria-label="Sonraki durum" onclick="window.navigateStorySafe(${nextStoryId ? `'${nextStoryId}'` : 'null'}, event)" style="position:absolute;right:0;top:0;bottom:0;width:46%;background:transparent;border:none;cursor:pointer;z-index:15;"></button>
      </div>

      <!-- Bottom: Quick Emoji Reactions (PRESERVED!) + Direct DM Reply — NO Önceki/Sonraki buttons! -->
      <div style="display:flex;flex-direction:column;gap:9px;z-index:80;position:relative;pointer-events:auto;" ontouchstart="event.stopPropagation()" ontouchmove="event.stopPropagation()">
        <div style="display:flex;justify-content:center;gap:10px;">
          ${window.STATUS_QUICK_EMOJIS.map(em => `<button type="button" class="story-rx-btn" onclick="event.stopPropagation();window.sendStoryQuickReaction('${st.id}','${em}')">${em}</button>`).join('')}
        </div>
        ${!isOwner ? `
          ${window.ui.storyReplyEmojiOpen ? `
            <div style="display:flex;justify-content:center;gap:8px;padding:6px;border-radius:12px;background:rgba(15,23,42,0.75);">
              ${['😍','🙌','🥳','😎','🎮','⚽','✨','🤣'].map(em => `<button type="button" style="font-size:20px;background:none;border:none;cursor:pointer;" onclick="event.stopPropagation();window.sendStoryDmReply('${st.id}','${em}')">${em}</button>`).join('')}
            </div>` : ''}
          <div style="display:flex;gap:6px;align-items:center;">
            <button type="button" class="icon-btn" title="Emoji Gönder" onclick="event.stopPropagation();window.ui.storyReplyEmojiOpen=!window.ui.storyReplyEmojiOpen;window.renderOverlays();">😊</button>
            <input id="story-dm-reply-input" type="text" maxlength="500" value="${window.SENTINEL.escAttr(savedDraft)}"
              placeholder="Mesaj yaz (DM'e gider)..."
              onfocus="window.onStatusInputFocus()"
              onblur="window.onStatusInputBlur()"
              oninput="window.ui.storyReplyDrafts['${st.id}']=this.value;"
              onkeydown="if(event.key==='Enter')window.sendStoryDmReply('${st.id}')"
              style="flex:1;padding:10px 13px;border-radius:99px;background:rgba(15,23,42,0.78);border:1px solid rgba(255,255,255,0.28);color:#fff;font-size:12.5px;" />
            <button type="button" class="btn-primary" style="padding:9px 14px;border-radius:99px;font-size:12px;" onclick="event.stopPropagation();window.sendStoryDmReply('${st.id}')">Gönder</button>
          </div>
        ` : `<div style="text-align:center;font-size:11.5px;color:#e2e8f0;opacity:0.85;">${viewerCount} kişi görüntüledi • ${storyIdx + 1}/${grp.totalCount}</div>`}
      </div>
      ${replyDiscardHtml}
    </div>`;
};
