/* LOBIYOGO — Gelişmiş Durum / Hikâye Stüdyosu (Fotoğraf & Yazı Tabanlı — Video Yok)
 * Geri Tuşu, Klavye, Emoji Paneli ve Kaydedilmemiş İlerleme Koruma Sistemi dahil.
 */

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

function _defaultDraft(mode = 'photo') {
  return {
    mode, // 'photo' | 'text'
    img: '',
    crop: 'cover', // 'cover' | 'square' | 'contain'
    zoom: 1,
    rotate: 0,
    text: '',
    textColor: '#ffffff',
    fontSize: 22,
    fontStyle: 'display',
    textX: 50,
    textY: 50,
    bgId: 'violet',
    emojis: [], // applied individual emoji chips (removable one-by-one without touching text/photo)
  };
}

function _cloneDraft(d) {
  return JSON.parse(JSON.stringify(d));
}

function _ensureStatusUiFlags() {
  window.ui = window.ui || {};
  if (typeof window.ui.statusKeyboardOpen !== 'boolean') window.ui.statusKeyboardOpen = false;
  if (typeof window.ui.statusEmojiOpen !== 'boolean') window.ui.statusEmojiOpen = false;
  if (!Array.isArray(window.ui.statusPendingEmojis)) window.ui.statusPendingEmojis = [];
  if (typeof window.ui.statusEditSubpanel === 'undefined') window.ui.statusEditSubpanel = null; // null | 'photo_edit' | 'style'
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
  if (!Array.isArray(window.ui.statusDraft.emojis)) window.ui.statusDraft.emojis = [];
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
  window.ui.statusPendingEmojis = [];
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
  if ((d.emojis || []).length > 0) return true;
  if ((window.ui.statusPendingEmojis || []).length > 0) return true;
  if (d.zoom !== 1 || d.rotate !== 0 || d.crop !== 'cover') return true;
  if (d.textColor !== '#ffffff' || d.fontSize !== 22 || d.fontStyle !== 'display') return true;
  if (d.bgId !== 'violet' || d.textX !== 50 || d.textY !== 50) return true;
  return false;
};

function _hideActiveKeyboard() {
  try {
    const ae = document.activeElement;
    if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA')) {
      ae.blur();
    }
  } catch (e) {}
  try {
    if (window.VexonaNative && typeof window.VexonaNative.hideKeyboard === 'function') {
      window.VexonaNative.hideKeyboard();
    }
  } catch (e) {}
}

window.onStatusInputFocus = function() {
  _ensureStatusUiFlags();
  window.ui.statusKeyboardOpen = true;
};

window.onStatusInputBlur = function() {
  _ensureStatusUiFlags();
  window.ui.statusKeyboardOpen = false;
};

/**
 * Centralized Back Button Priority for Status Composer (`new_story`) & Status Viewer (`story_viewer`).
 * Returns 'handled' when consumed, or null if caller should run normal back navigation.
 */
