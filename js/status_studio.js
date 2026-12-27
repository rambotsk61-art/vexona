/* LOBIYOGO — Gelişmiş Durum / Hikâye Stüdyosu (Fotoğraf & Yazı Tabanlı — Video Yok) */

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
  };
}

function _cloneDraft(d) {
  return JSON.parse(JSON.stringify(d));
}

window.ensureStatusDraft = function() {
  if (!window.ui.statusDraft) {
    window.ui.statusDraft = _defaultDraft('photo');
    window.ui.statusUndo = [];
    window.ui.statusRedo = [];
  }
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

window.openNewStatusStudio = function(mode = 'photo') {
  window.ui.statusDraft = _defaultDraft(mode);
  window.ui.statusUndo = [];
  window.ui.statusRedo = [];
  window.openModal('new_story');
};

window.updateStatusDraft = function(patch, skipHistory = false) {
  if (!skipHistory) window.pushStatusHistory();
  Object.assign(window.ensureStatusDraft(), patch);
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

window.appendStatusEmoji = function(em) {
  window.pushStatusHistory();
  const d = window.ensureStatusDraft();
  d.text = (d.text || '') + em;
  const el = document.getElementById('status-text-input');
  if (el) el.value = d.text;
  window.renderOverlays();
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
  const d = window.ensureStatusDraft();
  const txtEl = document.getElementById('status-text-input');
  const text = (txtEl ? txtEl.value : d.text || '').trim().slice(0, 180);
  d.text = text;

  if (d.mode === 'photo' && !d.img) {
    window.showToast('Lütfen galeriden veya kameradan bir fotoğraf seç.');
    return;
  }
  if (d.mode === 'text' && !text) {
    window.showToast('Lütfen durum metnini yaz.');
    return;
  }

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
  window.ui.statusDraft = null;
  window.ui.statusUndo = [];
  window.ui.statusRedo = [];
  window.saveState?.();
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
  const txt = (forcedText !== null ? String(forcedText) : (inp?.value || '')).trim();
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
  window.ui.storyReplyEmojiOpen = false;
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
  const d = window.ensureStatusDraft();
  const bg = window.STATUS_BG_PRESETS.find(b => b.id === d.bgId) || window.STATUS_BG_PRESETS[0];
  const font = window.STATUS_FONT_STYLES.find(f => f.id === d.fontStyle) || window.STATUS_FONT_STYLES[1];
  const canUndo = (window.ui.statusUndo || []).length > 0;
  const canRedo = (window.ui.statusRedo || []).length > 0;

  return `
    <div class="sheet-header">
      <div class="sheet-title">✨ Durum Oluştur</div>
      <div style="display:flex;gap:5px;">
        <button class="btn-secondary" ${!canUndo ? 'disabled' : ''} style="padding:5px 8px;font-size:12px;" title="Geri Al" onclick="window.undoStatusEdit()">↶</button>
        <button class="btn-secondary" ${!canRedo ? 'disabled' : ''} style="padding:5px 8px;font-size:12px;" title="Yinele" onclick="window.redoStatusEdit()">↷</button>
        <button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button>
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
      style="position:relative;width:100%;height:${d.crop === 'square' ? '260px' : '290px'};border-radius:16px;overflow:hidden;border:1px solid rgba(148,163,184,0.28);background:${bg.css};display:flex;align-items:center;justify-content:center;user-select:none;touch-action:none;">
      ${d.mode === 'photo' && d.img ? `
        <img src="${d.img}" alt="Durum önizleme" style="width:100%;height:100%;object-fit:${d.crop === 'contain' ? 'contain' : 'cover'};transform:scale(${d.zoom}) rotate(${d.rotate}deg);transition:transform 0.12s ease;pointer-events:none;" />
      ` : d.mode === 'photo' ? `
        <div style="text-align:center;color:#e2e8f0;font-size:12px;padding:16px;">Galeriden fotoğraf seç veya kamera ile çek<br/><span style="opacity:0.7;font-size:10.5px;">(Yalnızca fotoğraf — video yok)</span></div>
      ` : ''}
      ${d.text ? `
        <div id="status-overlay-label" style="position:absolute;left:${d.textX}%;top:${d.textY}%;transform:translate(-50%,-50%);color:${d.textColor};font-size:${d.fontSize}px;font-family:${font.family};font-weight:${font.weight};text-align:center;max-width:86%;padding:4px 10px;text-shadow:0 2px 10px rgba(0,0,0,0.72);cursor:grab;pointer-events:none;">
          ${window.esc(d.text)}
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
      ${d.img ? `
        <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;">
          <button class="btn-secondary" style="padding:5px 8px;font-size:10.5px;" onclick="window.updateStatusDraft({crop:'cover'})">Dolu</button>
          <button class="btn-secondary" style="padding:5px 8px;font-size:10.5px;" onclick="window.updateStatusDraft({crop:'square'})">Kare</button>
          <button class="btn-secondary" style="padding:5px 8px;font-size:10.5px;" onclick="window.updateStatusDraft({crop:'contain'})">Sığdır</button>
          <button class="btn-secondary" style="padding:5px 8px;font-size:10.5px;" onclick="window.updateStatusDraft({rotate:(window.ensureStatusDraft().rotate-90)%360})">↺</button>
          <button class="btn-secondary" style="padding:5px 8px;font-size:10.5px;" onclick="window.updateStatusDraft({rotate:(window.ensureStatusDraft().rotate+90)%360})">↻</button>
          <button class="btn-secondary" style="padding:5px 8px;font-size:10.5px;color:#fda4af;margin-left:auto;" onclick="window.updateStatusDraft({img:''})">Kaldır</button>
        </div>
        <div style="display:flex;align-items:center;gap:8px;font-size:11px;color:var(--text-secondary);">
          <span>Yakınlaştır</span>
          <input type="range" min="1" max="2.4" step="0.1" value="${d.zoom}" style="flex:1;" oninput="window.updateStatusDraft({zoom:Number(this.value)},true)" />
          <span>${d.zoom.toFixed(1)}x</span>
        </div>
      ` : ''}
    ` : `
      <div style="display:flex;gap:6px;overflow-x:auto;padding-bottom:2px;">
        ${window.STATUS_BG_PRESETS.map(p => `
          <button onclick="window.updateStatusDraft({bgId:'${p.id}'})" title="${p.label}"
            style="width:32px;height:32px;border-radius:50%;flex-shrink:0;background:${p.css};border:2px solid ${d.bgId === p.id ? '#fff' : 'rgba(255,255,255,0.22)'};cursor:pointer;"></button>
        `).join('')}
      </div>
    `}

    <input id="status-text-input" type="text" maxlength="180" value="${window.SENTINEL.escAttr(d.text || '')}"
      placeholder="Fotoğraf veya durum yazısı ekle... (yazıyı sürükleyerek taşı)"
      oninput="window.ensureStatusDraft().text=this.value;const l=document.getElementById('status-overlay-label');if(l)l.textContent=this.value;"
      style="width:100%;padding:8px 10px;border-radius:10px;background:rgba(15,23,42,0.85);border:1px solid var(--border-subtle);color:#fff;font-size:12px;" />

    <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
      ${window.STATUS_TEXT_COLORS.map(c => `<button onclick="window.updateStatusDraft({textColor:'${c}'})" style="width:20px;height:20px;border-radius:50%;background:${c};border:2px solid ${d.textColor === c ? '#38bdf8' : 'rgba(255,255,255,0.3)'};cursor:pointer;"></button>`).join('')}
      <input type="range" min="14" max="34" value="${d.fontSize}" style="width:82px;margin-left:auto;" title="Yazı boyutu" oninput="window.updateStatusDraft({fontSize:Number(this.value)},true)" />
    </div>

    <div style="display:flex;gap:5px;flex-wrap:wrap;">
      ${window.STATUS_FONT_STYLES.map(f => `<button class="${d.fontStyle === f.id ? 'btn-primary' : 'btn-secondary'}" style="padding:4px 8px;font-size:10.5px;" onclick="window.updateStatusDraft({fontStyle:'${f.id}'})">${f.label}</button>`).join('')}
      ${['🔥','❤️','😂','✨','🎮','⚽'].map(em => `<button class="reaction-pill" style="padding:3px 6px;font-size:12px;" onclick="window.appendStatusEmoji('${em}')">${em}</button>`).join('')}
    </div>

    <button class="btn-gold" style="width:100%;padding:12px;font-size:13.5px;" onclick="window.submitEnhancedStatus()">🚀 Durumu Paylaş</button>
  `;
};

/* ─── Full-Screen Status Viewer (Quick Emoji + Direct DM Reply!) ─── */
window.renderEnhancedStoryViewer = function(storyId) {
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

  return `
    <div class="lb-fullscreen${noAnim}" role="dialog" aria-modal="true" aria-label="Durum Görüntüleyici" style="background:${bgCss};display:flex;flex-direction:column;justify-content:space-between;padding:12px 14px 16px;">
      <!-- Top Progress + Owner Bar -->
      <div style="display:flex;flex-direction:column;gap:10px;z-index:2;">
        <div style="display:flex;gap:4px;">
          ${stories.map((item, i) => `<div style="flex:1;height:3px;border-radius:99px;background:rgba(255,255,255,0.26);overflow:hidden;"><div style="height:100%;width:${i < idx ? '100%' : i === idx ? '100%' : '0%'};background:#fff;"></div></div>`).join('')}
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
            <button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button>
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
            <input id="story-dm-reply-input" type="text" maxlength="500" placeholder="Mesaj yaz (DM'e gider)..."
              onkeydown="if(event.key==='Enter')window.sendStoryDmReply('${st.id}')"
              style="flex:1;padding:10px 13px;border-radius:99px;background:rgba(15,23,42,0.78);border:1px solid rgba(255,255,255,0.28);color:#fff;font-size:12.5px;" />
            <button class="btn-primary" style="padding:9px 14px;border-radius:99px;font-size:12px;" onclick="window.sendStoryDmReply('${st.id}')">Gönder</button>
          </div>
        ` : `<div style="text-align:center;font-size:11.5px;color:#e2e8f0;opacity:0.85;">${viewerCount} kişi görüntüledi</div>`}

        <div class="grid-2" style="gap:8px;">
          <button class="btn-secondary" ${!prev ? 'disabled' : ''} onclick="window.openStory('${prev ? prev.id : st.id}')">← Önceki</button>
          <button class="btn-primary" ${!next ? 'onclick="window.closeModal()"' : `onclick="window.openStory('${next.id}')"`}>${next ? 'Sonraki →' : 'Kapat'}</button>
        </div>
      </div>
    </div>`;
};