window.handleStatusBackNavigation = function() {
  _ensureStatusUiFlags();
  const modal = window.ui?.modal;
  if (!modal) return null;

  /* ── 1) STATUS COMPOSER (`new_story`) ── */
  if (modal.type === 'new_story') {
    // Sync any live typed text first so it is never lost
    const txtEl = document.getElementById('status-text-input');
    if (txtEl && window.ui.statusDraft) {
      window.ui.statusDraft.text = txtEl.value;
    }

    // 1.1 Block accidental back during active publish
    if (window.ui.statusPublishing) {
      window.showToast('Durumunuz paylaşılıyor, lütfen bekleyin...');
      return 'handled';
    }
    // 1.2 If discard confirmation dialog is open, treat Back as "Düzenlemeye Devam Et"
    if (window.ui.statusDiscardConfirm) {
      window.ui.statusDiscardConfirm = false;
      window.renderOverlays();
      return 'handled';
    }
    // 1.3 Close soft keyboard FIRST without losing text or leaving screen
    const ae = document.activeElement;
    const inputFocused = ae && ae.id === 'status-text-input';
    if (window.ui.statusKeyboardOpen || inputFocused) {
      _hideActiveKeyboard();
      window.ui.statusKeyboardOpen = false;
      return 'handled';
    }
    // 1.4 If emoji panel has unapplied emojis OR is open -> clear pending & close panel first
    if (window.ui.statusEmojiOpen) {
      if ((window.ui.statusPendingEmojis || []).length > 0) {
        window.ui.statusPendingEmojis = [];
      }
      window.ui.statusEmojiOpen = false;
      window.renderOverlays();
      return 'handled';
    }
    // 1.5 Close any active edit sub-panel (crop/zoom/rotate OR style) before leaving
    if (window.ui.statusEditSubpanel) {
      window.ui.statusEditSubpanel = null;
      window.renderOverlays();
      return 'handled';
    }
    // 1.6 If user has unsaved changes -> ALWAYS ask for confirmation!
    if (window.hasUnsavedStatusChanges()) {
      window.ui.statusDiscardConfirm = true;
      window.renderOverlays();
      return 'handled';
    }
    // 1.7 Clean/untouched state -> close immediately with no unnecessary prompt
    window.resetStatusComposerState();
    window.closeModal();
    return 'handled';
  }

  /* ── 2) STATUS VIEWER (`story_viewer`) ── */
  if (modal.type === 'story_viewer') {
    const storyId = modal.payload;
    const inp = document.getElementById('story-dm-reply-input');
    if (inp && storyId) {
      window.ui.storyReplyDrafts[storyId] = inp.value;
    }

    // 2.1 Discard-reply confirmation open -> keep editing draft
    if (window.ui.storyReplyDiscardConfirm) {
      window.ui.storyReplyDiscardConfirm = false;
      window.renderOverlays();
      return 'handled';
    }
    // 2.2 Keyboard open on DM reply input -> hide keyboard only, keep draft!
    const ae = document.activeElement;
    const replyFocused = ae && ae.id === 'story-dm-reply-input';
    if (window.ui.statusKeyboardOpen || replyFocused) {
      _hideActiveKeyboard();
      window.ui.statusKeyboardOpen = false;
      return 'handled';
    }
    // 2.3 Emoji panel open inside viewer -> close panel only, keep draft!
    if (window.ui.storyReplyEmojiOpen) {
      window.ui.storyReplyEmojiOpen = false;
      window.renderOverlays();
      return 'handled';
    }
    // 2.4 Unsent DM reply draft exists -> warn before losing draft
    const draftTxt = storyId ? String(window.ui.storyReplyDrafts[storyId] || '').trim() : '';
    if (draftTxt.length > 0) {
      window.ui.storyReplyDiscardConfirm = true;
      window.renderOverlays();
      return 'handled';
    }
    // 2.5 Clean exit from status viewer
    window.closeModal();
    return 'handled';
  }

  return null;
};

window.continueStatusEditing = function() {
  _ensureStatusUiFlags();
  window.ui.statusDiscardConfirm = false;
  window.renderOverlays();
};

window.discardStatusAndExit = function() {
  window.resetStatusComposerState();
  window.closeModal();
};

window.continueStoryReplyDraft = function() {
  _ensureStatusUiFlags();
  window.ui.storyReplyDiscardConfirm = false;
  window.renderOverlays();
};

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
  if (txtEl && window.ui.statusDraft) window.ui.statusDraft.text = txtEl.value;
  if (!skipHistory) window.pushStatusHistory();
  Object.assign(window.ensureStatusDraft(), patch);
  window.renderOverlays();
};

window.toggleStatusEmojiPanel = function() {
  _ensureStatusUiFlags();
  const txtEl = document.getElementById('status-text-input');
  if (txtEl && window.ui.statusDraft) window.ui.statusDraft.text = txtEl.value;
  if (window.ui.statusKeyboardOpen) _hideActiveKeyboard();
  window.ui.statusKeyboardOpen = false;
  window.ui.statusEmojiOpen = !window.ui.statusEmojiOpen;
  if (!window.ui.statusEmojiOpen) window.ui.statusPendingEmojis = [];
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

window.stageStatusEmoji = function(em) {
  _ensureStatusUiFlags();
  window.ui.statusPendingEmojis.push(em);
  window.renderOverlays();
};

window.removePendingStatusEmoji = function(idx) {
  _ensureStatusUiFlags();
  window.ui.statusPendingEmojis.splice(idx, 1);
  window.renderOverlays();
};

window.applyPendingStatusEmojis = function() {
  _ensureStatusUiFlags();
  if (!window.ui.statusPendingEmojis.length) {
    window.ui.statusEmojiOpen = false;
    window.renderOverlays();
    return;
  }
  window.pushStatusHistory();
  const d = window.ensureStatusDraft();
  d.emojis = [...(d.emojis || []), ...window.ui.statusPendingEmojis];
  window.ui.statusPendingEmojis = [];
  window.ui.statusEmojiOpen = false;
  window.renderOverlays();
};

window.removeAppliedStatusEmoji = function(idx) {
  window.pushStatusHistory();
  const d = window.ensureStatusDraft();
  d.emojis = d.emojis || [];
  d.emojis.splice(idx, 1);
  window.renderOverlays();
};

window.appendStatusEmoji = function(em) {
  window.pushStatusHistory();
  const d = window.ensureStatusDraft();
  d.emojis = d.emojis || [];
  d.emojis.push(em);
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

window.onStatusCanvasDrag = function(ev) {
  const box = document.getElementById('status-preview-box');
  if (!box) return;
  const rect = box.getBoundingClientRect();
  const clientX = ev.touches ? ev.touches[0].clientX : ev.clientX;
  const clientY = ev.touches ? ev.touches[0].clientY : ev.clientY;
  const x = Math.max(8, Math.min(92, Math.round(((clientX - rect.left) / rect.width) * 100)));
  const y = Math.max(10, Math.min(90, Math.round(((clientY - rect.top) / rect.height) * 100)));
  const d = window.ensureStatusDraft();
  d.textX = x;
  d.textY = y;
  const lbl = document.getElementById('status-overlay-label');
  if (lbl) {
    lbl.style.left = x + '%';
    lbl.style.top = y + '%';
  }
};

window.submitEnhancedStatus = function() {
  _ensureStatusUiFlags();
  // Prevent duplicate submission (double-tap or back during publish)
  if (window.ui.statusPublishing) return;

  const d = window.ensureStatusDraft();
  const txtEl = document.getElementById('status-text-input');
  const rawText = (txtEl ? txtEl.value : d.text || '').trim();
  const emojiSuffix = (d.emojis || []).join('');
  const text = [rawText, emojiSuffix].filter(Boolean).join(' ').slice(0, 180);
  d.text = rawText;

  if (d.mode === 'photo' && !d.img) {
    window.showToast('Lütfen galeriden veya kameradan bir fotoğraf seç.');
    return;
  }
  if (d.mode === 'text' && !text) {
    window.showToast('Lütfen durum metnini yaz.');
    return;
  }

  window.ui.statusPublishing = true;
  _hideActiveKeyboard();

  const me = window.getMe();
  const bg = window.STATUS_BG_PRESETS.find(b => b.id === d.bgId) || window.STATUS_BG_PRESETS[0];
  const now = Date.now();
  const story = {
    id: 'st_' + now,
    userId: me.id,
    mode: d.mode,
    img: d.mode === 'photo' ? d.img : '',
    text,
    color: bg.color,
    bgCss: bg.css,
    textColor: d.textColor,
    fontSize: d.fontSize,
    fontStyle: d.fontStyle,
    textX: d.textX,
    textY: d.textY,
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
  window.state.stories.unshift(story);
  window.saveState?.();
  window.resetStatusComposerState();
  window.closeModal();
  window.renderApp();
  window.showToast('✅ Durumun paylaşıldı!');
};

window.deleteOwnStory = function(storyId) {
  window.state.stories = (window.state.stories || []).filter(s => s.id !== storyId);
  window.saveState?.();
  window.closeModal();
  window.renderApp();
  window.showToast('🗑️ Durum silindi.');
};

window.isStoryStillActive = function(storyId) {
  const st = (window.state.stories || []).find(s => s.id === storyId);
  if (!st) return null;
  if (st.expiresAtMs && Date.now() >= st.expiresAtMs) return null;
  return st;
};

window.openStoryFromDmRef = function(storyId) {
  const st = window.isStoryStillActive(storyId);
  if (!st) {
    window.showToast('Bu durum artık mevcut değil');
    return;
  }
  window.openStory(st.id);
};

/* ─── Quick Emoji Reaction (INDEPENDENT from DM reply!) ─── */
window.sendStoryQuickReaction = function(storyId, emoji) {
  const st = (window.state.stories || []).find(s => s.id === storyId);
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

/* ─── Direct DM Reply from Status Viewer (uses EXISTING state.conversations!) ─── */
window.sendStoryDmReply = function(storyId, forcedText = null) {
  _ensureStatusUiFlags();
  const st = (window.state.stories || []).find(s => s.id === storyId);
  if (!st) { window.showToast('Bu durum artık mevcut değil'); return; }
  const me = window.getMe();
  if (st.userId === me.id) {
    window.showToast('Kendi durumuna yanıt gönderemezsin.');
    return;
  }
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

/* ─── DM Reply Card Renderer (used inside direct_chat) ─── */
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

/* ─── Composer Modal Renderer ─── */
window.renderNewStatusStudioModal = function() {
  _ensureStatusUiFlags();
  const d = window.ensureStatusDraft();
  const bg = window.STATUS_BG_PRESETS.find(b => b.id === d.bgId) || window.STATUS_BG_PRESETS[0];
  const font = window.STATUS_FONT_STYLES.find(f => f.id === d.fontStyle) || window.STATUS_FONT_STYLES[1];
  const canUndo = (window.ui.statusUndo || []).length > 0;
  const canRedo = (window.ui.statusRedo || []).length > 0;
  const previewText = [d.text || '', (d.emojis || []).join('')].filter(Boolean).join(' ');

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
        <button class="icon-btn" aria-label="Geri / Kapat" onclick="window.handleStatusBackNavigation()">${window.VEXONA_ICONS.close}</button>
      </div>
    </div>

    <div class="pill-tabs" style="margin:0;">
      <button class="pill-tab ${d.mode === 'photo' ? 'active' : ''}" onclick="window.updateStatusDraft({mode:'photo'})">🖼️ Fotoğraflı Durum</button>
      <button class="pill-tab ${d.mode === 'text' ? 'active' : ''}" onclick="window.updateStatusDraft({mode:'text'})">📝 Yazılı Durum</button>
    </div>

    <!-- Live Preview Canvas (Photo or Text) -->
    <div id="status-preview-box"
      ontouchmove="window.onStatusCanvasDrag(event)"
      onpointermove="if(event.buttons===1)window.onStatusCanvasDrag(event)"
      style="position:relative;width:100%;height:${d.crop === 'square' ? '240px' : '270px'};border-radius:16px;overflow:hidden;border:1px solid rgba(148,163,184,0.28);background:${bg.css};display:flex;align-items:center;justify-content:center;user-select:none;touch-action:none;">
      ${d.mode === 'photo' && d.img ? `
        <img src="${d.img}" alt="Durum önizleme" style="width:100%;height:100%;object-fit:${d.crop === 'contain' ? 'contain' : 'cover'};transform:scale(${d.zoom}) rotate(${d.rotate}deg);transition:transform 0.12s ease;pointer-events:none;" />
      ` : d.mode === 'photo' ? `
        <div style="text-align:center;color:#e2e8f0;font-size:12px;padding:16px;">Galeriden fotoğraf seç veya kamera ile çek<br/><span style="opacity:0.7;font-size:10.5px;">(Yalnızca fotoğraf — video yok)</span></div>
      ` : ''}
      ${previewText ? `
        <div id="status-overlay-label" style="position:absolute;left:${d.textX}%;top:${d.textY}%;transform:translate(-50%,-50%);color:${d.textColor};font-size:${d.fontSize}px;font-family:${font.family};font-weight:${font.weight};text-align:center;max-width:86%;padding:4px 10px;text-shadow:0 2px 10px rgba(0,0,0,0.72);cursor:grab;pointer-events:none;">
          ${window.esc(previewText)}
        </div>` : ''}
    </div>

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

    <!-- Quick Tool Bar: Sub-panels & Emoji Panel -->
    <div style="display:flex;gap:6px;flex-wrap:wrap;">
      ${d.mode === 'photo' && d.img ? `<button class="${window.ui.statusEditSubpanel === 'photo_edit' ? 'btn-primary' : 'btn-secondary'}" style="padding:6px 10px;font-size:11px;" onclick="window.toggleStatusSubpanel('photo_edit')">✂️ Kırp / Döndür</button>` : ''}
      <button class="${window.ui.statusEditSubpanel === 'style' ? 'btn-primary' : 'btn-secondary'}" style="padding:6px 10px;font-size:11px;" onclick="window.toggleStatusSubpanel('style')">Aa Yazı Stili</button>
      <button class="${window.ui.statusEmojiOpen ? 'btn-primary' : 'btn-secondary'}" style="padding:6px 10px;font-size:11px;" onclick="window.toggleStatusEmojiPanel()">😊 Emoji Seç</button>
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
          <input type="range" min="14" max="34" value="${d.fontSize}" style="width:82px;margin-left:auto;" title="Yazı boyutu" oninput="window.updateStatusDraft({fontSize:Number(this.value)},true)" />
        </div>
        <div style="display:flex;gap:5px;flex-wrap:wrap;">
          ${window.STATUS_FONT_STYLES.map(f => `<button class="${d.fontStyle === f.id ? 'btn-primary' : 'btn-secondary'}" style="padding:4px 8px;font-size:10.5px;" onclick="window.updateStatusDraft({fontStyle:'${f.id}'})">${f.label}</button>`).join('')}
        </div>
      </div>` : ''}

    ${window.ui.statusEmojiOpen ? `
      <div style="padding:9px;border-radius:12px;background:rgba(15,23,42,0.92);border:1px solid rgba(56,189,248,0.35);display:flex;flex-direction:column;gap:8px;">
        <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center;">
          ${window.STATUS_COMPOSER_EMOJIS.map(em => `<button class="reaction-pill" style="font-size:18px;padding:4px 7px;" onclick="window.stageStatusEmoji('${em}')">${em}</button>`).join('')}
        </div>
        ${(window.ui.statusPendingEmojis || []).length ? `
          <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
            <span style="font-size:10.5px;color:#94a3b8;">Seçili:</span>
            ${window.ui.statusPendingEmojis.map((em, i) => `
              <button style="background:rgba(56,189,248,0.18);border:1px solid rgba(56,189,248,0.35);border-radius:99px;padding:2px 7px;font-size:13px;color:#fff;" onclick="window.removePendingStatusEmoji(${i})" title="Kaldır">${em} ×</button>
            `).join('')}
            <button class="btn-primary" style="margin-left:auto;padding:4px 10px;font-size:11px;" onclick="window.applyPendingStatusEmojis()">Ekle</button>
          </div>` : ''}
      </div>` : ''}

    ${(d.emojis || []).length ? `
      <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
        <span style="font-size:10.5px;color:var(--text-muted);">Ekli emojiler:</span>
        ${d.emojis.map((em, i) => `
          <button style="background:rgba(168,85,247,0.18);border:1px solid rgba(168,85,247,0.38);border-radius:99px;padding:2px 7px;font-size:12.5px;color:#fff;" onclick="window.removeAppliedStatusEmoji(${i})" title="Bu emojiyi sil">${em} ×</button>
        `).join('')}
      </div>` : ''}

    <input id="status-text-input" type="text" maxlength="180" value="${window.SENTINEL.escAttr(d.text || '')}"
      placeholder="Fotoğraf veya durum yazısı ekle... (yazıyı sürükleyerek taşı)"
      onfocus="window.onStatusInputFocus()"
      onblur="window.onStatusInputBlur()"
      oninput="window.ensureStatusDraft().text=this.value;const l=document.getElementById('status-overlay-label');const ems=(window.ensureStatusDraft().emojis||[]).join('');if(l)l.textContent=[this.value,ems].filter(Boolean).join(' ');"
      style="width:100%;padding:8px 10px;border-radius:10px;background:rgba(15,23,42,0.85);border:1px solid var(--border-subtle);color:#fff;font-size:12px;" />

    <button class="btn-gold" ${window.ui.statusPublishing ? 'disabled' : ''} style="width:100%;padding:12px;font-size:13.5px;" onclick="window.submitEnhancedStatus()">
      ${window.ui.statusPublishing ? 'Paylaşılıyor...' : '🚀 Durumu Paylaş'}
    </button>
    ${discardDialogHtml}
  `;
};

/* ─── Full-Screen Status Viewer (Quick Emoji + Direct DM Reply + Draft Guard!) ─── */
window.renderEnhancedStoryViewer = function(storyId) {
  _ensureStatusUiFlags();
  const stories = window.state.stories || [];
  const idx = Math.max(0, stories.findIndex(s => s.id === storyId));
  const st = stories[idx];
  if (!st) return '';
  const me = window.getMe();
  st.seen = true;
  if (st.userId !== me.id) {
    st.viewers = st.viewers || [];
    if (!st.viewers.includes(me.id)) st.viewers.push(me.id);
  }
  const u = window.getUser(st.userId);
  const prev = stories[idx - 1];
  const next = stories[idx + 1];
  const isOwner = st.userId === me.id;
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

  return `
    <div class="lb-fullscreen${noAnim}" role="dialog" aria-modal="true" aria-label="Durum Görüntüleyici" style="background:${bgCss};display:flex;flex-direction:column;justify-content:space-between;padding:12px 14px 16px;">
      <!-- Top Progress + Owner Bar -->
      <div style="display:flex;flex-direction:column;gap:10px;z-index:2;">
        <div style="display:flex;gap:4px;">
          ${stories.map((item, i) => `<div style="flex:1;height:3px;border-radius:99px;background:rgba(255,255,255,0.26);overflow:hidden;"><div style="height:100%;width:${i <= idx ? '100%' : '0%'};background:#fff;"></div></div>`).join('')}
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div class="list-card-left" style="cursor:pointer;" onclick="window.openUserProfileModal('${u.id}')">
            ${window.renderUserAvatar(u, 38, true)}
            <div>
              <div style="font-weight:700;color:#fff;font-size:13.5px;">${window.esc(u.name)}</div>
              <div style="font-size:11px;color:#e2e8f0;">${window.esc(st.time || 'Şimdi')}</div>
            </div>
          </div>
          <div style="display:flex;gap:6px;">
            ${isOwner ? `<span class="badge-pill" style="font-size:10.5px;">👁 ${viewerCount}</span><button class="icon-btn" title="Durumu Sil" onclick="window.deleteOwnStory('${st.id}')">🗑️</button>` : ''}
            <button class="icon-btn" aria-label="Kapat" onclick="window.handleStatusBackNavigation()">${window.VEXONA_ICONS.close}</button>
          </div>
        </div>
      </div>

      <!-- Center Photo / Text Area with Tap Prev/Next -->
      <div style="position:relative;flex:1;min-height:0;display:flex;align-items:center;justify-content:center;overflow:hidden;margin:10px 0;border-radius:16px;">
        ${st.img ? `<img src="${st.img}" alt="Durum fotoğrafı" style="max-width:100%;max-height:100%;object-fit:${st.crop === 'contain' ? 'contain' : 'cover'};transform:scale(${st.zoom || 1}) rotate(${st.rotate || 0}deg);border-radius:14px;" />` : ''}
        ${st.text ? `
          <div style="position:${st.img ? 'absolute' : 'relative'};${st.img ? `left:${st.textX ?? 50}%;top:${st.textY ?? 50}%;transform:translate(-50%,-50%);` : ''}color:${st.textColor || '#fff'};font-size:${st.fontSize || 22}px;font-family:${font.family};font-weight:${font.weight};text-align:center;max-width:90%;padding:8px 14px;text-shadow:0 2px 12px rgba(0,0,0,0.75);line-height:1.35;">
            ${window.esc(st.text)}
          </div>` : ''}
        ${prev ? `<button aria-label="Önceki durum" onclick="window.openStory('${prev.id}')" style="position:absolute;left:0;top:0;bottom:0;width:24%;background:transparent;border:none;cursor:pointer;"></button>` : ''}
        ${next ? `<button aria-label="Sonraki durum" onclick="window.openStory('${next.id}')" style="position:absolute;right:0;top:0;bottom:0;width:24%;background:transparent;border:none;cursor:pointer;"></button>` : ''}
      </div>

      <!-- Bottom: Quick Emoji Reactions (PRESERVED!) + Direct DM Reply -->
      <div style="display:flex;flex-direction:column;gap:9px;z-index:2;">
        <div style="display:flex;justify-content:center;gap:10px;">
          ${window.STATUS_QUICK_EMOJIS.map(em => `<button class="story-rx-btn" onclick="window.sendStoryQuickReaction('${st.id}','${em}')">${em}</button>`).join('')}
        </div>

        ${!isOwner ? `
          ${window.ui.storyReplyEmojiOpen ? `
            <div style="display:flex;justify-content:center;gap:8px;padding:6px;border-radius:12px;background:rgba(15,23,42,0.75);">
              ${['😍','🙌','🥳','😎','🎮','⚽','✨','🤣'].map(em => `<button style="font-size:20px;background:none;border:none;cursor:pointer;" onclick="window.sendStoryDmReply('${st.id}','${em}')">${em}</button>`).join('')}
            </div>` : ''}
          <div style="display:flex;gap:6px;align-items:center;">
            <button class="icon-btn" title="Emoji Gönder" onclick="window.ui.storyReplyEmojiOpen=!window.ui.storyReplyEmojiOpen;window.renderOverlays();">😊</button>
            <input id="story-dm-reply-input" type="text" maxlength="500" value="${window.SENTINEL.escAttr(savedDraft)}"
              placeholder="Mesaj yaz (DM'e gider)..."
              onfocus="window.onStatusInputFocus()"
              onblur="window.onStatusInputBlur()"
              oninput="window.ui.storyReplyDrafts['${st.id}']=this.value;"
              onkeydown="if(event.key==='Enter')window.sendStoryDmReply('${st.id}')"
              style="flex:1;padding:10px 13px;border-radius:99px;background:rgba(15,23,42,0.78);border:1px solid rgba(255,255,255,0.28);color:#fff;font-size:12.5px;" />
            <button class="btn-primary" style="padding:9px 14px;border-radius:99px;font-size:12px;" onclick="window.sendStoryDmReply('${st.id}')">Gönder</button>
          </div>
        ` : `<div style="text-align:center;font-size:11.5px;color:#e2e8f0;opacity:0.85;">${viewerCount} kişi görüntüledi</div>`}

        <div class="grid-2" style="gap:8px;">
          <button class="btn-secondary" ${!prev ? 'disabled' : ''} onclick="window.openStory('${prev ? prev.id : st.id}')">← Önceki</button>
          <button class="btn-primary" ${!next ? 'onclick="window.handleStatusBackNavigation()"' : `onclick="window.openStory('${next.id}')"`}>${next ? 'Sonraki →' : 'Kapat'}</button>
        </div>
      </div>
      ${replyDiscardHtml}
    </div>`;
};
