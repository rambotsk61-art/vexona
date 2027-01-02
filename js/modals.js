/* Overlays, Voice Chat Room, Modals, Auth Screen, Game Exchange & Admin Panel */

window.renderOverlays = function() {
  const root = document.getElementById('overlay-root');
  if (!root) return;

  const activeEl = document.activeElement;
  const focusedId = activeEl && root.contains(activeEl) ? activeEl.id : '';
  const focusedVal = (focusedId && typeof activeEl.value === 'string') ? activeEl.value : null;
  const selStart = (focusedId && typeof activeEl.selectionStart === 'number') ? activeEl.selectionStart : null;
  const selEnd = (focusedId && typeof activeEl.selectionEnd === 'number') ? activeEl.selectionEnd : null;

  const nextRoomId = window.ui.activeRoomId || '';
  const nextModalKey = window.ui.modal
    ? `${window.ui.modal.type}:${typeof window.ui.modal.payload === 'string' ? window.ui.modal.payload : JSON.stringify(window.ui.modal.payload || '')}`
    : '';
  const sameRoom = Boolean(nextRoomId && nextRoomId === window.ui._lastRoomId);
  const sameModal = Boolean(nextModalKey && nextModalKey === window.ui._lastModalKey);
  const prevHadSheet = Boolean(root.querySelector('.modal-sheet, .lb-fullscreen'));

  const prevSheet = root.querySelector('.modal-sheet');
  const prevSheetScroll = (sameModal && prevSheet) ? prevSheet.scrollTop : 0;
  const prevBgGrid = document.getElementById('room-bg-grid');
  const prevBgGridScroll = (sameModal && prevBgGrid) ? prevBgGrid.scrollTop : 0;
  const prevBgTabs = document.getElementById('room-bg-tabs');
  const prevBgTabsScroll = (sameModal && prevBgTabs) ? prevBgTabs.scrollLeft : 0;
  const prevDiscoverTabs = document.getElementById('discover-cat-tabs');
  const prevDiscoverTabsScroll = (sameModal && prevDiscoverTabs) ? prevDiscoverTabs.scrollLeft : 0;
  const prevGiftGrid = document.getElementById('gift-picker-grid');
  const prevGiftGridScroll = (sameModal && prevGiftGrid) ? prevGiftGrid.scrollTop : 0;
  const prevDmGiftGrid = document.getElementById('dm-gift-grid');
  const prevDmGiftGridScroll = (sameModal && prevDmGiftGrid) ? prevDmGiftGrid.scrollTop : 0;

  window.ui._renderNoAnimRoom = sameRoom;
  window.ui._renderNoAnimModal = sameModal || (Boolean(nextModalKey) && prevHadSheet);

  // Preserve room chat scroll position across re-renders (only auto-scroll if already at bottom)
  const prevChatScrollEl = document.getElementById('room-chat-scroll');
  const prevChatScrollTop = (sameRoom && prevChatScrollEl) ? prevChatScrollEl.scrollTop : 0;
  const wasChatAtBottom = (!sameRoom || !prevChatScrollEl)
    ? true
    : (prevChatScrollEl.scrollHeight - prevChatScrollEl.scrollTop - prevChatScrollEl.clientHeight <= 24);
  const activeRoomObj = nextRoomId ? (window.state.rooms || []).find(r => r.id === nextRoomId) : null;
  const nextMsgCount = activeRoomObj && Array.isArray(activeRoomObj.messages) ? activeRoomObj.messages.length : 0;
  const prevMsgCount = sameRoom ? (window.ui._lastRoomMsgCount || 0) : 0;
  const gotNewRoomMsg = sameRoom && nextMsgCount > prevMsgCount;

  // Ensure isolated persistent layers so modal actions don't wipe room DOM & vice versa
  let roomLayer = document.getElementById('overlay-room-layer');
  let modalLayer = document.getElementById('overlay-modal-layer');
  let fxLayer = document.getElementById('overlay-fx-layer');
  let authLayer = document.getElementById('overlay-auth-layer');
  if (!roomLayer || !modalLayer || !fxLayer || !authLayer) {
    root.innerHTML = `<div id="overlay-room-layer"></div><div id="overlay-modal-layer"></div><div id="overlay-fx-layer"></div><div id="overlay-auth-layer"></div>`;
    roomLayer = document.getElementById('overlay-room-layer');
    modalLayer = document.getElementById('overlay-modal-layer');
    fxLayer = document.getElementById('overlay-fx-layer');
    authLayer = document.getElementById('overlay-auth-layer');
  }

  const roomHtml = window.ui.activeRoomId ? window.renderVoiceRoomOverlay(window.ui.activeRoomId) : '';
  const modalHtml = window.ui.modal ? window.renderActiveModal(window.ui.modal) : '';
  let fxHtml = '';
  if (window.ui.giftAnim) {
    const ga = window.ui.giftAnim;
    const fxClass = `fx-${String(ga.gift.id || 'g_rose').replace(/^g_/, '')}`;
    fxHtml = `<div class="gift-stage-anim ${fxClass}">
      <div class="gift-ring"></div>
      <div class="gift-burst">
        <div class="gift-particles"><span>✨</span><span>⭐</span><span>💫</span><span>✦</span></div>
        <div style="font-family:var(--font-display);font-size:17px;font-weight:800;color:#f8fafc;text-align:center;"><b>${window.esc(ga.fromName)}</b> <span style="color:#fde68a;">→</span> <b>${window.esc(ga.toName)}</b></div>
        <div class="gift-hero-icon">${typeof window.renderGiftIcon === 'function' ? window.renderGiftIcon(ga.gift, 92) : ga.gift.icon}</div>
        <div style="font-family:var(--font-display);font-size:16px;font-weight:800;color:#fef3c7;">${window.esc(ga.gift.name)}!</div>
      </div>
    </div>`;
  }
  const authHtml = !window.state.authenticated ? window.renderAuthOverlay() : '';

  // Only replace each layer's DOM if its HTML actually changed (prevents flashing/flicker)
  if (roomLayer.dataset.lastHtml !== roomHtml) {
    roomLayer.innerHTML = roomHtml;
    roomLayer.dataset.lastHtml = roomHtml;
  }
  if (modalLayer.dataset.lastHtml !== modalHtml) {
    modalLayer.innerHTML = modalHtml;
    modalLayer.dataset.lastHtml = modalHtml;
  }
  if (fxLayer.dataset.lastHtml !== fxHtml) {
    fxLayer.innerHTML = fxHtml;
    fxLayer.dataset.lastHtml = fxHtml;
  }
  if (authLayer.dataset.lastHtml !== authHtml) {
    authLayer.innerHTML = authHtml;
    authLayer.dataset.lastHtml = authHtml;
  }

  window.ui._lastRoomId = nextRoomId;
  window.ui._lastModalKey = nextModalKey;
  window.ui._lastRoomMsgCount = nextMsgCount;

  const nextChatScrollEl = document.getElementById('room-chat-scroll');
  if (nextChatScrollEl) {
    if (!sameRoom || (wasChatAtBottom && gotNewRoomMsg) || (wasChatAtBottom && !prevChatScrollEl)) {
      nextChatScrollEl.scrollTop = nextChatScrollEl.scrollHeight;
    } else if (sameRoom && wasChatAtBottom) {
      nextChatScrollEl.scrollTop = nextChatScrollEl.scrollHeight;
    } else {
      nextChatScrollEl.scrollTop = prevChatScrollTop;
    }
  }

  if (sameModal) {
    const nextSheet = modalLayer.querySelector('.modal-sheet');
    if (nextSheet && prevSheetScroll > 0) nextSheet.scrollTop = prevSheetScroll;
    const nextBgGrid = document.getElementById('room-bg-grid');
    if (nextBgGrid && prevBgGridScroll > 0) nextBgGrid.scrollTop = prevBgGridScroll;
    const nextBgTabs = document.getElementById('room-bg-tabs');
    if (nextBgTabs && prevBgTabsScroll > 0) nextBgTabs.scrollLeft = prevBgTabsScroll;
    const nextDiscoverTabs = document.getElementById('discover-cat-tabs');
    if (nextDiscoverTabs && prevDiscoverTabsScroll > 0) nextDiscoverTabs.scrollLeft = prevDiscoverTabsScroll;
    const nextGiftGrid = document.getElementById('gift-picker-grid');
    if (nextGiftGrid && prevGiftGridScroll > 0) nextGiftGrid.scrollTop = prevGiftGridScroll;
    const nextDmGiftGrid = document.getElementById('dm-gift-grid');
    if (nextDmGiftGrid && prevDmGiftGridScroll > 0) nextDmGiftGrid.scrollTop = prevDmGiftGridScroll;
  }

  if (focusedId) {
    const restored = document.getElementById(focusedId);
    if (restored) {
      if (focusedVal !== null && restored.value !== focusedVal) restored.value = focusedVal;
      try { restored.focus({ preventScroll: true }); } catch { try { restored.focus(); } catch {} }
      if (selStart !== null && typeof restored.setSelectionRange === 'function') {
        try { restored.setSelectionRange(selStart, selEnd ?? selStart); } catch {}
      }
    }
  }

  const dmBox = document.getElementById('dm-scroll');
  if (dmBox) dmBox.scrollTop = dmBox.scrollHeight;
};

window.renderVoiceRoomOverlay = function(roomId) {
  const room = window.state.rooms.find(r => r.id === roomId);
  if (!room) return '';
  const me = window.getMe();
  const cat = window.getCat(room.categoryId);
  const mySeatIdx = room.seats.findIndex(s => s && s.userId === me.id);
  const mySeat = mySeatIdx >= 0 ? room.seats[mySeatIdx] : null;
  const isOwner = room.ownerId === me.id;
  const isMod = (room.modIds || []).includes(me.id);
  const seatedCount = room.seats.filter(Boolean).length;
  const lockedSeats = room.lockedSeats || [];
  const effect = room.effect || 'none';
  const trackList = window.VEXONA_PROFILE_TRACKS || [];
  const track = trackList.find(t => t.id === (room.musicTrack || 'lofi_night')) || { id: 'lofi_night', name: 'Gece Lo-Fi Beats', icon: '🌙' };
  const vol = typeof room.musicVolume === 'number' ? room.musicVolume : 60;

  const designCls = typeof window.getRoomDesignThemeClasses === 'function' ? window.getRoomDesignThemeClasses(room) : '';
  return `
  <div class="voice-room-overlay room-fx-${window.esc(effect)}${designCls ? ' ' + designCls : ''}${window.ui._renderNoAnimRoom ? ' no-anim' : ''}">
    <div class="voice-room-bg${room.customBg ? ' has-custom-bg' : ''}">${room.customBg && room.cover ? `<img src="${room.cover}" alt="" />` : ''}</div>
    <div class="room-fx-layer" aria-hidden="true"></div>
    <header class="voice-room-header">
      <div style="display:flex;align-items:center;gap:9px;min-width:0;">
        <button class="icon-btn" onclick="window.leaveVoiceRoom()" title="Odadan Ayrıl">←</button>
        <div style="min-width:0;">
          <div style="font-family:var(--font-display);font-size:15px;font-weight:700;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
            ${room.locked ? '🔒 ' : ''}${window.esc(room.name)}
          </div>
          <div style="font-size:11px;color:var(--text-secondary);">
            ${cat.emoji} ${window.esc(cat.name)} • 👥 ${seatedCount}/${room.maxUsers} ${room.autoMatch ? '• Eşleşme Açık' : ''}
          </div>
        </div>
      </div>
      <div style="display:flex;gap:6px;flex-shrink:0;">
        ${isOwner ? `<button class="icon-btn" onclick="window.openModal('room_admin','${room.id}')" title="Oda Sahibi Paneli">⚙️</button>` : ''}
      </div>
    </header>
    ${window.GROWTH && typeof window.GROWTH.renderRoomEntryBannerHtml === 'function' ? window.GROWTH.renderRoomEntryBannerHtml(room.id) : ''}
    ${(() => {
      const pkVisible = window.PK_BATTLE && typeof window.PK_BATTLE.hasVisiblePk === 'function' && window.PK_BATTLE.hasVisiblePk(room);
      if (pkVisible && typeof window.PK_BATTLE.ensureTickLoop === 'function') window.PK_BATTLE.ensureTickLoop();
      const renderOneSeat = (seat, idx) => {
        const isLockedSeat = lockedSeats.includes(idx);
        if (!seat) {
          return `
          <div class="seat-slot" data-seat-idx="${idx}" onclick="window.clickSeat('${room.id}', ${idx})">
            <div class="seat-circle ${isLockedSeat ? 'seat-locked' : ''}"><span class="seat-plus">${isLockedSeat ? '🔒' : '+'}</span></div>
            <div class="seat-label" style="color:${isLockedSeat ? '#fca5a5' : 'var(--text-muted)'};">${isLockedSeat ? 'Kilitli' : 'Koltuk ' + (idx + 1)}</div>
          </div>`;
        }
        const u = window.getUser(seat.userId);
        const ownerTag = room.ownerId === u.id ? '<span class="seat-role-dot">SAHİP</span>' : (room.modIds || []).includes(u.id) ? '<span class="seat-role-dot mod">MOD</span>' : '';
        return `
        <div class="seat-slot" data-seat-idx="${idx}" onclick="window.clickSeat('${room.id}', ${idx})">
          <div class="seat-circle occupied">
            ${window.renderUserAvatar(u, pkVisible ? 32 : 38, false)}
            ${ownerTag}
          </div>
          <div class="seat-label">${window.esc(u.name)}</div>
        </div>`;
      };

      const rulesRow = `
      <div style="position:relative;z-index:2;padding:6px 14px 0;display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11.5px;color:#cbd5f5;">
        <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">📜 ${window.esc(room.rules)}</span>
        ${room.roomCode ? `<button type="button" onclick="window.copyRoomCode('${window.esc(room.roomCode)}')" title="Oda ID Kopyala" style="flex-shrink:0;display:inline-flex;align-items:center;gap:2px;padding:1.5px 5px;border-radius:99px;background:rgba(34,211,238,0.16);border:1px solid rgba(34,211,238,0.45);color:#67e8f9;font-size:6.5px;font-weight:800;letter-spacing:0.02em;line-height:1.2;cursor:pointer;">ID: ${window.esc(room.roomCode)} <span>📋</span></button>` : ''}
      </div>`;

      if (pkVisible) {
        const half = Math.ceil(room.seats.length / 2);
        const leftSeats = room.seats.slice(0, half).map((s, i) => renderOneSeat(s, i)).join('');
        const rightSeats = room.seats.slice(half).map((s, i) => renderOneSeat(s, half + i)).join('');
        return `${rulesRow}
        <div class="seats-pk-wrapper">
          <div class="pk-seat-col">${leftSeats}</div>
          ${window.PK_BATTLE.renderPanelHtml(room)}
          <div class="pk-seat-col">${rightSeats}</div>
        </div>`;
      }

      return `${rulesRow}
      <!-- Circular Seats Stage -->
      <div class="seats-stage" style="--seat-rows:${Math.max(2, Math.ceil((room.maxUsers || room.seats.length) / 2))};">
        ${room.seats.map((seat, idx) => renderOneSeat(seat, idx)).join('')}
      </div>`;
    })()}

    ${(() => {
      const seatedIds = new Set(room.seats.filter(Boolean).map(s => s.userId));
      const audience = (room.audienceIds || []).filter(uid => !seatedIds.has(uid));
      const uniqueAud = [...new Set(audience)];
      if (!uniqueAud.length) return '';
      return `
      <div class="room-audience-bar" aria-label="İzleyiciler">
        <span class="audience-count">👀 ${uniqueAud.length}</span>
        <div class="audience-list">
          ${uniqueAud.map(uid => {
            const au = window.getUser(uid);
            const canKick = isOwner && au && au.id !== me.id;
            return `<span class="audience-chip">
              <button class="audience-item" onclick="window.openFullUserProfile('${au.id}')" title="${window.esc(au.name)}">
                ${window.renderUserAvatar(au, 24, false)}
                <span>${window.esc(au.name)}</span>
              </button>
              ${canKick ? `<button type="button" class="audience-kick-btn" onclick="event.stopPropagation();window.openKickAudienceConfirm('${window.SENTINEL.escAttr(room.id)}','${window.SENTINEL.escAttr(au.id)}')" title="${window.esc(au.name)} kullanıcısını odadan at" aria-label="${window.esc(au.name)} kullanıcısını odadan at">✕</button>` : ''}
            </span>`;
          }).join('')}
        </div>
      </div>`;
    })()}

    <!-- Framed Compact Mini Text Chat -->
    <div class="room-chat-frame">
      <div class="room-chat-area" id="room-chat-scroll">
        ${room.messages.filter(m => m && m.type !== 'voice').map(m => {
          if (m.type === 'system') return `<div class="chat-bubble system">${window.esc(m.text)}</div>`;
          const sNum = Number(m.seatNum) > 0 ? Number(m.seatNum) : 0;
          const seatTag = sNum ? `<span class="chat-seat-num" title="Koltuk ${sNum}">${sNum}</span>` : '';
          if (m.type === 'gift') return `<div class="chat-bubble system">🎁 ${seatTag}<b>${window.esc(m.author)}</b> ${window.esc(m.text)}</div>`;
          return `<div class="chat-bubble">${seatTag}<span class="chat-author">${window.esc(m.author)}</span>${window.esc(m.text)}</div>`;
        }).join('')}
      </div>
    </div>

    ${window.ui.emojiPickerOpen ? `
      <div style="position:relative;z-index:3;display:flex;align-items:center;justify-content:space-around;padding:7px 10px;background:rgba(14,18,38,0.96);border-top:1px solid var(--border-subtle);">
        ${['🔥','🎉','👏','💜','⚡','😂','👑','🚀','💎'].map(em => `<button style="font-size:20px;padding:3px 6px;" onclick="window.sendRoomEmoji('${room.id}','${em}')">${em}</button>`).join('')}
      </div>
    ` : ''}

    <!-- Fixed Bottom Message Controls Bar -->
    ${(() => {
      const _roomDraft = (window.ui._roomChatDraftByRoom && window.ui._roomChatDraftByRoom[room.id]) || '';
      const _safeDraft = window.SENTINEL ? window.SENTINEL.escAttr(_roomDraft) : window.esc(_roomDraft);
      const _hasDraft = _roomDraft.trim().length > 0;
      return `
    <div id="room-controls-bar" class="room-controls-bar${_hasDraft ? ' typing-active' : ''}">
      ${mySeat ? `<button class="icon-btn room-ctrl-hide-on-type" onclick="window.standUpSeat('${room.id}')" title="Koltuktan Kalk">⬇️</button>` : ''}
      <input id="room-chat-input" class="room-chat-input" type="text" value="${_safeDraft}" placeholder="Mesaj yaz..." onfocus="window.syncRoomInputTypingState&&window.syncRoomInputTypingState(true)" oninput="window.syncRoomInputTypingState&&window.syncRoomInputTypingState(true)" onblur="window.syncRoomInputTypingState&&window.syncRoomInputTypingState(false)" onkeydown="if(event.key==='Enter')window.sendRoomMessage('${room.id}')" />
      <button class="icon-btn room-ctrl-hide-on-type" style="background:rgba(167,139,250,0.22);color:#e9d5ff;" onclick="window.rollRoomDice('${room.id}')" title="Zar At" aria-label="Zar At">🎲</button>
      <button class="icon-btn room-ctrl-hide-on-type" style="background:rgba(245,158,11,0.2);color:#fde68a;" onclick="window.openSendGiftModal('g_rose','${room.id}')" title="Hediye Gönder">${window.VEXONA_ICONS.gift}</button>
      <button class="icon-btn room-send-btn" style="background:var(--grad-brand);color:#fff;" onmousedown="event.preventDefault()" onclick="window.sendRoomMessage('${room.id}')" title="Gönder">${window.VEXONA_ICONS.send}</button>
    </div>`;
    })()}
  </div>`;
};

window.renderActiveModal = function(modal) {
  const { type, payload } = modal;
  let body = '';

  if (type === 'category_action') {
    const cat = window.getCat(payload);
    const matchingRooms = window.state.rooms.filter(r => r.categoryId === cat.id);
    body = `
      <div class="sheet-header"><div class="sheet-title">${cat.emoji} ${window.esc(cat.name)}</div><button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
      <div style="border-radius:16px;overflow:hidden;height:110px;position:relative;">
        <img src="${cat.img}" style="width:100%;height:100%;object-fit:cover;" alt="" />
        <div class="cat-overlay"></div>
        <div style="position:absolute;bottom:10px;left:12px;color:#fff;font-size:12px;font-weight:600;">${window.esc(cat.sub)}</div>
      </div>
      <div class="grid-2">
        <button class="btn-primary" style="padding:12px;" onclick="window.openModal('create_room','${cat.id}')">➕ ODA AÇ</button>
        <button class="btn-gold" style="padding:12px;" onclick="window.autoMatchRoom('${cat.id}')">⚡ EŞLEŞ</button>
      </div>
      <div style="display:flex;gap:6px;align-items:center;">
        <input id="cat-room-code-input" type="text" maxlength="16" placeholder="ODA ID ile katıl (örn: ${(window.ROOM_CATEGORY_PREFIXES && window.ROOM_CATEGORY_PREFIXES[cat.id]) || 'BR'}-8K29X5)" style="flex:1;padding:9px 11px;border-radius:12px;background:rgba(15,23,42,0.85);border:1px solid rgba(148,163,255,0.28);color:#fff;font-size:12px;text-transform:uppercase;letter-spacing:0.04em;" />
        <button class="btn-primary" style="padding:9px 13px;font-size:12px;white-space:nowrap;" onclick="window.joinRoomByCode('${cat.id}','cat-room-code-input')">ID ile Gir</button>
      </div>
      ${matchingRooms.length ? `
        <div style="font-size:12px;font-weight:700;color:var(--text-secondary);">Bu Kategorideki Odalar</div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${matchingRooms.map(r => `<div class="list-card" style="cursor:pointer;" onclick="window.closeModal();window.joinVoiceRoom('${r.id}')"><div><div class="list-card-title">${window.esc(r.name)}</div><div class="list-card-sub">${r.roomCode ? `<span style="color:#67e8f9;font-weight:700;">${window.esc(r.roomCode)}</span> • ` : ''}${r.seats.filter(Boolean).length}/${r.maxUsers} kişi</div></div><span style="color:var(--accent-cyan);font-weight:700;">Katıl →</span></div>`).join('')}
        </div>` : `<div class="list-card"><span style="font-size:12px;color:var(--text-secondary);">Bu kategoride henüz oda yok. İlk odayı sen açabilirsin!</span></div>`}
    `;
  } else if (type === 'my_rooms') {
    const me = window.getMe();
    const filter = window.ui.myRoomsFilter || 'all';
    const allRooms = window.state.rooms || [];
    const myRooms = allRooms.filter(r => r && r.ownerId === me.id);
    const isOcc = r => window.isRoomOccupied ? window.isRoomOccupied(r) : ((r.seats || []).some(Boolean) || (r.audienceIds || []).length > 0);
    const followingIds = Array.isArray(me.followingIds) ? me.followingIds : [];
    const otherRooms = allRooms.filter(r => r && r.ownerId !== me.id && followingIds.includes(r.ownerId) && isOcc(r));
    const filterFn = r => filter === 'active' ? isOcc(r) : filter === 'empty' ? !isOcc(r) : true;
    const renderRoomItem = (r, canDelete) => {
      const occ = isOcc(r);
      const count = ((r.seats || []).filter(Boolean).length) + ((r.audienceIds || []).length);
      let statusTxt = occ ? `🟢 Aktif (${count} kişi)` : '⚪ Boş';
      if (!occ && typeof r.emptySince === 'number') {
        const hrsLeft = Math.max(0, Math.ceil(((24 * 60 * 60 * 1000) - (Date.now() - r.emptySince)) / (60 * 60 * 1000)));
        statusTxt = `⚪ Boş • ${hrsLeft}s içinde silinir`;
      }
      return `
      <div class="list-card" style="gap:8px;align-items:center;">
        <div class="list-card-left" style="min-width:0;cursor:pointer;" onclick="window.closeModal();window.joinVoiceRoom('${r.id}')">
          <img src="${r.cover}" alt="" style="width:42px;height:42px;border-radius:10px;object-fit:cover;flex-shrink:0;" />
          <div style="min-width:0;">
            <div class="list-card-title" style="font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${window.esc(r.name)}</div>
            <div class="list-card-sub" style="font-size:10.5px;">${statusTxt}</div>
          </div>
        </div>
        <div style="display:flex;gap:5px;flex-shrink:0;">
          <button class="btn-primary" style="padding:5px 9px;font-size:10.5px;" onclick="window.closeModal();window.joinVoiceRoom('${r.id}')">Git</button>
          ${canDelete ? `<button class="btn-secondary" style="padding:5px 8px;font-size:10.5px;color:#fda4af;border-color:rgba(244,63,94,0.45);" onclick="window.requestDeleteOwnRoom('${r.id}')">Sil</button>` : ''}
        </div>
      </div>`;
    };
    const shownMine = myRooms.filter(filterFn);
    const shownOthers = otherRooms.filter(filterFn);
    const noAnim = window.ui._renderNoAnimModal ? ' no-anim' : '';
    return `
    <div class="lb-fullscreen${noAnim}" role="dialog" aria-modal="true" aria-label="Odalarımı Yönet">
      <div class="lb-fs-body">
        <div class="sheet-header">
          <div class="sheet-title">💬 Oda Yönetimi (${myRooms.length}/4)</div>
          <button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button>
        </div>
        ${window.GROWTH && typeof window.GROWTH.renderCreatorEconomyCard === 'function' ? window.GROWTH.renderCreatorEconomyCard() : ''}
        <div class="exchange-disclaimer" style="font-size:11px;">
          Her kullanıcı en fazla 4 oda açabilir. Odanı kapattığında yeni oda açabilirsin. Boş kalan odalar 24 saat sonra otomatik kapanıp silinir.
        </div>
        <div class="pill-tabs" style="margin-bottom:4px;">
          <button class="pill-tab ${filter==='all'?'active':''}" onclick="window.ui.myRoomsFilter='all';window.renderOverlays();">Tümü (${allRooms.length})</button>
          <button class="pill-tab ${filter==='active'?'active':''}" onclick="window.ui.myRoomsFilter='active';window.renderOverlays();">Aktif (${allRooms.filter(isOcc).length})</button>
          <button class="pill-tab ${filter==='empty'?'active':''}" onclick="window.ui.myRoomsFilter='empty';window.renderOverlays();">Boş (${allRooms.filter(r=>!isOcc(r)).length})</button>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span class="lb-section-lbl">Açtığım Odalar (${myRooms.length}/4)</span>
          <button class="btn-primary" style="padding:5px 10px;font-size:11px;" onclick="window.openModal('create_room')">+ Oda Aç</button>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${shownMine.length ? shownMine.map(r => renderRoomItem(r, true)).join('') : `<div class="list-card" style="font-size:12px;color:var(--text-secondary);">Bu filtrede açtığın oda yok.</div>`}
        </div>
        <div class="lb-section-lbl" style="margin-top:6px;">Diğer Odalar</div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${shownOthers.length ? shownOthers.map(r => renderRoomItem(r, me.role === 'admin')).join('') : `<div class="list-card" style="font-size:12px;color:var(--text-secondary);">Takip ettiğin kişilerin aktif odası bulunmuyor.</div>`}
        </div>
      </div>
    </div>`;
  } else if (type === 'create_room') {
    const lockedCatId = payload ? String(payload) : '';
    const isLockedCat = Boolean(lockedCatId);
    const defCat = lockedCatId || 'battle_arena';
    const me = window.getMe();
    const myCount = (window.state.rooms || []).filter(r => r && r.ownerId === me.id).length;
    const dr = window.ui.createRoomDraft || {};
    const selCat = isLockedCat ? lockedCatId : (dr.cat || defCat);
    const lockedCatObj = window.VEXONA_CATEGORIES.find(c => c.id === selCat) || { id: selCat, name: selCat, emoji: '🎮' };
    const selMax = String(dr.max || '10');
    const isPriv = Boolean(dr.isPrivate);
    const isMatch = dr.autoMatch !== undefined ? Boolean(dr.autoMatch) : true;
    const kbOn = `onfocus="window.ui.crKeyboardOpen=true" onblur="window.ui.crKeyboardOpen=false" oninput="window.crSyncDraft&&window.crSyncDraft()"`;
    body = `
      <div class="sheet-header"><div class="sheet-title">💬 Yeni Toplu Sohbet Odası Aç (${myCount}/4)</div><button class="icon-btn" aria-label="Kapat" onclick="window.crHandleBackNavigation ? window.crHandleBackNavigation() : window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
      ${window.ui.crExitConfirm ? `
        <div style="background:rgba(244,63,94,0.14);border:1px solid rgba(244,63,94,0.55);border-radius:12px;padding:12px;margin-bottom:10px;display:flex;flex-direction:column;gap:8px;">
          <div style="font-size:13.5px;font-weight:800;color:#fecdd3;">⚠️ İlerlemen kaybolacak</div>
          <div style="font-size:11.5px;color:#e2e8f0;line-height:1.45;">Çıkmak istediğine emin misin?</div>
          <div class="grid-2" style="gap:8px;">
            <button type="button" class="btn-secondary" style="padding:9px;font-size:12px;" onclick="window.ui.crExitConfirm=false;window.renderOverlays()">Devam Et</button>
            <button type="button" class="btn-danger" style="padding:9px;font-size:12px;" onclick="window.crSaveDraftAndClose()">Çık</button>
          </div>
        </div>
      ` : ''}
      ${myCount >= 4 ? `<div class="exchange-disclaimer" style="font-size:11.5px;">⚠️ Maksimum 4 oda limitine ulaştın. Yeni oda açmak için önce mevcut bir odanı kapatmalısın.</div>` : ''}
      <div class="field"><label>Oda Adı</label><input id="cr-name" type="text" value="${window.esc(dr.name || '')}" placeholder="Örn: Gece Strateji Sohbeti" ${kbOn} /></div>
      <div class="field"><label>Açıklama</label><input id="cr-desc" type="text" value="${window.esc(dr.desc || '')}" placeholder="Kısa oda açıklaması..." ${kbOn} /></div>
      ${isLockedCat ? `
        <input id="cr-cat" type="hidden" value="${window.SENTINEL.escAttr(lockedCatObj.id)}" />
        <div class="field"><label>Maks. Kullanıcı</label>
          <select id="cr-max" onchange="window.crSyncDraft&&window.crSyncDraft()"><option value="4" ${selMax==='4'?'selected':''}>4 Koltuk</option><option value="6" ${selMax==='6'?'selected':''}>6 Koltuk</option><option value="8" ${selMax==='8'?'selected':''}>8 Koltuk</option><option value="10" ${selMax==='10'?'selected':''}>10 Koltuk</option></select>
        </div>
      ` : `
        <div class="grid-2">
          <div class="field"><label>Kategori</label>
            <select id="cr-cat" onchange="window.crSyncDraft&&window.crSyncDraft()">${window.VEXONA_CATEGORIES.filter(c => !c.empty).map(c => `<option value="${c.id}" ${c.id === selCat ? 'selected' : ''}>${c.emoji} ${window.esc(c.name)}</option>`).join('')}</select>
          </div>
          <div class="field"><label>Maks. Kullanıcı</label>
            <select id="cr-max" onchange="window.crSyncDraft&&window.crSyncDraft()"><option value="4" ${selMax==='4'?'selected':''}>4 Koltuk</option><option value="6" ${selMax==='6'?'selected':''}>6 Koltuk</option><option value="8" ${selMax==='8'?'selected':''}>8 Koltuk</option><option value="10" ${selMax==='10'?'selected':''}>10 Koltuk</option></select>
          </div>
        </div>
      `}
      <div class="field"><label>Oda Kuralları</label><input id="cr-rules" type="text" value="${window.esc(dr.rules || 'Saygılı iletişim, spam yasak.')}" ${kbOn} /></div>
      <div class="grid-2">
        <label class="list-card" style="cursor:pointer;font-size:12px;"><input id="cr-private" type="checkbox" ${isPriv?'checked':''} style="width:auto;" onchange="document.getElementById('cr-pass-wrap').style.display=this.checked?'flex':'none';window.crSyncDraft&&window.crSyncDraft()" /> 🔒 Şifreli / Özel Oda</label>
        <label class="list-card" style="cursor:pointer;font-size:12px;"><input id="cr-match" type="checkbox" ${isMatch?'checked':''} style="width:auto;" onchange="window.crSyncDraft&&window.crSyncDraft()" /> ⚡ Otomatik Eşleşme</label>
      </div>
      <div class="field" id="cr-pass-wrap" style="display:${isPriv?'flex':'none'};"><label>Oda Şifresi</label><input id="cr-password" type="text" value="${window.esc(dr.password || '')}" placeholder="Örn: 1234" ${kbOn} /></div>
      <div class="list-card" style="justify-content:space-between;padding:8px 11px;border-color:rgba(251,191,36,0.4);background:rgba(251,191,36,0.08);">
        <span style="font-size:12px;color:#fde68a;font-weight:700;">${window.VEXONA_ICONS.orb(13)} Oda Açma Ücreti: ${window.ROOM_CREATION_FEE_GOLD || 10} Loby Gold</span>
        <span class="badge-pill amber">Bakiye: ${typeof window.getGoldBalance === 'function' ? window.getGoldBalance() : 0}</span>
      </div>
      <button class="btn-primary" style="width:100%;padding:12px;" onclick="window.submitCreateRoom()">Odayı Oluştur (-${window.ROOM_CREATION_FEE_GOLD || 10} Loby Gold)</button>
    `;
  } else if (type === 'room_admin') {
    const room = window.state.rooms.find(r => r.id === payload);
    if (!room) return '';
    if (room.ownerId !== window.state.currentUserId) {
      return `<div class="sheet-header"><div class="sheet-title">⛔ Yetkisiz Erişim</div><button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div><div class="list-card"><span style="font-size:12px;color:var(--text-secondary);">Yalnızca oda sahibi bu yönetim panelini kullanabilir.</span></div>`;
    }
    const textMuted = room.textMutedUsers || [];
    const miniBlocked = room.miniChatBlockedUsers || [];
    const goldBal = typeof window.getGoldBalance === 'function' ? window.getGoldBalance() : 0;
    body = `
      <div class="sheet-header">
        <div class="sheet-title">👑 Oda Sahibi Paneli</div>
        <div style="display:flex;align-items:center;gap:6px;">
          <span class="badge-pill amber">${window.VEXONA_ICONS.orb(13)} ${goldBal}</span>
          <button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button>
        </div>
      </div>
      <button class="btn-gold" style="width:100%;padding:10px;display:flex;align-items:center;justify-content:center;gap:6px;" onclick="window.openModal('room_bg_store','${room.id}')">🎨 Oda Tasarım Mağazası</button>
      <button class="btn-primary" style="width:100%;padding:9px;display:flex;align-items:center;justify-content:center;gap:6px;margin-top:6px;" onclick="window.PK_BATTLE&&window.PK_BATTLE.openStartFlow('${room.id}')">⚔️ PK Başlat (Aura Battle • 3 dk)</button>
      <div class="grid-2">
        <button class="btn-secondary" onclick="window.toggleRoomLock('${room.id}')">${(room.locked || room.passwordHash || room.password) ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:4px;" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.6-1.7"/></svg>Şifreyi Kaldır' : '🔒 Odayı Kilitle'}</button>
        <button class="btn-secondary" onclick="window.toggleRoomMatch('${room.id}')">${room.autoMatch ? '⏸ Eşleşmeyi Durdur' : '⚡ Eşleşmeyi Başlat'}</button>
        <button class="btn-secondary" onclick="window.toggleRoomFollowersOnly('${room.id}')">${room.followersOnly ? '🌍 Herkese Açık' : '👥 Sadece Takip Ettiklerim'}</button>
        <button class="btn-danger" onclick="window.requestCloseRoom('${room.id}')">Odayı Kapat</button>
      </div>
      <div class="field">
        <label>Oda Kurallarını Düzenle</label>
        <div style="display:flex;gap:6px;">
          <input id="ra-rules" type="text" value="${window.esc(room.rules)}" />
          <button class="btn-primary" onclick="window.saveRoomRules('${room.id}')">Kaydet</button>
        </div>
      </div>
      <div class="field">
        <label>Koltuk Sayısını Değiştir (Dolu koltuklar korunur)</label>
        <div style="display:flex;gap:6px;">
          ${(window.ROOM_SEAT_OPTIONS || [4, 6, 8, 10, 12]).map(n => `<button class="pill-tab ${room.maxUsers === n ? 'active' : ''}" style="flex:1;padding:6px 0;" onclick="window.resizeRoomSeats('${room.id}', ${n})">${n}</button>`).join('')}
        </div>
      </div>
      <div class="field">
        <label>Koltuk Kilitle / Aç</label>
        <div class="seat-lock-grid">
          ${room.seats.map((s, idx) => {
            const locked = (room.lockedSeats || []).includes(idx);
            return `<button class="btn-secondary" style="padding:5px 4px;font-size:10.5px;${locked ? 'border-color:#fb7185;color:#fecdd3;' : ''}" onclick="window.toggleSeatLock('${room.id}', ${idx})">${locked ? '🔒' : '💺'} K${idx + 1}</button>`;
          }).join('')}
        </div>
      </div>
      <div style="font-size:12px;font-weight:700;color:var(--text-secondary);">Oyuncu Yönetimi (Bağımsız Susturma & Atma)</div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${room.seats.map((s, idx) => {
          if (!s) return '';
          const u = window.getUser(s.userId);
          const isTM = textMuted.includes(u.id);
          const isMB = miniBlocked.includes(u.id);
          return `<div class="list-card" style="flex-direction:column;align-items:stretch;gap:7px;">
            <div style="display:flex;align-items:center;justify-content:space-between;">
              <div class="list-card-left">${window.renderUserAvatar(u, 30, false)}<div class="list-card-title" style="font-size:12.5px;">${window.esc(u.name)}</div></div>
              ${u.id === room.ownerId ? `<span class="badge-pill amber">SAHİP</span>` : `<span style="font-size:10.5px;color:var(--text-muted);">Koltuk ${idx + 1}</span>`}
            </div>
            ${u.id !== window.state.currentUserId ? `
              <div style="display:flex;flex-wrap:wrap;gap:5px;">
                <button class="btn-secondary" style="padding:4px 7px;font-size:10.5px;${isTM ? 'border-color:#fb7185;color:#fecdd3;' : ''}" onclick="window.ownerModAction('${room.id}','${u.id}','text_toggle')">${isTM ? '💬 Yazmasını Aç' : '🚫 Yazmasını Engelle'}</button>
                <button class="btn-secondary" style="padding:4px 7px;font-size:10.5px;" onclick="window.ownerModAction('${room.id}','${u.id}','to_audience')">👀 İzleyiciye At</button>
                <button class="btn-danger" style="padding:4px 7px;font-size:10.5px;" onclick="window.ownerModAction('${room.id}','${u.id}','kick')">🚪 Odadan At</button>
              </div>` : ''}
          </div>`;
        }).join('')}
      </div>
      ${(() => {
        const seatedIds = new Set((room.seats || []).filter(Boolean).map(s => s.userId));
        const uniqueAud = [...new Set((room.audienceIds || []).filter(uid => uid && !seatedIds.has(uid)))];
        return `
        <div style="font-size:12px;font-weight:700;color:var(--text-secondary);">👀 İzleyiciler (${uniqueAud.length})</div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${uniqueAud.length ? uniqueAud.map(uid => {
            const u = window.getUser(uid);
            if (!u) return '';
            const isTM = textMuted.includes(u.id);
            return `<div class="list-card" style="flex-direction:column;align-items:stretch;gap:7px;">
              <div style="display:flex;align-items:center;justify-content:space-between;">
                <div class="list-card-left">${window.renderUserAvatar(u, 30, false)}<div class="list-card-title" style="font-size:12.5px;">${window.esc(u.name)}</div></div>
                <span style="font-size:10.5px;color:var(--text-muted);">İzleyici</span>
              </div>
              ${u.id !== window.state.currentUserId ? `
                <div style="display:flex;flex-wrap:wrap;gap:5px;">
                  <button class="btn-secondary" style="padding:4px 7px;font-size:10.5px;${isTM ? 'border-color:#fb7185;color:#fecdd3;' : ''}" onclick="window.ownerModAction('${room.id}','${u.id}','text_toggle')">${isTM ? '💬 Yazmasını Aç' : '🚫 Yazmasını Engelle'}</button>
                  <button class="btn-danger" style="padding:4px 7px;font-size:10.5px;" onclick="window.ownerModAction('${room.id}','${u.id}','kick')">🚪 Odadan At</button>
                </div>` : ''}
            </div>`;
          }).join('') : `<div class="list-card" style="font-size:11.5px;color:var(--text-muted);justify-content:center;padding:10px;">Şu an izleyici bulunmuyor.</div>`}
        </div>`;
      })()}
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
        <div style="font-size:12px;font-weight:700;color:var(--text-secondary);">Oda Arka Planı</div>
        ${room.customBg ? `<button type="button" class="btn-secondary" style="padding:3px 8px;font-size:10px;" onclick="window.resetRoomBackground('${room.id}')">Varsayılan</button>` : ''}
      </div>
      ${(() => {
        const ownedIds = Array.isArray(window.state.ownedRoomBgs) ? window.state.ownedRoomBgs : [];
        const ownedBgs = typeof window.findAnyRoomBackground === 'function'
          ? ownedIds.map(id => window.findAnyRoomBackground(id)).filter(Boolean)
          : (window.ROOM_BACKGROUNDS || []).filter(bg => ownedIds.includes(bg.id));
        if (!ownedBgs.length) {
          return `<button type="button" class="list-card" style="cursor:pointer;justify-content:center;padding:12px;font-size:12px;color:#fde68a;" onclick="window.openModal('room_bg_store','${room.id}')">🎨 Henüz arka plan satın almadın • Mağazaya Git</button>`;
        }
        return `<div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;">
          ${ownedBgs.map(bg => {
            const isActive = room.customBg && room.backgroundId === bg.id;
            return `<button type="button" onclick="window.applyRoomBackground('${room.id}','${bg.id}')" style="padding:0;border-radius:12px;overflow:hidden;border:2px solid ${isActive ? 'var(--accent-cyan)' : 'var(--border-subtle)'};background:rgba(15,23,42,0.88);text-align:left;cursor:pointer;">
              <div style="height:68px;overflow:hidden;"><img src="${bg.img}" alt="${window.esc(bg.name)}" style="width:100%;height:100%;object-fit:cover;display:block;" /></div>
              <div style="padding:6px 8px;display:flex;align-items:center;justify-content:space-between;gap:4px;">
                <span style="font-size:10.5px;font-weight:700;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${window.esc(bg.name)}</span>
                <span style="font-size:9.5px;font-weight:800;color:${isActive ? '#67e8f9' : '#94a3b8'};flex-shrink:0;">${isActive ? 'Aktif' : 'Seç'}</span>
              </div>
            </button>`;
          }).join('')}
        </div>`;
      })()}
    `;
  } else if (type === 'room_bg_store') {
    const noAnim = window.ui._renderNoAnimModal ? ' no-anim' : '';
    const inner = typeof window.renderRoomBgStoreBody === 'function' ? window.renderRoomBgStoreBody(payload) : '';
    return `<div id="room-bg-store-fs" class="lb-fullscreen${noAnim}" role="dialog" aria-modal="true" aria-label="Oda Tasarım Mağazası">
      <div class="room-bg-store-fs-body">${inner}</div>
    </div>`;
  } else if (type === 'aura_gift_store') {
    const noAnim = window.ui._renderNoAnimModal ? ' no-anim' : '';
    const inner = (window.AURA_STORE && typeof window.AURA_STORE.renderStoreHtml === 'function')
      ? window.AURA_STORE.renderStoreHtml(true)
      : '';
    return `<div id="aura-gift-store-fs" class="lb-fullscreen${noAnim}" role="dialog" aria-modal="true" aria-label="AURA Hediye Mağazası">${inner}</div>`;
  } else if (type === 'loby_pass') {
    body = window.GROWTH && typeof window.GROWTH.renderLobyPassModalHtml === 'function'
      ? window.GROWTH.renderLobyPassModalHtml()
      : '';
  } else if (type === 'send_gift') {
    const { giftId, roomId, targetUserId } = payload || {};
    const me = window.getMe();
    const targets = window.state.users.filter(u => u.id !== me.id);
    const resolvedTargetId = (targetUserId && window.getUser(targetUserId))
      ? targetUserId
      : (window.ui._giftTargetId && targets.some(u => u.id === window.ui._giftTargetId) ? window.ui._giftTargetId : (targets[0]?.id || ''));
    const targetUser = (resolvedTargetId && window.getUser(resolvedTargetId)) || targets[0] || me;
    const preselect = targetUser ? targetUser.id : '';
    window.ui._giftTargetId = preselect;
    const ctxKey = `room:${roomId || 'modal'}`;
    const ps = window.ui.giftPickerState || {};
    const activeCat = window.ui.sendGiftCat || 'all';
    const giftCats = [
      { id: 'all', label: 'Tümü' },
      { id: 'klasik', label: 'Klasik' },
      { id: 'eglence', label: 'Eğlence' },
      { id: 'oyun', label: 'Oyun' },
      { id: 'luks', label: 'Lüks' },
      { id: 'efsanevi', label: 'Efsanevi' }
    ];
    const sortedGifts = [...(window.VEXONA_GIFTS || [])]
      .filter(g => activeCat === 'all' || (g.cat || 'klasik') === activeCat)
      .sort((a, b) => (Number(a.cost) || 0) - (Number(b.cost) || 0));
    const auraSvg = (sz = 13) => `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l2.3 6.2L20.5 10.5l-6.2 2.3L12 19l-2.3-6.2L3.5 10.5l6.2-2.3L12 2z"/></svg>`;
    const activeGiftId = (ps.ctxKey === ctxKey && ps.giftId) ? ps.giftId : (giftId || (sortedGifts[0]?.id || ''));
    const activeGift = (window.VEXONA_GIFTS || []).find(g => g.id === activeGiftId) || sortedGifts[0] || null;
    const selectedHint = (ps.ctxKey === ctxKey && ps.stage === 'confirm')
      ? 'Göndermek için gold <b style="color:#fde047;">Aurala</b> butonuna dokun.'
      : (ps.ctxKey === ctxKey && ps.stage === 'selected')
        ? '<b style="color:#fde047;">Aurala</b> yazısını görmek için seçili hediyeye tekrar dokun.'
        : 'Hediyeyi seçmek için bir kez dokun.';
    body = `
      <div class="sheet-header"><div class="sheet-title">🎁 Hediye Gönder</div><button class="icon-btn" aria-label="Kapat" onclick="window.ui.giftPickerState=null;window.ui._giftTargetId=null;window.ui.sendGiftCat='all';window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
      <div class="field">
        <label>Alıcı</label>
        <input type="hidden" id="gift-target" value="${window.SENTINEL ? window.SENTINEL.escAttr(preselect) : window.esc(preselect)}" />
        <div class="list-card" style="padding:8px 10px;gap:10px;border-color:rgba(251,191,36,0.38);background:rgba(15,23,42,0.85);">
          <div class="list-card-left" style="min-width:0;gap:9px;">
            ${window.renderUserAvatar(targetUser, 38, false)}
            <div style="min-width:0;">
              <div class="list-card-title" style="font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${window.esc(targetUser.name || 'Kullanıcı')}</div>
              <div class="list-card-sub" style="font-size:11px;">${window.esc(targetUser.username || '')} • Sv.${targetUser.level || 1}</div>
            </div>
          </div>
          <span class="badge-pill amber" style="font-size:10px;flex-shrink:0;">Seçili</span>
        </div>
      </div>
      <div style="display:flex;gap:6px;overflow-x:auto;padding-bottom:2px;scrollbar-width:none;">
        ${giftCats.map(c => `<button type="button" class="pill-tab ${activeCat === c.id ? 'active' : ''}" style="flex-shrink:0;padding:5px 10px;font-size:11px;" onclick="window.ui.sendGiftCat='${c.id}';window.renderOverlays();">${c.label}</button>`).join('')}
      </div>
      <div id="gift-picker-grid" class="grid-3" style="max-height:255px;overflow-y:auto;padding:4px 2px;">
        ${sortedGifts.map(g => {
          const isFramed = ps.ctxKey === ctxKey && ps.giftId === g.id && ps.stage === 'selected';
          const isConfirm = ps.ctxKey === ctxKey && ps.giftId === g.id && ps.stage === 'confirm';
          const stateCls = isConfirm ? ' gift-card-confirm' : (isFramed ? ' gift-card-framed' : '');
          return `
          <button type="button" class="store-card gift-card-tier-${window.esc(g.cat || 'klasik')}${stateCls}" style="cursor:pointer;position:relative;${(!isFramed && !isConfirm && g.id === activeGiftId) ? 'border-color:var(--accent-amber);' : ''}" onclick="window.handleGiftCardClick('${g.id}', '${window.SENTINEL ? window.SENTINEL.escAttr(preselect) : window.esc(preselect)}', '${roomId || ''}', false)">
            ${isConfirm ? `<div class="gift-send-overlay"><span class="gift-send-pill">${auraSvg(12)} Aurala</span></div>` : ''}
            <div style="font-size:28px;line-height:1;">${typeof window.renderGiftIcon === 'function' ? window.renderGiftIcon(g, 42) : g.icon}</div>
            <div style="font-size:10px;font-weight:700;">${window.esc(g.name)}</div>
            <div style="font-size:8.5px;font-weight:800;color:#67e8f9;line-height:1.15;">+${((Number(g.cost) || 0) * 2).toLocaleString('tr-TR')} Aura kazandırır</div>
            <div class="store-price-tag">${window.VEXONA_ICONS.orb(11)} ${g.cost.toLocaleString('tr-TR')}</div>
          </button>`;
        }).join('')}
      </div>
      <div style="font-size:11px;color:#cbd5e1;text-align:center;">${selectedHint}</div>
      <button type="button" class="btn-gold" style="width:100%;padding:11px;font-size:13px;font-weight:900;display:inline-flex;align-items:center;justify-content:center;gap:6px;" ${!activeGift ? 'disabled' : ''} onclick="window.sendGift('${activeGift ? activeGift.id : ''}','${window.SENTINEL ? window.SENTINEL.escAttr(preselect) : window.esc(preselect)}','${roomId || ''}',false)">${auraSvg(15)} Aurala${activeGift ? ` (${activeGift.cost.toLocaleString('tr-TR')} Loby Gold harcanacak)` : ''}</button>
      <div style="display:flex;align-items:center;justify-content:center;gap:7px;">
        <span style="font-size:11px;color:var(--text-secondary);">Bakiye:</span>
        <span class="coin-pill" style="cursor:default;padding:5px 12px;">
          ${window.VEXONA_ICONS.orb(14)}
          <span>${me.orbs.toLocaleString('tr-TR')}</span>
        </span>
      </div>
    `;
  } else if (type === 'direct_chat') {
    const conv = window.state.conversations.find(c => c.userId === payload);
    const u = window.getUser(payload);
    const me = window.getMe();
    if (conv) conv.unread = 0;
    const dmEmojis = ['🔥','😂','❤️','💜','👏','😍','🎉','⚡','🎧','👑','🚀','💎','😎','🥳','🤝','✨','😢','😮'];
    const noAnim = window.ui._renderNoAnimModal ? ' no-anim' : '';
    return `
    <div class="dm-fullscreen${noAnim}" role="dialog" aria-modal="true" aria-label="${window.esc(u.name)} ile mesajlaşma">
      <header class="dm-fs-header">
        <div class="list-card-left" style="min-width:0;gap:10px;">
          <button class="icon-btn" onclick="window.closeModal()" aria-label="Geri dön" title="Geri">←</button>
          ${window.renderUserAvatar(u, 40, true)}
          <div style="min-width:0;">
            <div style="font-family:var(--font-display);font-size:15.5px;font-weight:700;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:flex;align-items:center;gap:4px;">${window.esc(u.name)}${window.renderGenderBadge(u)}</div>
            <div style="font-size:11px;color:${u.online ? '#6ee7b7' : 'var(--text-muted)'};">${u.online ? '● Çevrimiçi' : '○ Çevrimdışı'}</div>
          </div>
        </div>
        <div style="display:flex;gap:6px;flex-shrink:0;">
          <button class="icon-btn ${window.getGlobalPrefs?.().autoTranslate ? 'active' : ''}" onclick="window.toggleDmAutoTranslate()" title="Otomatik Çeviri">🌐</button>
          ${(window.state.blockedUsers || []).includes(u.id)
            ? `<button class="icon-btn" style="color:#6ee7b7;border-color:rgba(16,185,129,0.5);" onclick="window.unblockUser('${u.id}')" title="Engeli Kaldır">🔓</button>`
            : `<button class="icon-btn" onclick="window.requestBlockUser('${u.id}')" title="Engelle">🚫</button>`}
        </div>
      </header>

      <div class="dm-fs-thread" id="dm-scroll">
        ${(conv?.messages || []).filter(m => m && m.type !== 'voice').length ? (conv.messages).filter(m => m && m.type !== 'voice').map((m, idx) => {
          let content = '';
          let extraCls = '';
          if (m.type === 'gift') {
            extraCls = ' gift';
            content = `<div class="dm-gift-bubble">
                <span class="dm-gift-ico">${m.giftIcon || '🎁'}</span>
                <div>
                  <div class="dm-gift-title">${window.esc(m.giftName || 'Dijital Hediye')}</div>
                  <div class="dm-gift-sub">${window.esc(m.text || '')}</div>
                </div>
              </div>`;
          } else if (m.type === 'story_reply' && typeof window.renderStoryReplyBubble === 'function') {
            content = window.renderStoryReplyBubble(m);
          } else {
            content = window.esc(m.text);
          }
          const rxBadge = m.reaction ? `<span class="dm-rx-badge">${window.esc(m.reaction)}</span>` : '';
          return `<div class="dm-msg-wrap ${m.from === 'me' ? 'me' : 'them'}">
            <div class="dm-msg ${m.from === 'me' ? 'me' : 'them'}${extraCls}">
              ${content}
              <div style="font-size:9.5px;opacity:0.72;margin-top:3px;text-align:right;">${window.esc(m.time || '')}${m.from === 'me' ? ' ✓✓' : ''}</div>
              ${rxBadge}
            </div>
            <div class="dm-quick-rx">
              ${['❤️','😂','🔥','👍'].map(em => `<button onclick="window.reactDirectMessage('${u.id}', ${idx}, '${em}')" title="Tepki ver">${em}</button>`).join('')}
            </div>
          </div>`;
        }).join('') : `<div style="text-align:center;color:var(--text-muted);font-size:12.5px;margin:auto 0;">İlk mesajı veya hediyeyi sen gönder ✨</div>`}
      </div>

      ${(() => {
        const iBlocked = (window.state.blockedUsers || []).includes(u.id);
        const isBlockedEither = typeof window.isDmBlockedBetween === 'function' ? window.isDmBlockedBetween(u.id) : iBlocked;
        if (isBlockedEither) {
          return `
          <div class="dm-fs-composer" style="gap:8px;align-items:center;background:rgba(15,23,42,0.96);border-top:1px solid rgba(244,63,94,0.35);">
            <input id="dm-input" class="room-chat-input" type="text" disabled placeholder="${iBlocked ? 'Bu kullanıcıyı engelledin. Mesaj yazılamaz.' : 'Bu kullanıcıyla mesajlaşılamıyor.'}" style="opacity:0.65;cursor:not-allowed;" />
            ${iBlocked ? `<button type="button" class="btn-secondary" style="padding:8px 10px;font-size:11px;white-space:nowrap;flex-shrink:0;" onclick="window.unblockUser('${u.id}')">Engeli Kaldır</button>` : ''}
          </div>`;
        }
        return `
        ${window.ui.dmEmojiOpen ? `
          <div class="dm-fs-drawer">
            <div class="dm-fs-drawer-head">
              <span>😊 Hızlı Emoji Gönder</span>
              <button style="font-size:12px;color:var(--text-muted);" onclick="window.toggleDmEmoji()">Kapat ✕</button>
            </div>
            <div class="dm-fs-emoji-grid">
              ${dmEmojis.map(em => `<button class="dm-emoji-btn" onclick="window.sendDirectEmoji('${u.id}','${em}')">${em}</button>`).join('')}
            </div>
          </div>
        ` : ''}

        ${window.ui.dmGiftOpen ? `
          <div class="dm-fs-drawer">
            <div class="dm-fs-drawer-head">
              <span>${window.esc(u.name)} için Hediye Gönder</span>
              <span class="coin-pill" style="cursor:default;padding:3px 9px;font-size:11px;">${window.VEXONA_ICONS.orb(12)} <span>${me.orbs.toLocaleString('tr-TR')}</span></span>
            </div>
            <div id="dm-gift-grid" class="dm-fs-gift-grid">
              ${[...(window.VEXONA_GIFTS || [])].sort((a, b) => (Number(a.cost) || 0) - (Number(b.cost) || 0)).map(g => {
                const ctxKey = `dm:${u.id}`;
                const ps = window.ui.giftPickerState || {};
                const isFramed = ps.ctxKey === ctxKey && ps.giftId === g.id && ps.stage === 'selected';
                const isConfirm = ps.ctxKey === ctxKey && ps.giftId === g.id && ps.stage === 'confirm';
                const stateCls = isConfirm ? ' gift-card-confirm' : (isFramed ? ' gift-card-framed' : '');
                return `
                <button type="button" class="store-card${stateCls}" style="padding:8px 5px;cursor:pointer;position:relative;" onclick="window.handleGiftCardClick('${g.id}','${u.id}','', true)">
                  ${isConfirm ? `<div class="gift-send-overlay"><span class="gift-send-pill"><svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l2.3 6.2L20.5 10.5l-6.2 2.3L12 19l-2.3-6.2L3.5 10.5l6.2-2.3L12 2z"/></svg> Aurala</span></div>` : ''}
                  <div style="font-size:26px;line-height:1;">${typeof window.renderGiftIcon === 'function' ? window.renderGiftIcon(g, 38) : g.icon}</div>
                  <div style="font-size:10px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%;">${window.esc(g.name)}</div>
                  <div style="font-size:8px;font-weight:800;color:#67e8f9;line-height:1.1;">+${((Number(g.cost) || 0) * 2).toLocaleString('tr-TR')} Aura kazandırır</div>
                  <div class="store-price-tag" style="font-size:10px;">${window.VEXONA_ICONS.orb(10)} ${g.cost.toLocaleString('tr-TR')}</div>
                </button>`;
              }).join('')}
            </div>
          </div>
        ` : ''}

        <div class="dm-fs-composer">
          <button class="icon-btn ${window.ui.dmEmojiOpen ? 'dm-btn-active' : ''}" onclick="window.toggleDmEmoji()" title="Emoji">😊</button>
          <button class="icon-btn dm-gift-btn ${window.ui.dmGiftOpen ? 'dm-btn-active' : ''}" onclick="window.toggleDmGift()" title="Hediye Gönder">🎁</button>
          <input id="dm-input" class="room-chat-input" type="text" placeholder="Mesaj yaz..." onkeydown="if(event.key==='Enter')window.sendDirectMessage('${u.id}')" />
          <button class="icon-btn" style="background:var(--grad-brand);color:#fff;" onclick="window.sendDirectMessage('${u.id}')" title="Gönder">${window.VEXONA_ICONS.send}</button>
        </div>
        ${(() => {
          const safeUid = window.SENTINEL ? window.SENTINEL.escAttr(u.id) : window.esc(u.id);
          const pos = window.state && window.state.dmAuraFabPos;
          const posStyle = (pos && Number.isFinite(pos.xPct) && Number.isFinite(pos.yPct))
            ? `left:${Math.max(2, Math.min(92, pos.xPct))}%;top:${Math.max(10, Math.min(88, pos.yPct))}%;bottom:auto;transform:none;`
            : '';
          const usedCls = (typeof window.hasSentDailyAuraToday === 'function' && window.hasSentDailyAuraToday(u.id)) ? ' used' : '';
          const score = typeof window.getDmAuraBondScore === 'function' ? window.getDmAuraBondScore(u.id) : 0;
          return `<button type="button" id="dm-aura-fab" class="dm-aura-fab${usedCls}" style="${posStyle}" data-peer-uid="${safeUid}" onpointerdown="window.startDmAuraFabDrag && window.startDmAuraFabDrag(event, this)" title="Aura (${score}/1000) — sürükleyerek taşı" aria-label="Aura">✨</button>`;
        })()}`;
      })()}
    </div>`;
  } else if (type === 'user_profile') {
    const u = window.getUser(payload);
    const me = window.getMe();
    const isFollowing = (me.followingIds || []).includes(u.id);
    body = `
      <div class="sheet-header"><div class="sheet-title" style="display:flex;align-items:center;gap:4px;">${window.esc(u.name)}${window.renderGenderBadge(u)}</div><button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
      <div style="display:flex;align-items:center;gap:14px;">
        <div style="display:flex;flex-direction:column;align-items:center;gap:6px;flex-shrink:0;">
          <div role="button" tabindex="0" title="Profili görüntüle" onclick="window.openUserFullProfilePage && window.openUserFullProfilePage('${window.SENTINEL.escAttr(u.id)}')" style="cursor:pointer;border-radius:50%;">
            ${window.renderUserAvatar(u, 64, true)}
          </div>
          <div style="font-size:9.5px;color:var(--text-muted);">Profile git</div>
        </div>
        <div style="display:flex;flex-direction:column;gap:5px;min-width:0;">
          <div style="font-size:12px;color:var(--accent-cyan);">${window.esc(u.username)} • Sv.${u.level}</div>
          <button class="profile-id-pill" onclick="window.copyProfileId('${window.SENTINEL.escAttr(u.profileId || 'VX-100100')}')" title="ID'yi Kopyala">
            <span>ID: <b>${window.esc(u.profileId || 'VX-100100')}</b></span>
            <span style="opacity:0.8;">📋</span>
          </button>
          <p style="font-size:12.5px;color:var(--text-secondary);">${window.esc(u.bio || 'LOBIYOGO oyuncusu')}</p>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;">
            <span class="badge-pill" style="background:rgba(192,132,252,0.2);border:1px solid rgba(216,180,254,0.6);color:#f3e8ff;box-shadow:0 0 10px rgba(216,180,254,0.35);font-weight:800;">✨ Aura ${window.formatNum(typeof window.getUserAura === 'function' ? window.getUserAura(u) : ((u.popularity || 0) + (u.protection || 0)))}</span>
          </div>
        </div>
      </div>
      ${u.id !== me.id ? `
        <div class="grid-3">
          <button class="${isFollowing ? 'btn-secondary' : 'btn-primary'}" onclick="window.toggleFollow('${u.id}')">${typeof window.getFollowButtonLabel === 'function' ? window.getFollowButtonLabel(u.id) : (isFollowing ? 'Takipte' : 'Takip Et')}</button>
          <button class="btn-secondary" onclick="window.openDirectChat('${u.id}')">Mesaj</button>
          <button class="btn-gold" onclick="window.openSendGiftModal('g_rose', window.ui.activeRoomId || '', '${u.id}')">Hediye</button>
        </div>
      ` : ''}
    `;
  } else if (type === 'full_user_profile') {
    const u = window.getUser(payload);
    const noAnim = window.ui._renderNoAnimModal ? ' no-anim' : '';
    const inner = typeof window.renderOtherUserProfileScreen === 'function' ? window.renderOtherUserProfileScreen(payload) : '';
    return `
    <div class="lb-fullscreen${noAnim}" role="dialog" aria-modal="true" aria-label="${window.esc(u?.name || 'Profil')}">
      <div class="lb-fs-body" style="padding:0;">
        <div class="sheet-header" style="padding:12px 14px 4px;margin:0;position:sticky;top:0;z-index:5;background:rgba(11,15,31,0.92);backdrop-filter:blur(10px);border-bottom:1px solid var(--border-subtle);">
          <button type="button" class="icon-btn" aria-label="Geri" onclick="window.closeModal()">←</button>
          <div class="sheet-title" style="flex:1;margin-left:8px;font-size:15px;">${window.esc(u?.name || 'Profil')}</div>
          <button type="button" class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button>
        </div>
        ${inner}
      </div>
    </div>`;
  } else if (type === 'follow_list') {
    const mode = payload?.mode === 'following' ? 'following' : 'followers';
    const me = window.getMe();
    const targetUser = (payload?.userId && window.getUser(payload.userId)) || me;
    const isMe = targetUser && targetUser.id === me.id;
    let ids = [];
    if (mode === 'following') {
      ids = Array.isArray(targetUser?.followingIds) ? [...targetUser.followingIds] : [];
    } else {
      const set = new Set(Array.isArray(targetUser?.followerIds) ? targetUser.followerIds : []);
      (window.state.users || []).forEach(other => {
        if (other && other.id !== targetUser?.id && Array.isArray(other.followingIds) && other.followingIds.includes(targetUser?.id)) {
          set.add(other.id);
        }
      });
      ids = Array.from(set);
    }
    const allUsers = ids.map(id => window.getUser(id)).filter(Boolean);
    const rawQuery = String(window.ui.followListQuery || '');
    const q = rawQuery.trim().toLowerCase();
    const list = q
      ? allUsers.filter(item =>
          String(item.name || '').toLowerCase().includes(q)
          || String(item.username || '').toLowerCase().includes(q)
          || String(item.profileId || '').toLowerCase().includes(q)
        )
      : allUsers;
    const title = mode === 'following'
      ? `👥 Takip Edilenler (${allUsers.length})`
      : `👥 Takipçiler (${allUsers.length})`;
    const emptyText = q
      ? 'Aramaya uygun kullanıcı bulunamadı.'
      : mode === 'following'
        ? (isMe ? 'Henüz kimseyi takip etmiyorsun.' : 'Henüz takip ettiği kimse yok.')
        : (isMe ? 'Henüz seni takip eden kimse yok.' : 'Henüz takipçisi yok.');
    const noAnim = window.ui._renderNoAnimModal ? ' no-anim' : '';
    return `
    <div class="lb-fullscreen${noAnim}" role="dialog" aria-modal="true" aria-label="${mode === 'following' ? 'Takip Edilenler' : 'Takipçiler'}">
      <div class="lb-fs-body" style="display:flex;flex-direction:column;gap:10px;height:100%;overflow:hidden;">
        <div class="sheet-header" style="margin:0;flex-shrink:0;">
          <button type="button" class="icon-btn" aria-label="Geri" onclick="window.ui.followListQuery='';window.closeModal()">←</button>
          <div class="sheet-title" style="flex:1;margin-left:8px;font-size:15.5px;">${title}</div>
          <button type="button" class="icon-btn" aria-label="Kapat" onclick="window.ui.followListQuery='';window.closeModal()">${window.VEXONA_ICONS.close}</button>
        </div>
        <div style="display:flex;gap:7px;flex-shrink:0;">
          <input id="follow-list-search" type="search" value="${window.SENTINEL ? window.SENTINEL.escAttr(rawQuery) : window.esc(rawQuery)}"
            placeholder="Kullanıcı ara (ad, @kullanıcı veya ID)..."
            onkeydown="if(event.key==='Enter')window.applyFollowListSearch()"
            style="flex:1;padding:10px 12px;border-radius:12px;background:rgba(15,23,42,0.9);border:1px solid var(--border-subtle);color:#fff;font-size:13px;" />
          <button type="button" class="btn-primary" style="padding:10px 14px;font-size:12.5px;white-space:nowrap;flex-shrink:0;" onclick="window.applyFollowListSearch()">🔍 Ara</button>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;">
          ${list.length ? list.map(item => {
            const isFollowingItem = (me.followingIds || []).includes(item.id);
            const lbl = typeof window.getFollowButtonLabel === 'function' ? window.getFollowButtonLabel(item.id) : (isFollowingItem ? 'Takipte' : 'Takip Et');
            return `
            <div class="list-card" style="padding:10px 12px;gap:8px;">
              <div class="list-card-left" style="flex:1;min-width:0;cursor:pointer;" onclick="window.openUserProfileModal('${window.SENTINEL.escAttr(item.id)}')">
                ${window.renderUserAvatar(item, 42, true)}
                <div style="min-width:0;">
                  <div class="list-card-title" style="font-size:13.5px;">${window.esc(item.name || 'Kullanıcı')}${window.renderGenderBadge(item)}</div>
                  <div class="list-card-sub" style="font-size:11px;">${window.esc(item.username || '')}${item.level ? ` • Sv.${item.level}` : ''}</div>
                </div>
              </div>
              ${item.id !== me.id ? `
                <button type="button" class="${isFollowingItem ? 'btn-secondary' : 'btn-primary'}" style="padding:6px 10px;font-size:11px;white-space:nowrap;flex-shrink:0;" onclick="window.toggleFollow('${window.SENTINEL.escAttr(item.id)}')">${lbl}</button>
              ` : ''}
            </div>`;
          }).join('') : `<div class="list-card" style="padding:14px;justify-content:center;"><span style="font-size:12px;color:var(--text-secondary);">${emptyText}</span></div>`}
        </div>
      </div>
    </div>`;
  } else if (type === 'aura_history') {
    const me = window.getMe();
    const auraEvents = (window.state.giftHistory || []).filter(gh => {
      if (!gh) return false;
      const isToMe = gh.recipientId === me.id || gh.to === me.name;
      const isFromOther = (gh.senderId && gh.senderId !== me.id) || (gh.from && gh.from !== me.name);
      const isAura = gh.kind === 'aura' || String(gh.name || '').toLowerCase().includes('aura');
      return isToMe && isFromOther && isAura;
    });
    const parseAuraAmount = gh => {
      if (Number(gh.auraAmount) > 0) return Number(gh.auraAmount);
      const m = String(gh.name || '').match(/(\d[\d.,]*)/);
      if (m) return Number(m[1].replace(/[.,]/g, '')) || 0;
      return 0;
    };
    const bySender = new Map();
    auraEvents.forEach(gh => {
      const sender = gh.senderId ? window.getUser(gh.senderId) : null;
      const senderName = sender?.name || gh.from || 'Kullanıcı';
      const key = sender?.id || gh.senderId || senderName;
      const amt = parseAuraAmount(gh);
      const prev = bySender.get(key) || { key, sender, senderName, total: 0 };
      prev.total += amt;
      bySender.set(key, prev);
    });
    const ranked = Array.from(bySender.values()).sort((a, b) => b.total - a.total);
    const top3 = ranked.slice(0, 3);
    const rest = ranked.slice(3);
    const podiumStyles = [
      { medal: '🥇', color: '#fde047', border: 'rgba(251,191,36,0.78)', bg: 'linear-gradient(180deg, rgba(245,158,11,0.24), rgba(15,23,42,0.92))', shadow: '0 0 18px rgba(245,158,11,0.34)' },
      { medal: '🥈', color: '#e2e8f0', border: 'rgba(203,213,225,0.72)', bg: 'linear-gradient(180deg, rgba(148,163,184,0.22), rgba(15,23,42,0.92))', shadow: '0 0 14px rgba(203,213,225,0.24)' },
      { medal: '🥉', color: '#fdba74', border: 'rgba(217,119,6,0.72)', bg: 'linear-gradient(180deg, rgba(180,83,9,0.24), rgba(15,23,42,0.92))', shadow: '0 0 14px rgba(217,119,6,0.24)' },
    ];
    const noAnim = window.ui._renderNoAnimModal ? ' no-anim' : '';
    return `
    <div class="lb-fullscreen${noAnim}" role="dialog" aria-modal="true" aria-label="Aura Sıralaması">
      <div class="lb-fs-body" style="display:flex;flex-direction:column;gap:12px;height:100%;overflow:hidden;">
        <div class="sheet-header" style="margin:0;flex-shrink:0;">
          <button type="button" class="icon-btn" aria-label="Geri" onclick="window.closeModal()">←</button>
          <div class="sheet-title" style="flex:1;margin-left:8px;color:#fbbf24;text-shadow:0 0 8px rgba(245,158,11,0.5);">✨ Aura Sıralaması</div>
          <button type="button" class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button>
        </div>
        ${ranked.length ? `
          <div style="display:grid;grid-template-columns:repeat(${top3.length}, minmax(0, 1fr));gap:8px;flex-shrink:0;">
            ${top3.map((entry, idx) => {
              const st = podiumStyles[idx];
              const clickAttr = entry.sender ? `onclick="window.openUserProfileModal('${window.SENTINEL.escAttr(entry.sender.id)}')"` : '';
              return `
              <div ${clickAttr} style="cursor:${entry.sender ? 'pointer' : 'default'};display:flex;flex-direction:column;align-items:center;gap:6px;padding:12px 6px;border-radius:16px;border:1.5px solid ${st.border};background:${st.bg};box-shadow:${st.shadow};min-width:0;text-align:center;">
                <div style="font-size:20px;line-height:1;">${st.medal}</div>
                ${entry.sender ? window.renderUserAvatar(entry.sender, 46, true) : `<span style="font-size:26px;">✨</span>`}
                <div style="font-size:12px;font-weight:800;color:${st.color};width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${window.esc(entry.senderName)}</div>
                <div style="font-size:12.5px;font-weight:800;color:#fbbf24;text-shadow:0 0 8px rgba(245,158,11,0.6);white-space:nowrap;">✨ ${entry.total.toLocaleString('tr-TR')}</div>
              </div>`;
            }).join('')}
          </div>
          ${rest.length ? `
            <div style="display:flex;flex-direction:column;gap:8px;flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;">
              ${rest.map((entry, idx) => {
                const rank = idx + 4;
                const clickAttr = entry.sender ? `onclick="window.openUserProfileModal('${window.SENTINEL.escAttr(entry.sender.id)}')"` : '';
                return `
                <div class="list-card" style="padding:10px 12px;gap:8px;border:1px solid rgba(251,191,36,0.32);background:rgba(245,158,11,0.07);">
                  <div class="list-card-left" style="flex:1;min-width:0;cursor:${entry.sender ? 'pointer' : 'default'};" ${clickAttr}>
                    <span style="font-size:12px;font-weight:800;color:#fde68a;min-width:24px;">#${rank}</span>
                    ${entry.sender ? window.renderUserAvatar(entry.sender, 38, true) : `<span style="font-size:18px;">✨</span>`}
                    <div class="list-card-title" style="font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${window.esc(entry.senderName)}</div>
                  </div>
                  <span style="font-size:13.5px;font-weight:800;color:#fbbf24;text-shadow:0 0 8px rgba(245,158,11,0.6);white-space:nowrap;flex-shrink:0;">✨ ${entry.total.toLocaleString('tr-TR')}</span>
                </div>`;
              }).join('')}
            </div>
          ` : ''}
        ` : `<div class="list-card" style="padding:14px;justify-content:center;"><span style="font-size:12px;color:var(--text-secondary);">Henüz sana Aura gönderen olmadı.</span></div>`}
      </div>
    </div>`;
  } else if (type === 'dm_aura_panel') {
    const me = window.getMe();
    const u = window.getUser(payload);
    if (!u) return '';
    const safeUid = window.SENTINEL ? window.SENTINEL.escAttr(u.id) : window.esc(u.id);
    const rawScore = typeof window.getDmAuraBondScore === 'function' ? window.getDmAuraBondScore(u.id) : 0;
    const clampedScore = Math.min(1000, rawScore);
    const pct = Math.min(100, Math.round((clampedScore / 1000) * 100));
    const usedToday = typeof window.hasSentDailyAuraToday === 'function' ? window.hasSentDailyAuraToday(u.id) : false;
    const isClose = rawScore >= 1000;
    body = `
      <div class="sheet-header">
        <div class="sheet-title" style="color:#fbbf24;text-shadow:0 0 10px rgba(245,158,11,0.55);">✨ Aura</div>
        <button type="button" class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button>
      </div>
      <div class="aura-bond-pair">
        <div class="aura-bond-user">
          ${window.renderUserAvatar(me, 56, true)}
          <div class="aura-bond-name">${window.esc(me.name || 'Sen')}</div>
        </div>
        <div class="aura-bond-curve" aria-hidden="true">
          <svg viewBox="0 0 100 32" width="100%" height="32" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M 2 16 Q 26 2, 50 16 T 98 16" stroke="#fbbf24" stroke-width="3.2" stroke-linecap="round" style="filter:drop-shadow(0 0 6px rgba(251,191,36,0.85));" />
          </svg>
        </div>
        <div class="aura-bond-user">
          ${window.renderUserAvatar(u, 56, true)}
          <div class="aura-bond-name">${window.esc(u.name || 'Kullanıcı')}</div>
        </div>
      </div>
      <div class="aura-thermo-wrap">
        <div class="aura-thermo-track" role="progressbar" aria-valuemin="0" aria-valuemax="1000" aria-valuenow="${clampedScore}">
          <div class="aura-thermo-fill" style="width:${pct}%;"></div>
        </div>
        <div class="aura-thermo-scale">
          <span>0</span>
          <span>${clampedScore} / 1000</span>
          <span>1000</span>
        </div>
      </div>
      <div style="text-align:center;font-size:12.5px;font-weight:700;color:${isClose ? '#6ee7b7' : '#fef3c7'};">
        ${isClose ? '💚 Yakın arkadaş oldunuz!' : "Yakın arkadaş olmak için 1000'e ulaş"}
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;margin-top:4px;">
        ${(() => {
          const auraMult = typeof window.getVipAuraMultiplier === 'function' ? window.getVipAuraMultiplier(me, u) : 1;
          const dailyAmt = 20 * auraMult;
          return `<button type="button" class="${usedToday ? 'btn-secondary' : 'btn-gold'}" ${usedToday ? 'disabled style="width:100%;padding:12px;font-weight:800;opacity:0.65;cursor:not-allowed;"' : 'style="width:100%;padding:12px;font-weight:800;"'} onclick="window.sendDailyDmAura('${safeUid}')">
            ${usedToday ? "✨ Bugün Auralandı (00:00'da yenilenir)" : `✨ Aurala (+${dailyAmt} Aura${auraMult > 1 ? ' • VIP 2x' : ''})`}
          </button>`;
        })()}
        <button type="button" class="btn-primary" style="width:100%;padding:12px;font-weight:800;" onclick="window.openSendGiftModal('g_rose', '', '${safeUid}')">
          🎁 Hediye Gönder
        </button>
      </div>
    `;
  } else if (type === 'family_hub') {
    const noAnim = window.ui._renderNoAnimModal ? ' no-anim' : '';
    const inner = typeof window.renderFamilyScreen === 'function' ? window.renderFamilyScreen() : '';
    return `
    <div class="lb-fullscreen${noAnim}" role="dialog" aria-modal="true" aria-label="Ailem">
      <div class="lb-fs-body" style="padding:0;height:100%;overflow:hidden;">${inner}</div>
    </div>`;
  } else if (type === 'family_marry_select') {
    const targetUid = String(payload || '');
    const target = window.getUser(targetUid);
    const me = window.getMe();
    const rings = (window.FAMILY && typeof window.FAMILY.getAvailableMarriageRings === 'function')
      ? window.FAMILY.getAvailableMarriageRings(me.id)
      : [];
    const safeTarget = window.SENTINEL ? window.SENTINEL.escAttr(targetUid) : window.esc(targetUid);
    body = `
      <div class="sheet-header">
        <div class="sheet-title">💍 Evlilik Teklifi Yüzüğü Seç</div>
        <button type="button" class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button>
      </div>
      <div style="font-size:12px;color:#e2e8f0;"><b>${window.esc(target?.name || 'Kullanıcı')}</b> kişisine evlilik teklifi göndermek için envanterinden bir yüzük seç. Teklif kabul edilirse tek yüzükle iki profilde de ortak yüzük görünür.</div>
      ${rings.length ? `
        <div style="display:flex;flex-direction:column;gap:8px;max-height:50vh;overflow-y:auto;">
          ${rings.map(r => `
            <button type="button" class="list-card" style="cursor:pointer;padding:10px 12px;border:1px solid rgba(251,191,36,0.45);" onclick="window.FAMILY.sendMarriageProposal('${safeTarget}','${window.SENTINEL.escAttr(r.id)}');window.closeModal();">
              <div class="list-card-left"><span style="font-size:24px;">${window.esc(r.icon || '💍')}</span><div><div class="list-card-title" style="font-size:13px;">${window.esc(r.name)}</div><div class="list-card-sub" style="font-size:10.5px;">Kullanıma hazır</div></div></div>
              <span class="badge-pill amber">Seç</span>
            </button>`).join('')}
        </div>
      ` : `
        <div class="list-card" style="flex-direction:column;gap:8px;padding:12px;">
          <span style="font-size:12px;color:#fde68a;">Envanterinde uygun evlilik yüzüğü yok. Önce mağazadan bir yüzük satın almalısın.</span>
          <button type="button" class="btn-gold" style="width:100%;" onclick="window.closeModal();window.FAMILY.setFamilyTab('rings');">Yüzük Mağazasına Git</button>
        </div>`}
    `;
  } else if (type === 'family_divorce_confirm') {
    const relId = String(payload || '');
    const safeRelId = window.SENTINEL ? window.SENTINEL.escAttr(relId) : window.esc(relId);
    return `<div class="exit-dialog-backdrop" onclick="if(event.target===this)window.closeModal()">
      <div class="exit-dialog-card" role="alertdialog" aria-modal="true" aria-labelledby="divorce-dialog-title">
        <div class="exit-dialog-icon">⚠️</div>
        <div id="divorce-dialog-title" class="exit-dialog-title">Boşanma teklifi göndermek istiyor musun?</div>
        <div style="font-size:11.5px;color:#cbd5e1;text-align:center;line-height:1.45;">Eşin kabul ederse hemen, aksi halde <b>7 gün (168 saat)</b> sonunda otomatik boşanma gerçekleşir. Yüzüğün eşine kilitli <b>Boşanma Yüzüğü</b> olarak devredilir.</div>
        <div class="grid-2" style="gap:10px;width:100%;">
          <button type="button" class="btn-danger" style="padding:12px;font-weight:800;" onclick="window.FAMILY.requestDivorce('${safeRelId}');window.closeModal();">Gönder</button>
          <button type="button" class="btn-secondary" style="padding:12px;font-weight:800;" onclick="window.closeModal()">Vazgeçtim</button>
        </div>
      </div>
    </div>`;
  } else if (type === 'new_post') {
    body = typeof window.renderSocialEcosystemModal === 'function' ? window.renderSocialEcosystemModal('eco_new_post') : '';
  } else if (type === 'comments') {
    const p = window.state.posts.find(x => x.id === payload);
    if (!p) return '';
    body = `
      <div class="sheet-header"><div class="sheet-title">💬 Yorumlar (${p.comments.length})</div><button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
      <div style="display:flex;flex-direction:column;gap:8px;max-height:240px;overflow-y:auto;">
        ${p.comments.length ? p.comments.map(c => `<div class="list-card"><div><div class="list-card-title" style="font-size:12px;color:var(--accent-cyan);">${window.esc(c.author)}</div><div style="font-size:12.5px;">${window.esc(c.text)}</div></div></div>`).join('') : `<div style="font-size:12px;color:var(--text-secondary);">Henüz yorum yok. İlk yorumu sen yaz!</div>`}
      </div>
      <div style="display:flex;gap:7px;">
        <input id="cm-input" class="room-chat-input" placeholder="Yorum yaz..." onkeydown="if(event.key==='Enter')window.submitComment('${p.id}')" />
        <button class="btn-primary" onclick="window.submitComment('${p.id}')">Gönder</button>
      </div>
    `;
  } else if (type === 'quests') {
    const noAnim = window.ui._renderNoAnimModal ? ' no-anim' : '';
    return `
    <div class="lb-fullscreen${noAnim}" role="dialog" aria-modal="true" aria-label="Günlük Görevler">
      <div class="lb-fs-body">
        <div class="sheet-header"><div class="sheet-title">🎯 Günlük Görevler & Etkinlikler</div><button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
        <div style="display:flex;flex-direction:column;gap:10px;">
          ${window.state.quests.map(q => {
            const done = q.progress >= q.target;
            return `<div class="list-card">
              <div class="list-card-left"><span style="font-size:24px;">${q.icon}</span><div><div class="list-card-title" style="font-size:13.5px;">${window.esc(q.title)}</div><div class="list-card-sub" style="color:#fde68a;">Ödül: +${q.reward} Loby Gold • ${q.progress}/${q.target}</div></div></div>
              ${q.claimed ? `<span class="badge-pill emerald">Alındı</span>` : done ? `<button class="btn-gold" style="padding:6px 12px;font-size:11.5px;" onclick="window.claimQuest('${q.id}')">Al</button>` : `<span class="badge-pill">Devam</span>`}
            </div>`;
          }).join('')}
        </div>
      </div>
    </div>`;
  } else if (type === 'online_friends') {
    const me = window.getMe();
    const blocked = window.state.blockedUsers || [];
    const followingIds = me.followingIds || [];
    const onlineFriends = window.state.users.filter(u => u.id !== me.id && u.online && followingIds.includes(u.id) && !blocked.includes(u.id));
    const suggestedNew = window.state.users.filter(u => u.id !== me.id && !followingIds.includes(u.id) && !blocked.includes(u.id));
    const findUserRoomInfo = u => {
      const rooms = window.state.rooms || [];
      for (const r of rooms) {
        if (Array.isArray(r.seats) && r.seats.some(s => s && s.userId === u.id)) {
          return { room: r, roleLabel: r.ownerId === u.id ? 'Oda Sahibi' : 'Koltukta' };
        }
      }
      for (const r of rooms) {
        if (Array.isArray(r.audienceIds) && r.audienceIds.includes(u.id)) {
          return { room: r, roleLabel: 'Dinleyici' };
        }
      }
      if (u.currentRoomId) {
        const cr = rooms.find(r => r.id === u.currentRoomId);
        if (cr) return { room: cr, roleLabel: 'Odada' };
      }
      return null;
    };
    const renderFriendRow = u => {
      const info = findUserRoomInfo(u);
      const rm = info ? info.room : null;
      const roomLine = rm
        ? `<div class="of-room-pill" onclick="event.stopPropagation();window.closeModal();window.joinVoiceRoom('${window.SENTINEL.escAttr(rm.id)}')" style="display:inline-flex;align-items:center;gap:5px;flex-wrap:wrap;cursor:pointer;">
             <span>🎙️ <b>${window.esc(rm.name)}</b></span>
             ${rm.roomCode ? `<span style="color:#67e8f9;font-size:9.5px;font-weight:700;">(${window.esc(rm.roomCode)})</span>` : ''}
             <span style="color:#a5f3fc;font-size:9.5px;font-weight:800;">• ${window.esc(info.roleLabel)} • Katıl →</span>
           </div>`
        : `<div class="list-card-sub" style="font-size:10.5px;color:var(--text-muted);">○ Şu an oda dışında (Lobide)</div>`;
      return `
      <div class="list-card" style="gap:10px;align-items:flex-start;">
        <div class="list-card-left" style="cursor:pointer;align-items:flex-start;min-width:0;flex:1;" onclick="window.openUserProfileModal('${window.SENTINEL.escAttr(u.id)}')">
          ${window.renderUserAvatar(u, 44, true)}
          <div style="min-width:0;display:flex;flex-direction:column;gap:4px;">
            <div class="list-card-title" style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;">
              <span>${window.esc(u.name)}</span>${window.renderGenderBadge(u)}
              <span class="badge-pill emerald" style="font-size:9px;padding:1px 6px;">Çevrimiçi</span>
            </div>
            ${roomLine}
            <div class="list-card-sub" style="font-size:10px;">ID: ${window.esc(window.getUserProfileId(u))}</div>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:5px;flex-shrink:0;">
          ${rm ? `<button class="btn-gold" style="padding:5px 10px;font-size:10.5px;" onclick="window.closeModal();window.joinVoiceRoom('${window.SENTINEL.escAttr(rm.id)}')">Odaya Gir</button>` : ''}
          <button class="btn-primary" style="padding:5px 10px;font-size:10.5px;" onclick="window.openDirectChat('${window.SENTINEL.escAttr(u.id)}')">Mesaj</button>
          <button class="btn-secondary" style="padding:5px 9px;font-size:10.5px;" onclick="window.openUserProfileModal('${window.SENTINEL.escAttr(u.id)}')">Profil</button>
        </div>
      </div>`;
    };
    const renderSuggestRow = u => {
      const info = findUserRoomInfo(u);
      const rm = info ? info.room : null;
      return `
      <div class="list-card" style="gap:10px;align-items:center;">
        <div class="list-card-left" style="cursor:pointer;min-width:0;flex:1;" onclick="window.openUserProfileModal('${window.SENTINEL.escAttr(u.id)}')">
          ${window.renderUserAvatar(u, 44, true)}
          <div style="min-width:0;">
            <div class="list-card-title" style="display:flex;align-items:center;gap:4px;flex-wrap:wrap;">
              <span>${window.esc(u.name)}</span>${window.renderGenderBadge(u)}
              <span class="badge-pill" style="font-size:9px;">Sv.${u.level}</span>
              ${u.online ? `<span class="badge-pill emerald" style="font-size:8.5px;padding:1px 5px;">Çevrimiçi</span>` : ''}
            </div>
            <div class="list-card-sub" style="font-size:10.5px;">${rm ? `💬 ${window.esc(rm.name)}${rm.roomCode ? ` (${window.esc(rm.roomCode)})` : ''}` : window.esc(u.bio || 'Yeni arkadaş önerisi')}</div>
          </div>
        </div>
        <div style="display:flex;gap:5px;flex-shrink:0;">
          <button class="btn-primary" style="padding:6px 10px;font-size:11px;" onclick="window.toggleFollow('${window.SENTINEL.escAttr(u.id)}')">Takip Et</button>
        </div>
      </div>`;
    };
    const inRoomCount = onlineFriends.filter(u => Boolean(findUserRoomInfo(u))).length;
    const noAnim = window.ui._renderNoAnimModal ? ' no-anim' : '';
    return `
    <div class="lb-fullscreen${noAnim}" role="dialog" aria-modal="true" aria-label="Çevrimiçi Arkadaşlar">
      <div class="lb-fs-body">
        <div class="sheet-header"><div class="sheet-title">🟢 Çevrimiçi Arkadaşlar (${onlineFriends.length})</div><button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
        <div style="display:flex;flex-direction:column;gap:9px;">
          ${onlineFriends.length
            ? `<div class="lb-section-lbl">Çevrimiçi Arkadaşların (${onlineFriends.length}) • ${inRoomCount} kişi odada</div>${onlineFriends.map(renderFriendRow).join('')}`
            : `<div class="list-card" style="flex-direction:column;gap:4px;padding:14px;text-align:center;">
                 <div style="font-size:13px;font-weight:700;">Şu an çevrimiçi arkadaşın yok.</div>
                 <div style="font-size:11.5px;color:var(--text-secondary);">Aşağıdan yeni arkadaşlar ekleyebilirsin!</div>
               </div>
               <div class="lb-section-lbl" style="margin-top:4px;">🤝 Yeni Arkadaş Önerileri</div>
               ${suggestedNew.length ? suggestedNew.map(renderSuggestRow).join('') : `<div class="list-card" style="font-size:12px;color:var(--text-secondary);">Tüm kullanıcıları takip ediyorsun!</div>`}`}
        </div>
      </div>
    </div>`;
  } else if (type === 'leaderboard') {
    const noAnim = window.ui._renderNoAnimModal ? ' no-anim' : '';
    return `
    <div class="lb-fullscreen${noAnim}" role="dialog" aria-modal="true" aria-label="LOBIYOGO Global Social League">
      <div class="lb-fs-body">
        ${window.renderSocialLeagueModal ? window.renderSocialLeagueModal() : ''}
      </div>
    </div>`;
  } else if (type === 'exchange') {
    body = `
      <div class="sheet-header"><div class="sheet-title">📋 Oyun Hesabı Alım Satım — İlan Panosu</div><button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
      ${window.renderExchangeBoard()}
    `;
  } else if (type === 'new_listing') {
    const draftImgs = Array.isArray(window.ui.exDraftPhotos) ? window.ui.exDraftPhotos : [];
    body = `
      <div class="sheet-header"><div class="sheet-title">📝 Yeni İlan Ver</div><button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
      <div class="exchange-disclaimer" style="font-size:11px;">
        LOBIYOGO yalnızca pano hizmeti sunar; satış, ödeme ve hesap transferi tamamen alıcı ile satıcı arasındadır.
      </div>
      <div class="field"><label>İlan Başlığı</label><input id="ex-title" type="text" value="${window.esc(window.ui.exDraftTitle || '')}" placeholder="Örn: Battle Royale Sezon Hesabı" /></div>
      <div class="grid-2">
        <div class="field"><label>Kategori</label><select id="ex-cat">${window.VEXONA_CATEGORIES.filter(c => !c.empty).map(c => `<option>${window.esc(c.name)}</option>`).join('')}</select></div>
        <div class="field"><label>Fiyat</label><input id="ex-price" type="text" value="${window.esc(window.ui.exDraftPrice || '')}" placeholder="₺500" /></div>
      </div>
      <div class="field"><label>Açıklama</label><textarea id="ex-desc" rows="2" placeholder="Hesap içeriği ve iletişim notu...">${window.esc(window.ui.exDraftDesc || '')}</textarea></div>
      <div class="field">
        <label>Oyun Hesabı Detayı (Yalnızca Metin)</label>
        <div style="font-size:11.5px;color:var(--text-secondary);padding:8px 10px;border-radius:10px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.08);">
          LobyGo metin tabanlıdır; ilanlarda fotoğraf veya video paylaşılamaz.
        </div>
      </div>
      <button class="btn-primary" style="width:100%;padding:12px;" onclick="window.submitExchangeListing()">İlanı Panoya Ekle</button>
    `;
  } else if (type === 'security') {
    const blocked = window.state.blockedUsers || [];
    const sec = window.SENTINEL.ensureSecurityState();
    body = `
      <div class="sheet-header"><div class="sheet-title">🛡️ SENTINEL X — Güvenlik Merkezi</div><button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
      <div style="background:rgba(16,185,129,0.1);border:1px solid rgba(16,185,129,0.32);border-radius:12px;padding:9px 11px;font-size:11.5px;color:#d1fae5;">
        ✅ İstemci koruma katmanı aktif (CSP, XSS kaçışı, CSPRNG, sabit zamanlı doğrulama, hız sınırı, oltalama filtresi, bot analizi ve SHA-256 hash-zincirli kayıt). Kurumsal API katmanı (<code>backend/</code>) <b>OWASP ASVS 5.0.0 / MASVS</b> ile uyumludur.
      </div>
      <div class="list-card"><div><div class="list-card-title">İki Aşamalı Doğrulama (2FA / TOTP)</div><div class="list-card-sub">RFC 6238 TOTP & Opsiyonel Passkey (WebAuthn API hazır)</div></div><button class="${sec.twoFAEnabled ? 'badge-pill emerald' : 'badge-pill rose'}" onclick="window.toggle2FA()">${sec.twoFAEnabled ? 'Aktif' : 'Kapalı'}</button></div>
      <div class="list-card"><div><div class="list-card-title">Hesap Koruma & Kurtarma</div><div class="list-card-sub">E-posta/Telefon doğrulama • Geçici kilit (5 hata / 15 dk) • Yeniden doğrulama (Re-auth) • Tek kullanımlık sıfırlama</div></div><button class="btn-secondary" style="padding:5px 9px;font-size:11px;white-space:nowrap;" onclick="window.generateRecoveryCodesUI()">Kurtarma Kodu</button></div>
      ${(window.ui && window.ui.recoveryCodesPreview) ? `
        <div style="background:rgba(245,158,11,0.1);border:1px solid rgba(245,158,11,0.35);border-radius:12px;padding:9px 11px;font-size:11px;">
          <div style="font-weight:700;color:#fde68a;margin-bottom:5px;">🔑 Tek Kullanımlık Kurtarma Kodları (Demo Önizleme)</div>
          <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:4px;font-family:monospace;color:#f8fafc;">
            ${window.ui.recoveryCodesPreview.map(c => `<span>${window.esc(c)}</span>`).join('')}
          </div>
          <div style="font-size:10px;color:var(--text-secondary);margin-top:4px;">Üretimde sunucuda yalnızca SHA-256 özetleri saklanır.</div>
        </div>
      ` : ''}
      <div class="list-card"><div><div class="list-card-title">E2EE Mesaj & Oda Güvenliği</div><div class="list-card-sub">Zarf: <code>signal-x3dh-dr-v1</code> • Bildirimler içerik gizler</div></div><button class="btn-secondary" style="padding:5px 9px;font-size:11px;white-space:nowrap;" onclick="window.runE2EEDemoTest()">E2EE Test</button></div>
      <div class="list-card"><div><div class="list-card-title">Ödeme & Para Hareketi Güvenliği</div><div class="list-card-sub">Double-Entry Ledger • <code>Idempotency-Key</code> • Webhook HMAC • Çekim limiti & 2. Admin Onayı (Maker-Checker)</div></div><span class="badge-pill emerald">Aktif</span></div>
      <div class="list-card"><div><div class="list-card-title">Play Store & Gizlilik Uyumu</div><div class="list-card-sub">API 36 (Android 16) • HTTPS Network Config • <code>debuggable=false</code> • Play Integrity / Billing / RTDN API hazır</div></div><span class="badge-pill emerald">API 36</span></div>
      <div class="grid-2" style="gap:6px;">
        <a class="btn-secondary" style="text-align:center;text-decoration:none;font-size:11px;padding:7px 8px;" href="legal/privacy-policy.html">📜 KVKK &amp; Gizlilik</a>
        <a class="btn-secondary" style="text-align:center;text-decoration:none;font-size:11px;padding:7px 8px;" href="legal/terms.html">⚖️ Kullanım &amp; 5651 Künye</a>
        <a class="btn-secondary" style="text-align:center;text-decoration:none;font-size:11px;padding:7px 8px;" href="legal/copyright.html">©️ Telif &amp; Uyar-Kaldır</a>
        <a class="btn-secondary" style="text-align:center;text-decoration:none;font-size:11px;padding:7px 8px;" href="legal/distance-sales.html">💳 Mesafeli Satış &amp; İade</a>
        <a class="btn-secondary" style="text-align:center;text-decoration:none;font-size:11px;padding:7px 8px;" href="legal/child-safety.html">🛡️ Çocuk Güvenliği (CSAE)</a>
        <a class="btn-secondary" style="text-align:center;text-decoration:none;font-size:11px;padding:7px 8px;" href="legal/account-deletion.html">🗑️ Hesap Silme Bilgisi</a>
      </div>
      <button class="btn-secondary" style="width:100%;font-size:11.5px;border-color:rgba(244,63,94,0.4);color:#fecdd3;" onclick="window.openSafetyFeedback()">🚨 Güvenlik / CSAE Endişesi Bildir</button>
      <div class="list-card"><div><div class="list-card-title">Çocuk & Hassas Kullanıcı Koruması</div><div class="list-card-sub">Varsayılan sıkı gizlilik ve mesaj filtresi</div></div><button class="${sec.minorProtection ? 'badge-pill cyan' : 'badge-pill'}" onclick="window.toggleMinorProtection()">${sec.minorProtection ? 'Açık' : 'Kapalı'}</button></div>
      <div class="list-card"><div><div class="list-card-title">Dosya / Medya Yükleme Politikası</div><div class="list-card-sub">LobyGo tamamen metin tabanlıdır; fotoğraf/video yükleme kapalıdır</div></div><span class="badge-pill emerald">Kapalı</span></div>

      <div class="field">
        <label>Güvenli Bağlantı Kontrolü (<code>https://</code> / Oltalama Engel)</label>
        <div style="display:flex;gap:6px;">
          <input id="sec-url-check" type="url" placeholder="https://ornek.com" style="flex:1;" />
          <button class="btn-secondary" style="padding:0 11px;font-size:11.5px;white-space:nowrap;" onclick="window.checkExternalUrlSafety()">Kontrol Et</button>
        </div>
      </div>

      <div style="display:flex;align-items:center;justify-content:space-between;">
        <span style="font-size:12px;font-weight:700;color:var(--text-secondary);">Aktif Oturumlar (${sec.sessions.length})</span>
        ${sec.sessions.length > 1 ? `<button style="font-size:11px;color:var(--accent-rose);font-weight:700;" onclick="window.revokeOtherSessions()">Diğerlerini Kapat</button>` : ''}
      </div>
      <div style="display:flex;flex-direction:column;gap:7px;">
        ${sec.sessions.map(s => `<div class="list-card" style="padding:8px 11px;"><div><div class="list-card-title" style="font-size:12px;">${window.esc(s.device)} ${s.current ? '<span class="badge-pill emerald">Bu Cihaz</span>' : ''}</div><div class="list-card-sub">${window.esc(s.location)} • ${window.esc(s.lastActive)}</div></div>${s.current ? '' : `<button class="btn-danger" style="padding:4px 8px;font-size:10.5px;" onclick="window.revokeSession('${s.id}')">Kapat</button>`}</div>`).join('')}
      </div>

      ${blocked.length ? `
        <div style="font-size:12px;font-weight:700;color:var(--text-secondary);">Engellenen Kullanıcılar (${blocked.length})</div>
        ${blocked.map(uid => { const bu = window.getUser(uid); return `<div class="list-card"><span style="font-size:12.5px;">${window.esc(bu.name)}</span><button class="btn-secondary" style="padding:4px 9px;font-size:11px;" onclick="window.unblockUser('${uid}')">Engeli Kaldır</button></div>`; }).join('')}
      ` : ''}

      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
        <span style="font-size:12px;font-weight:700;color:var(--text-secondary);">Hash-Zincirli Güvenlik Günlüğü</span>
        <button class="btn-secondary" style="padding:4px 9px;font-size:10.5px;" onclick="window.verifySecurityChain()">🔗 Zinciri Doğrula</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:6px;max-height:150px;overflow-y:auto;">
        ${sec.events.slice(0, 6).map(ev => `<div class="list-card" style="padding:7px 10px;"><div style="min-width:0;"><div style="font-size:11px;font-weight:700;color:${ev.severity === 'YÜKSEK' ? '#fda4af' : ev.severity === 'ORTA' ? '#fde68a' : '#a5f3fc'};">[${ev.time}] ${window.esc(ev.type)} • ${window.esc(ev.severity)}</div><div class="list-card-sub" style="white-space:normal;">${window.esc(ev.summary)}</div><div style="font-size:9.5px;color:var(--text-muted);font-family:monospace;">sha256:${window.esc(ev.hash)}</div></div></div>`).join('')}
      </div>

      <div class="grid-2">
        <button class="btn-secondary" onclick="window.SENTINEL.exportUserDataKVKK()">📥 KVKK Veri İndir</button>
        <button class="btn-danger" onclick="window.deleteMyAccount()">🗑️ Hesabı & Verileri Sil</button>
      </div>
    `;
  } else if (type === 'admin') {
    const sec = window.SENTINEL.ensureSecurityState();
    if (!sec.adminUnlocked) {
      body = `
        <div class="sheet-header"><div class="sheet-title">🔐 Yönetici Yeniden Doğrulama</div><button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
        <p style="font-size:12.5px;color:var(--text-secondary);">Sentinel X gereği yönetici işlemleri için ek doğrulama gerekir. (Demo doğrulama kodu: <b>2026</b> — üretimde sunucu tarafı RBAC + Passkey/TOTP kullanılır.)</p>
        <div class="field"><label>2FA / Güvenlik Kodu</label><input id="adm-pin" type="password" placeholder="••••" onkeydown="if(event.key==='Enter')window.unlockAdminPanel()" /></div>
        <button class="btn-primary" style="width:100%;padding:12px;" onclick="window.unlockAdminPanel()">Doğrula ve Paneli Aç</button>
      `;
    } else {
    const at = window.state.adminTab || 'overview';
    body = `
      <div class="sheet-header"><div class="sheet-title">🛡️ Yönetici Kontrol Paneli</div><div style="display:flex;gap:6px;"><button class="btn-secondary" style="padding:4px 9px;font-size:11px;" onclick="window.lockAdminPanel()">🔒 Kilitle</button><button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div></div>
      <div class="pill-tabs" style="margin-bottom:0;">
        <button class="pill-tab ${at === 'overview' ? 'active' : ''}" onclick="window.setAdminTab('overview')">Özet</button>
        <button class="pill-tab ${at === 'users' ? 'active' : ''}" onclick="window.setAdminTab('users')">Kullanıcılar</button>
        <button class="pill-tab ${at === 'reports' ? 'active' : ''}" onclick="window.setAdminTab('reports')">Şikâyetler</button>
        <button class="pill-tab ${at === 'exchange' ? 'active' : ''}" onclick="window.setAdminTab('exchange')">İlan Onay</button>
        <button class="pill-tab ${at === 'flappy_revenue' ? 'active' : ''}" onclick="window.setAdminTab('flappy_revenue')">Gelir & Fiyat</button>
        <button class="pill-tab ${at === 'store' ? 'active' : ''}" onclick="window.setAdminTab('store')">Mağaza</button>
        <button class="pill-tab ${at === 'events' ? 'active' : ''}" onclick="window.setAdminTab('events')">Etkinlik</button>
        <button class="pill-tab ${at === 'global' ? 'active' : ''}" onclick="window.setAdminTab('global')">🌐 Global</button>
      </div>
      ${at === 'flappy_revenue' ? (window.renderFlappyAdminRevenueTab ? window.renderFlappyAdminRevenueTab() : '<div class="list-card">Gelir modülü yüklenemedi.</div>') : at === 'overview' ? `
        <div class="kpi-grid">
          <div class="kpi-card"><div class="kpi-num">${window.state.users.length}</div><div class="kpi-lbl">Aktif Kullanıcı</div></div>
          <div class="kpi-card"><div class="kpi-num">${window.state.rooms.length}</div><div class="kpi-lbl">Toplu Oda</div></div>
          <div class="kpi-card"><div class="kpi-num">${window.state.reports.length}</div><div class="kpi-lbl">Açık Şikâyet</div></div>
          <div class="kpi-card"><div class="kpi-num">${window.state.exchangeListings.filter(x => x.status !== 'Onaylı').length}</div><div class="kpi-lbl">Bekleyen İlan</div></div>
        </div>
        <div style="font-size:12px;font-weight:700;color:var(--text-secondary);">Son Yönetim Kayıtları</div>
        ${window.state.auditLogs.slice(0, 5).map(l => `<div class="list-card" style="padding:8px 10px;"><span style="font-size:11.5px;color:var(--text-secondary);">[${l.time}] ${window.esc(l.text)}</span></div>`).join('')}
      ` : at === 'users' ? `
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${window.state.users.map(u => `<div class="list-card"><div class="list-card-left">${window.renderUserAvatar(u, 32, false)}<div><div class="list-card-title" style="font-size:12.5px;">${window.esc(u.name)}</div><div class="list-card-sub">Sv.${u.level} • ${u.orbs ?? 0} Loby Gold</div></div></div><button class="btn-secondary" style="padding:4px 9px;font-size:11px;" onclick="window.showToast('${window.SENTINEL.escAttr(u.name)} hesabı denetlendi')">İncele</button></div>`).join('')}
        </div>
      ` : at === 'reports' ? `
        <button class="btn-primary" style="width:100%;padding:10px;margin-bottom:8px;" onclick="window.openModal('moderation_center')">🛡️ Şikâyet ve Moderasyon Merkezi (13 Bölüm)</button>
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${window.state.reports.map(r => `<div class="list-card"><div><div class="list-card-title" style="font-size:12.5px;">${window.esc(r.target)}</div><div class="list-card-sub">${window.esc(r.reason)} • ${r.date}</div></div><button class="btn-primary" style="padding:5px 9px;font-size:11px;" onclick="window.resolveReport('${r.id}')">Çöz</button></div>`).join('') || `<div class="list-card">Açık şikâyet yok!</div>`}
        </div>
      ` : at === 'store' ? (() => {
        const gh = window.state.giftHistory || [];
        const totalSpent = gh.reduce((s, x) => s + (x.totalCost || 0), 0);
        return `
        <div class="kpi-grid">
          <div class="kpi-card"><div class="kpi-num">${(window.LOBI_GIFTS_CATALOG || []).length}</div><div class="kpi-lbl">Hediye</div></div>
          <div class="kpi-card"><div class="kpi-num">16</div><div class="kpi-lbl">Kategori</div></div>
          <div class="kpi-card"><div class="kpi-num">${gh.length}</div><div class="kpi-lbl">Gönderim</div></div>
          <div class="kpi-card"><div class="kpi-num">${totalSpent.toLocaleString('tr-TR')}</div><div class="kpi-lbl">Loby Gold Hacmi</div></div>
        </div>
        <div class="field"><label>Yeni Hediye Adı</label><input id="adm-gw-name" type="text" placeholder="Örn: Bayram Yıldızı" /></div>
        <div class="grid-2">
          <div class="field"><label>Kategori</label>
            <select id="adm-gw-cat">${(window.LOBI_GIFT_CATS || []).filter(c => c.id !== 'all' && c.id !== 'fav').map(c => `<option value="${c.id}">${c.icon} ${window.esc(c.name)}</option>`).join('')}</select>
          </div>
          <div class="field"><label>İkon</label><input id="adm-gw-icon" type="text" value="💎" /></div>
        </div>
        <div class="field"><label>Fiyat (1 – 100.000 Loby Gold)</label><input id="adm-gw-cost" type="number" min="1" max="100000" value="300" /></div>
        <button class="btn-primary" onclick="window.adminAddGiftWorld()">🎁 Hediye Kataloğuna Ekle</button>`;
      })() : at === 'events' ? `
        <div class="field"><label>Yeni Görev / Etkinlik Başlığı</label><input id="adm-q-title" type="text" placeholder="Örn: Hafta Sonu Turnuvasına Katıl" /></div>
        <div class="field"><label>Ödül (Loby Gold)</label><input id="adm-q-reward" type="number" value="400" /></div>
        <button class="btn-gold" onclick="window.adminAddQuest()">Etkinlik / Görev Yayınla</button>
      ` : at === 'global' ? (() => {
        const langs = window.LOBI_LANGUAGES || [];
        const curs = window.LOBI_CURRENCIES || [];
        const hist = window.state.paymentHistory || [];
        return `
        <div class="kpi-grid">
          <div class="kpi-card"><div class="kpi-num">${langs.filter(l => l.enabled).length}/${langs.length}</div><div class="kpi-lbl">Aktif Dil</div></div>
          <div class="kpi-card"><div class="kpi-num">${curs.filter(c => c.active).length}</div><div class="kpi-lbl">ISO 4217 Kur</div></div>
          <div class="kpi-card"><div class="kpi-num">${hist.filter(h => h.status === 'paid').length}</div><div class="kpi-lbl">Başarılı Ödeme</div></div>
          <div class="kpi-card"><div class="kpi-num">${hist.filter(h => h.status === 'refunded').length}</div><div class="kpi-lbl">İade</div></div>
        </div>
        <div style="font-size:11.5px;font-weight:700;color:var(--text-secondary);">Ödeme Sağlayıcı Bağlantı Durumu</div>
        <div style="display:flex;flex-direction:column;gap:6px;">
          <div class="list-card" style="padding:7px 10px;"><span style="font-size:12px;">iyzico (TR)</span><span class="badge-pill amber">API Anahtarı Bekliyor</span></div>
          <div class="list-card" style="padding:7px 10px;"><span style="font-size:12px;">Stripe (Global)</span><span class="badge-pill amber">API Anahtarı Bekliyor</span></div>
          <div class="list-card" style="padding:7px 10px;"><span style="font-size:12px;">Google Play Billing</span><span class="badge-pill amber">Hizmet Hesabı Bekliyor</span></div>
          <div class="list-card" style="padding:7px 10px;"><span style="font-size:12px;">Apple IAP</span><span class="badge-pill amber">Shared Secret Bekliyor</span></div>
        </div>
        <div style="font-size:11.5px;font-weight:700;color:var(--text-secondary);">Diller (Aç / Kapat)</div>
        <div style="display:flex;flex-wrap:wrap;gap:5px;max-height:140px;overflow-y:auto;">
          ${langs.map(l => `<button class="pill-tab ${l.enabled ? 'active' : ''}" style="font-size:10.5px;padding:4px 8px;" onclick="window.adminToggleGlobalLang('${l.code}')">${window.esc(l.code.toUpperCase())} ${l.dir === 'rtl' ? '⇄' : ''}</button>`).join('')}
        </div>`;
      })() : `
        <div style="display:flex;flex-direction:column;gap:8px;">
          <button class="btn-primary" style="width:100%;padding:10px;margin-bottom:4px;" onclick="window.openModal('mkt_admin')">🛠️ Mağaza Yönetimi (Paketler, Politika, Şikâyetler)</button>
          ${window.state.exchangeListings.map(ex => `<div class="list-card"><div><div class="list-card-title" style="font-size:12px;">${window.esc(ex.title)}</div><div class="list-card-sub">${window.esc(ex.category || '')} • ${window.esc(ex.status || 'active')}</div></div><button class="btn-secondary" style="padding:5px 10px;font-size:11px;" onclick="window.openModal('mkt_admin')">Yönet</button></div>`).join('')}
        </div>
      `}
    `;
    }
  } else if (type === 'global_settings') {
    const prefs = window.getGlobalPrefs();
    const langs = (window.LOBI_LANGUAGES || []).filter(l => l.enabled);
    const curs = (window.LOBI_CURRENCIES || []).filter(c => c.active);
    const countries = window.LOBI_COUNTRIES || [];
    body = `
      <div class="sheet-header"><div class="sheet-title">🌐 ${window.esc(window.t('global_title'))}</div><button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
      <div class="field"><label>Uygulama Dili (${langs.length} dil — RTL dahil)</label>
        <select onchange="window.updateGlobalPref({ lang: this.value })">
          ${langs.map(l => `<option value="${l.code}" ${prefs.lang === l.code ? 'selected' : ''}>${window.esc(l.nativeName)} (${l.code})${l.dir === 'rtl' ? ' — RTL' : ''}</option>`).join('')}
        </select>
      </div>
      <div class="grid-2">
        <div class="field"><label>Ülke</label>
          <select onchange="const c=(window.LOBI_COUNTRIES||[]).find(x=>x.code===this.value);window.updateGlobalPref({country:this.value,currency:c?c.currency:undefined})">
            ${countries.map(c => `<option value="${c.code}" ${prefs.country === c.code ? 'selected' : ''}>${c.flag} ${window.esc(c.name)}</option>`).join('')}
          </select>
        </div>
        <div class="field"><label>Para Birimi (ISO 4217)</label>
          <select onchange="window.updateGlobalPref({ currency: this.value })">
            ${curs.map(c => `<option value="${c.code}" ${prefs.currency === c.code ? 'selected' : ''}>${c.code} — ${window.esc(c.symbol)}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="list-card" style="padding:9px 11px;">
        <div><div class="list-card-title" style="font-size:12.5px;">Otomatik Mesaj Çevirisi</div><div class="list-card-sub">Farklı dillerdeki sohbet mesajlarını çevir</div></div>
        <button class="${prefs.autoTranslate ? 'btn-primary' : 'btn-secondary'}" style="padding:5px 10px;font-size:11px;" onclick="window.updateGlobalPref({ autoTranslate: ${!prefs.autoTranslate} })">${prefs.autoTranslate ? 'Açık' : 'Kapalı'}</button>
      </div>
      <div class="list-card" style="padding:9px 11px;">
        <div><div class="list-card-title" style="font-size:12.5px;">Saat Formatı & Bölge</div><div class="list-card-sub">${window.esc(prefs.timezone || 'UTC')} • ${prefs.clock24h ? '24 saat' : '12 saat'}</div></div>
        <button class="btn-secondary" style="padding:5px 10px;font-size:11px;" onclick="window.updateGlobalPref({ clock24h: ${!prefs.clock24h} })">${prefs.clock24h ? '24s' : '12s'}</button>
      </div>
      <div class="list-card" style="padding:9px 11px;">
        <div><div class="list-card-title" style="font-size:12.5px;">Ülke & Dil Görünürlüğü</div><div class="list-card-sub">${prefs.publicRegion !== false ? 'Profilde herkese açık' : 'Gizli (yalnızca sen)'}</div></div>
        <button class="btn-secondary" style="padding:5px 10px;font-size:11px;" onclick="window.updateGlobalPref({ publicRegion: ${prefs.publicRegion === false} })">${prefs.publicRegion !== false ? 'Açık' : 'Gizli'}</button>
      </div>
    `;
  } else if (type === 'global_checkout') {
    const q = window.quoteGlobalPack(window.ui.checkoutPackId || 'lobi_500');
    const selectedMethod = window.ui.checkoutMethod || q.methods[0];
    const hist = (window.state.paymentHistory || []).slice(0, 4);
    body = `
      <div class="sheet-header"><div class="sheet-title">💳 Google Play — Loby Gold</div><button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
      <div class="list-card" style="flex-direction:column;align-items:stretch;gap:6px;padding:12px;">
        <div style="display:flex;justify-content:space-between;font-size:13px;"><strong>${q.pack.coins.toLocaleString('tr-TR')} Loby Gold ${q.pack.bonus ? `(+${q.pack.bonus} Bonus)` : ''}</strong><span>${window.esc(q.displaySubtotal)}</span></div>
        <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text-secondary);"><span>Vergi (%${Math.round(q.taxRate * 100)})</span><span>${window.esc(q.displayTax)}</span></div>
        <div style="display:flex;justify-content:space-between;font-size:14.5px;font-weight:800;color:#fde68a;border-top:1px solid var(--border-subtle);padding-top:6px;"><span>Toplam (${window.esc(q.currency)})</span><span>${window.esc(q.displayTotal)}</span></div>
      </div>
      <div style="font-size:11.5px;font-weight:700;color:var(--text-secondary);">Ülkenizde Desteklenen Ödeme Yöntemleri (${window.esc(q.country)})</div>
      <div style="display:flex;flex-direction:column;gap:6px;">
        ${q.methods.map(m => `<button class="${selectedMethod === m ? 'btn-primary' : 'btn-secondary'}" style="justify-content:space-between;padding:9px 12px;font-size:12px;" onclick="window.ui.checkoutMethod='${window.SENTINEL.escAttr(m)}';window.renderOverlays();"><span>${window.esc(m)}</span><span>${selectedMethod === m ? '✓' : ''}</span></button>`).join('')}
      </div>
      <div style="font-size:10.5px;color:#cbd5f5;background:rgba(15,23,42,0.82);border:1px solid rgba(148,163,255,0.28);border-radius:10px;padding:8px 10px;line-height:1.45;">
        <b>Ön Bilgilendirme (6502 TKHK):</b> Bu paket tek seferlik dijital içeriktir; <b>otomatik yenileme yapılmaz</b>. Mesafeli Sözleşmeler Yön. m.15/ğ uyarınca anında teslim edilen dijital içeriklerde cayma hakkı kullanılamaz. Hatalı veya mükerrer işlemlerde iade talebi için <a href="legal/distance-sales.html" style="color:#67e8f9;">Mesafeli Satış &amp; İade Politikası</a>'nı inceleyin.
      </div>
      <label style="display:flex;align-items:flex-start;gap:8px;font-size:11px;color:#e2e8f0;line-height:1.4;cursor:pointer;">
        <input id="gc-legal-ok" type="checkbox" style="margin-top:2px;accent-color:#f59e0b;" />
        <span><a href="legal/distance-sales.html" style="color:#67e8f9;">Ön Bilgilendirme Formu ve Mesafeli Satış Sözleşmesi</a>'ni okudum, onaylıyorum.</span>
      </label>
      <button class="btn-gold" style="width:100%;padding:12px;font-size:13.5px;" onclick="window.confirmGlobalCheckout('${q.pack.id}','${window.SENTINEL.escAttr(selectedMethod)}')">Ödemeyi Onayla (${window.esc(q.displayTotal)})</button>
      <p style="font-size:10.5px;color:var(--text-muted);text-align:center;">Kart bilgisi saklanmaz. Üretimde imzalı webhook + idempotency + çift taraflı ledger doğrulaması zorunludur.</p>
      ${hist.length ? `<div style="font-size:11px;font-weight:700;color:var(--text-secondary);">Son Ödeme Geçmişi</div>${hist.map(h => `<div class="list-card" style="padding:7px 10px;font-size:11px;"><span>${window.esc(h.orderId)} • ${h.coins} Loby Gold</span><span style="color:#6ee7b7;">${window.esc(h.displayTotal)}</span></div>`).join('')}` : ''}
    `;
  } else if (type === 'gw_confirm') {
    const cfg = window.ui.gwConfirm || { giftId: 'gw_single_heart', recipientId: '', qty: 1 };
    const gift = (window.LOBI_GIFTS_CATALOG || []).find(g => g.id === cfg.giftId) || window.LOBI_GIFTS_CATALOG[0];
    const tier = window.getGiftAnimTier(gift.cost);
    const qty = Math.max(1, Math.min(99, Number(cfg.qty) || 1));
    const total = gift.cost * qty;
    const me = window.getMe();
    const others = window.state.users.filter(u => u.id !== me.id);
    const mode = window.getGiftAnimMode();
    body = `
      <div class="sheet-header"><div class="sheet-title">🎁 Hediye Gönderim Onayı</div><button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
      <div class="list-card" style="justify-content:center;flex-direction:column;gap:5px;padding:14px;text-align:center;">
        <div style="font-size:52px;cursor:pointer;" onclick="window.playGiftWorldAnimation(window.LOBI_GIFTS_CATALOG.find(x=>x.id==='${gift.id}'))">${gift.icon}</div>
        <div style="font-weight:800;font-size:15px;">${window.esc(gift.name)}</div>
        <span class="badge-pill ${tier.level >= 5 ? 'amber' : 'rose'}">Seviye ${tier.level} • ${tier.label} Animasyon</span>
      </div>
      <div class="grid-2">
        <div class="field"><label>Alıcı Kullanıcı</label>
          <select onchange="window.ui.gwConfirm.recipientId=this.value;">
            ${others.map(u => `<option value="${u.id}" ${cfg.recipientId===u.id?'selected':''}>${window.esc(u.name)}</option>`).join('')}
          </select>
        </div>
        <div class="field"><label>Miktar</label>
          <select onchange="window.ui.gwConfirm.qty=Number(this.value);window.renderOverlays();">
            ${[1, 3, 5, 10, 25, 99].map(n => `<option value="${n}" ${qty===n?'selected':''}>×${n}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="list-card" style="padding:10px 12px;">
        <span style="font-size:12.5px;color:var(--text-secondary);">Toplam Maliyet</span>
        <strong style="font-size:15px;color:#fde68a;">${total.toLocaleString('tr-TR')} Loby Gold</strong>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;color:var(--text-secondary);">
        <span>Bakiye: ${(me.orbs||0).toLocaleString('tr-TR')} Loby Gold</span>
        <span>Animasyon: <button style="color:#22e6ff;font-weight:700;" onclick="window.setGiftAnimMode('${mode==='full'?'reduced':mode==='reduced'?'off':'full'}')">${mode==='full'?'Tam':mode==='reduced'?'Azaltılmış':'Kapalı'}</button></span>
      </div>
      <button class="btn-gold" style="width:100%;padding:12px;font-size:13.5px;" onclick="window.confirmGiftWorldSend()">${(me.orbs||0) < total ? 'Yetersiz Loby Gold — Mağazaya Git' : `Onayla ve Gönder (${total.toLocaleString('tr-TR')} Loby Gold)`}</button>
      <p style="font-size:10px;color:var(--text-muted);text-align:center;">Hediyeler eğlence amaçlı sanal içeriktir; gerçek para kazancı veya nakde çevirme vaadi içermez.</p>
    `;
  } else if (type === 'couple_hub') {
    const me = window.getMe();
    const others = window.state.users.filter(u => u.id !== me.id);
    const rings = (window.LOBI_GIFTS_CATALOG || []).filter(g => g.isRing);
    const c = window.state.virtualCouple;
    body = `
      <div class="sheet-header"><div class="sheet-title">💍 LOBI Çiftler & Sanal Evlilik</div><button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
      <div class="exchange-disclaimer" style="font-size:11px;">Bu özellik yalnızca uygulama içi sanal ilişki ve eğlence özelliğidir; gerçek/hukuki evlilik anlamına gelmez. Her aşamada iki tarafın açık rızası gerekir.</div>
      ${c ? `
        <div class="list-card" style="flex-direction:column;gap:8px;padding:12px;text-align:center;border-color:rgba(244,114,182,0.5);">
          <div style="font-size:40px;">${c.ringIcon || '💍'}</div>
          <div style="font-weight:800;font-size:14.5px;">${window.esc(me.name)} & ${window.esc(c.partnerName)}</div>
          <span class="badge-pill rose">${c.stage==='married'?'Sanal Evli':c.stage==='engaged'?'Sanal Nişanlı':c.stage==='dating'?'Sanal Çift':'Teklif Bekliyor'} • ${window.esc(c.ringName)}</span>
          <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center;margin-top:4px;">
            ${c.stage==='pending' ? `<button class="btn-primary" style="padding:6px 12px;font-size:11.5px;" onclick="window.acceptVirtualCoupleDemo('dating')">Kabul Et (Demo)</button>` : ''}
            ${c.stage==='dating' ? `<button class="btn-gold" style="padding:6px 12px;font-size:11.5px;" onclick="window.acceptVirtualCoupleDemo('engaged')">Sanal Nişan</button>` : ''}
            ${c.stage==='engaged' ? `<button class="btn-gold" style="padding:6px 12px;font-size:11.5px;" onclick="window.acceptVirtualCoupleDemo('married')">Sanal Evlilik Töreni</button>` : ''}
            <button class="btn-secondary" style="padding:6px 12px;font-size:11.5px;" onclick="window.endVirtualCoupleUI()">İlişkiyi Sonlandır</button>
          </div>
        </div>
      ` : `
        <div class="field"><label>Teklif Gönderilecek Kullanıcı</label>
          <select id="cpl-target">${others.map(u => `<option value="${u.id}">${window.esc(u.name)}</option>`).join('')}</select>
        </div>
        <div class="field"><label>Özel Yüzük Koleksiyonu (10 Yüzük)</label>
          <select id="cpl-ring">${rings.map(r => `<option value="${r.id}">${r.icon} ${window.esc(r.name)} — ${r.cost.toLocaleString('tr-TR')} Loby Gold</option>`).join('')}</select>
        </div>
        <button class="btn-primary" style="width:100%;padding:11px;" onclick="window.sendCoupleProposalUI(document.getElementById('cpl-target').value,document.getElementById('cpl-ring').value)">💍 Romantik Teklif Gönder</button>
      `}
    `;
  } else if (type === 'edit_profile') {
    const me = window.getMe();
    const noAnim = window.ui._renderNoAnimModal ? ' no-anim' : '';
    const DAY_MS = 24 * 60 * 60 * 1000;
    const elapsed = Date.now() - (me.lastNameChangeMs || 0);
    const freeReady = !me.lastNameChangeMs || elapsed >= 7 * DAY_MS;
    const daysLeft = freeReady ? 0 : Math.ceil((7 * DAY_MS - elapsed) / DAY_MS);
    const nameHint = freeReady
      ? `<span style="color:#34d399;font-size:10.5px;font-weight:700;">Haftada 1 ücretsiz hak: Hazır ✓</span>`
      : `<span style="color:#fde68a;font-size:10.5px;font-weight:700;">Sonraki ücretsiz: ${daysLeft} gün • Hemen: ${window.VEXONA_ICONS.orb(12)} 1.000 Loby Gold</span>`;
    return `<div class="lb-fullscreen${noAnim}" role="dialog" aria-modal="true" aria-label="Profili Düzenle">
      <div class="lb-fs-body" style="display:flex;flex-direction:column;gap:12px;height:100%;overflow-y:auto;padding:14px 16px 28px;">
        <div class="sheet-header"><div class="sheet-title">✏️ Profili Düzenle</div><button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
        <div class="list-card" style="justify-content:space-between;align-items:center;">
          <div class="list-card-left">
            ${window.renderUserAvatar(me, 48, true)}
            <div>
              <div class="list-card-title" style="font-size:12.5px;">Profil Fotoğrafı</div>
              <div class="list-card-sub">Fotoğraf yükleme/değiştirme ücretsiz • ID: ${window.esc(me.profileId || 'VX-100101')}</div>
            </div>
          </div>
          <div style="display:flex;gap:6px;">
            <label class="btn-primary" style="padding:5px 9px;font-size:11px;cursor:pointer;white-space:nowrap;">📷 Seç<input type="file" hidden accept="image/jpeg,image/png,image/webp,image/gif" onchange="window.uploadProfilePhoto(this.files[0]);this.value=''" /></label>
            ${(me.photoThumbUrl || me.photoUrl) ? `<button class="btn-secondary" style="padding:5px 8px;font-size:11px;" onclick="window.removeProfilePhoto()">Sil</button>` : ''}
          </div>
        </div>
        <div class="field">
          <label style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;"><span>Görünen Ad</span>${nameHint}</label>
          <input id="ep-name" type="text" maxlength="32" value="${window.esc(me.name)}" />
        </div>
        <div class="field"><label>Kullanıcı Adı</label><input id="ep-user" type="text" maxlength="24" value="${window.esc(me.username)}" /></div>
        <div class="field"><label>Biyografi</label><textarea id="ep-bio" rows="3" maxlength="160">${window.esc(me.bio)}</textarea></div>
        <button class="btn-primary" style="width:100%;padding:13px;margin-top:4px;" onclick="window.saveProfileEdit()">Değişiklikleri Kaydet</button>
        <div style="font-size:10px;color:var(--text-muted);text-align:center;margin-top:4px;">Veri işleme hakkında: <a href="legal/privacy-policy.html" style="color:#67e8f9;">Gizlilik &amp; KVKK Aydınlatma Metni</a></div>
      </div>
    </div>`;
  } else if (type === 'lucky_wheel') {
    const today = new Date().toISOString().slice(0, 10);
    const wheelReady = window.state.luckyWheelLastDate !== today;
    const prizes = window.VEXONA_WHEEL_PRIZES || [];
    const angle = window.ui.wheelAngle || 0;
    const sliceDeg = 360 / Math.max(1, prizes.length);
    const stops = prizes.map((p, i) => `${p.color} ${i * sliceDeg}deg ${(i + 1) * sliceDeg}deg`).join(', ');
    body = `
      <div class="sheet-header"><div class="sheet-title">🎡 Günlük Şans Çarkı</div><button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
      <p style="font-size:12px;color:var(--text-secondary);text-align:center;">Her gün 1 ücretsiz dönüşle +500 Loby Gold\'a kadar kazanabilirsin! (İstemci simülasyonu)</p>
      <div class="wheel-stage">
        <div class="wheel-pointer">▼</div>
        <div class="wheel-disc" id="lucky-wheel-disc" style="background:conic-gradient(${stops});transform:rotate(${angle}deg);">
          ${prizes.map((p, i) => {
            const rot = i * sliceDeg + sliceDeg / 2;
            return `<span class="wheel-lbl" style="transform:rotate(${rot}deg) translateY(-76px);">${window.esc(p.label.replace(' Loby Gold',''))}</span>`;
          }).join('')}
          <div class="wheel-center">★</div>
        </div>
      </div>
      <button class="btn-gold" style="width:100%;padding:13px;font-size:14px;" ${(!wheelReady || window.ui.wheelSpinning) ? 'disabled' : ''} onclick="window.spinLuckyWheel()">
        ${window.ui.wheelSpinning ? 'Dönüyor...' : wheelReady ? '🎲 Çarkı Çevir!' : 'Bugün Kullanıldı — Yarın Gel'}
      </button>
      <div style="font-size:10px;color:#94a3b8;text-align:center;line-height:1.35;margin-top:8px;">Bu çark kumar veya bahis değildir; kazanılan Loby Gold yalnızca uygulama içi eğlence amaçlıdır ve gerçek paraya çevrilemez.</div>
    `;
  } else if (type === 'avatar_choice') {
    body = typeof window.renderAvatarChoiceModal === 'function' ? window.renderAvatarChoiceModal() : '';
  } else if (type === 'photo_lightbox') {
    return typeof window.renderPhotoLightboxModal === 'function' ? window.renderPhotoLightboxModal() : '';
  } else if (type === 'seat_actions') {
    const { roomId, seatIdx } = payload || {};
    const room = window.state.rooms.find(r => r.id === roomId);
    const seat = room && room.seats[seatIdx];
    if (!room || !seat) return '';
    const u = window.getUser(seat.userId);
    const isMod = (room.modIds || []).includes(u.id);
    body = `
      <div class="sheet-header"><div class="sheet-title">💺 Koltuk ${seatIdx + 1} — ${window.esc(u.name)}</div><button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
      <div class="list-card">
        <div class="list-card-left">${window.renderUserAvatar(u, 42, true)}<div><div class="list-card-title">${window.esc(u.name)}</div><div class="list-card-sub">Sv.${u.level} • Koltuk ${seatIdx + 1}</div></div></div>
      </div>
      <div class="grid-2">
        <button class="btn-secondary" onclick="window.closeModal();window.openUserProfileModal('${u.id}')">👤 Profil</button>
        <button class="btn-gold" onclick="window.closeModal();window.openSendGiftModal('g_rose','${room.id}','${u.id}')">🎁 Hediye</button>
        <button class="btn-secondary" onclick="window.modToggleRole('${room.id}','${u.id}');window.closeModal()">${isMod ? 'Mod Al' : '🛡️ Mod Yap'}</button>
        <button class="btn-secondary" onclick="window.moveSeatToAudience('${room.id}',${seatIdx});window.closeModal()">👀 İzleyiciye At</button>
      </div>
      <button class="btn-danger" style="width:100%;" onclick="window.modKickSeat('${room.id}',${seatIdx});window.closeModal()">🚪 Odadan At</button>
    `;
  } else if (type === 'notifications') {
    if (typeof window.pruneExpiredNotifications === 'function') window.pruneExpiredNotifications();
    if (typeof window.ensureFollowRequestState === 'function') window.ensureFollowRequestState();
    const me = window.getMe();
    const followReqs = Array.isArray(window.state.followRequests) ? window.state.followRequests : [];
    const pendingInvites = (window.state.chatInvites || []).filter(inv => inv && inv.toUserId === me.id && inv.status === 'pending');
    const pendingInviteIds = new Set(pendingInvites.map(inv => inv.id));
    const allNotifs = (window.state.notifications || []).filter(n => {
      if (!n) return false;
      if (n.recipientId && n.recipientId !== me.id) return false;
      if (n.type === 'follow_request') return false; // shown in actionable followReqs above
      if (n.type === 'room_invite' && n.inviteId && pendingInviteIds.has(n.inviteId)) return false; // shown in actionable pendingInvites above
      return true;
    });
    const notifsToShow = allNotifs.slice(0, 20);
    const hiddenTx = new Set(Array.isArray(window.state.hiddenNotifTxIds) ? window.state.hiddenNotifTxIds : []);
    const earnedTx = (window.state.transactions || [])
      .filter(tx => tx && Number(tx.amount) > 0 && !hiddenTx.has(tx.id))
      .slice(0, 8);
    const hiddenAudit = new Set(Array.isArray(window.state.hiddenNotifAuditIds) ? window.state.hiddenNotifAuditIds : []);
    const logs = (window.state.auditLogs || [])
      .filter(l => l && !hiddenAudit.has(l.id))
      .slice(0, 6);
    // Mark viewed notifications as read
    allNotifs.forEach(n => { n.read = true; });
    const delBtn = (kind, id) => `<button type="button" style="background:#ef4444;color:#fff;border:none;border-radius:8px;padding:5px 9px;font-size:10.5px;font-weight:800;cursor:pointer;flex-shrink:0;" onclick="event.stopPropagation();window.deleteNotificationItem('${kind}','${window.SENTINEL.escAttr(id)}')">Sil</button>`;
    body = `
      <div class="sheet-header"><div class="sheet-title">🔔 Bildirim Merkezi</div><button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
        <div style="font-size:12px;font-weight:700;color:var(--text-secondary);">👥 Takip, İlişki & Oda Daveti Bildirimleri</div>
        <button type="button" class="btn-secondary" style="padding:4px 8px;font-size:10.5px;" onclick="window.closeModal();window.setTab('messages');window.setMessagesFilter('requests');">İstekler (${followReqs.length})</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:7px;">
        ${followReqs.map(req => {
          const u = window.getUser(req.fromUserId) || { id: req.fromUserId, name: req.fromName || 'Kullanıcı' };
          return `
          <div class="list-card" style="padding:9px 11px;gap:8px;">
            <div class="list-card-left" style="flex:1;min-width:0;cursor:pointer;" onclick="window.openUserProfileModal('${window.SENTINEL.escAttr(u.id)}')">
              ${window.renderUserAvatar(u, 36, true)}
              <div style="min-width:0;">
                <div class="list-card-title" style="font-size:12px;">${window.esc(u.name || req.fromName || 'Kullanıcı')}</div>
                <div class="list-card-sub" style="font-size:10.5px;">Takip isteği gönderdi${req.time ? ` • ${window.esc(req.time)}` : ''}</div>
              </div>
            </div>
            <div style="display:flex;gap:5px;flex-shrink:0;">
              <button type="button" style="background:#10b981;color:#fff;border:none;border-radius:8px;padding:6px 9px;font-size:10.5px;font-weight:800;cursor:pointer;" onclick="window.acceptFollowRequest('${window.SENTINEL.escAttr(req.id)}')">Kabul Et</button>
              <button type="button" style="background:#ef4444;color:#fff;border:none;border-radius:8px;padding:6px 9px;font-size:10.5px;font-weight:800;cursor:pointer;" onclick="window.rejectFollowRequest('${window.SENTINEL.escAttr(req.id)}')">Reddet</button>
            </div>
          </div>`;
        }).join('')}
        ${pendingInvites.map(inv => {
          const u = window.getUser(inv.fromUserId) || { id: inv.fromUserId, name: inv.fromName || 'Kullanıcı' };
          return `
          <div class="list-card" style="padding:9px 11px;gap:8px;">
            <div class="list-card-left" style="flex:1;min-width:0;cursor:pointer;" onclick="window.openUserProfileModal('${window.SENTINEL.escAttr(u.id)}')">
              ${window.renderUserAvatar(u, 36, true)}
              <div style="min-width:0;">
                <div class="list-card-title" style="font-size:12px;">💬 ${window.esc(u.name || inv.fromName || 'Kullanıcı')}</div>
                <div class="list-card-sub" style="font-size:10.5px;">${window.esc(inv.roomName || 'Oda')} odasına davet etti</div>
              </div>
            </div>
            <div style="display:flex;gap:5px;flex-shrink:0;">
              <button type="button" style="background:#10b981;color:#fff;border:none;border-radius:8px;padding:5px 8px;font-size:10.5px;font-weight:800;cursor:pointer;" onclick="window.respondChatInvite&&window.respondChatInvite('${window.SENTINEL.escAttr(inv.id)}','accept')">Katıl</button>
              ${delBtn('invite', inv.id)}
            </div>
          </div>`;
        }).join('')}
        ${notifsToShow.map(n => {
          const isFamily = typeof n.type === 'string' && n.type.startsWith('family_');
          const clickAction = isFamily
            ? `window.openModal('family_hub')`
            : (n.type === 'room_invite' && n.roomId)
              ? `window.joinVoiceRoom('${window.SENTINEL.escAttr(n.roomId)}')`
              : (n.senderId ? `window.openUserProfileModal('${window.SENTINEL.escAttr(n.senderId)}')` : '');
          const label = n.text || n.title || 'Bildirim';
          return `
          <div class="list-card" style="padding:9px 11px;gap:8px;align-items:center;cursor:${clickAction ? 'pointer' : 'default'};" ${clickAction ? `onclick="${clickAction}"` : ''}>
            <div style="flex:1;min-width:0;">
              <div class="list-card-title" style="font-size:12px;">${window.esc(label)}</div>
              <div class="list-card-sub" style="font-size:10.5px;">${window.esc(n.time || n.ts || '')}</div>
            </div>
            ${delBtn('notif', n.id)}
          </div>`;
        }).join('')}
        ${(!followReqs.length && !pendingInvites.length && !notifsToShow.length) ? `<div class="list-card" style="padding:9px 11px;"><span style="font-size:11.5px;color:var(--text-secondary);">Takip isteği, evlilik teklifi, oda daveti veya yeni bir bildirim yok.</span></div>` : ''}
      </div>
      <button class="btn-gold" style="width:100%;" onclick="window.openModal('quests')">🎯 Günlük Görevleri Aç</button>
      <div style="font-size:12px;font-weight:700;color:var(--text-secondary);">Kazanılan Loby Goldlar</div>
      <div style="display:flex;flex-direction:column;gap:7px;">
        ${earnedTx.length ? earnedTx.map(tx => `<div class="list-card" style="padding:9px 11px;gap:8px;align-items:center;"><div style="flex:1;min-width:0;"><div class="list-card-title" style="font-size:12px;">${window.esc(tx.title)}</div><div class="list-card-sub">${window.esc(tx.time)}</div></div><span style="font-weight:700;color:#6ee7b7;white-space:nowrap;font-size:11.5px;">+${tx.amount} Loby Gold</span>${delBtn('tx', tx.id)}</div>`).join('') : `<div class="list-card" style="padding:9px 11px;"><span style="font-size:11.5px;color:var(--text-secondary);">Henüz yeni kazanılan Loby Gold bildirimi yok.</span></div>`}
      </div>
      <div style="font-size:12px;font-weight:700;color:var(--text-secondary);">Topluluk & Sistem Bildirimleri</div>
      <div style="display:flex;flex-direction:column;gap:7px;">
        ${logs.length ? logs.map(l => `<div class="list-card" style="padding:8px 11px;gap:8px;align-items:center;"><span style="flex:1;min-width:0;font-size:11.5px;color:var(--text-secondary);">[${l.time}] ${window.esc(l.text)}</span>${delBtn('audit', l.id)}</div>`).join('') : `<div class="list-card" style="padding:9px 11px;"><span style="font-size:11.5px;color:var(--text-secondary);">Sistem bildirimi yok.</span></div>`}
      </div>
    `;
  } else if (type === 'room_password') {
    const room = window.state.rooms.find(r => r.id === payload);
    if (!room) return '';
    body = `
      <div class="sheet-header"><div class="sheet-title">🔒 Şifreli Oda</div><button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
      <p style="font-size:12.5px;color:var(--text-secondary);"><b>${window.esc(room.name)}</b> odasına katılmak için oda şifresini gir.</p>
      <div class="field"><label>Oda Şifresi</label><input id="rp-input" type="password" placeholder="Şifre..." onkeydown="if(event.key==='Enter')window.verifyRoomPassword('${room.id}')" /></div>
      <button class="btn-primary" onclick="window.verifyRoomPassword('${room.id}')">Giriş Yap</button>
    `;
  } else if (type === 'room_set_password') {
    const room = window.state.rooms.find(r => r.id === payload);
    if (!room) return '';
    body = `
      <div class="sheet-header"><div class="sheet-title">🔒 Oda Şifresi Belirle</div><button class="icon-btn" aria-label="Kapat" onclick="window.returnToRoomAdmin('${room.id}')">${window.VEXONA_ICONS.close}</button></div>
      <p style="font-size:12.5px;color:var(--text-secondary);"><b>${window.esc(room.name)}</b> odasını kilitlemek için bir şifre belirle. Odaya girmek isteyenler bu şifreyi yazmak zorunda olacak.</p>
      <div class="field"><label>Oda Şifresi</label><input id="rsp-input" type="text" autocomplete="off" placeholder="İstediğin şifreyi yaz..." onkeydown="if(event.key==='Enter')window.setRoomLockPassword('${room.id}')" /></div>
      <div class="grid-2" style="gap:8px;">
        <button class="btn-secondary" onclick="window.returnToRoomAdmin('${room.id}')">Vazgeç</button>
        <button class="btn-primary" onclick="window.setRoomLockPassword('${room.id}')">Şifrele</button>
      </div>
    `;
  } else if (type === 'discover_users') {
    const noAnim = window.ui._renderNoAnimModal ? ' no-anim' : '';
    const inner = typeof window.renderDiscoverSocialModal === 'function' ? window.renderDiscoverSocialModal(type) : '';
    return `<div class="lb-fullscreen${noAnim}" role="dialog" aria-modal="true" aria-label="Kullanıcıları Keşfet">
      <div class="lb-fs-body" style="display:flex;flex-direction:column;gap:10px;height:100%;overflow:hidden;">${inner}</div>
    </div>`;
  } else if (type === 'chat_invite' || type === 'meet_friend' || type === 'social_prefs') {
    body = typeof window.renderDiscoverSocialModal === 'function' ? window.renderDiscoverSocialModal(type) : '';
  } else if (type === 'hashtag_explore') {
    const noAnim = window.ui._renderNoAnimModal ? ' no-anim' : '';
    const inner = typeof window.renderSocialEcosystemModal === 'function' ? window.renderSocialEcosystemModal(type) : '';
    return `<div class="lb-fullscreen${noAnim}" role="dialog" aria-modal="true" aria-label="Hashtag Keşfet">
      <div class="lb-fs-body" style="display:flex;flex-direction:column;gap:10px;height:100%;overflow:hidden;">${inner}</div>
    </div>`;
  } else if (type === 'eco_new_post' || type === 'new_post') {
    const noAnim = window.ui._renderNoAnimModal ? ' no-anim' : '';
    const inner = typeof window.renderSocialEcosystemModal === 'function' ? window.renderSocialEcosystemModal('eco_new_post') : '';
    return `<div class="lb-fullscreen${noAnim}" role="dialog" aria-modal="true" aria-label="Yeni Paylaşım">
      <div class="lb-fs-body" style="display:flex;flex-direction:column;height:100%;overflow:hidden;padding:0;">${inner}</div>
    </div>`;
  } else if (type === 'my_hashtags' || type === 'post_likers' || type === 'eco_comments') {
    body = typeof window.renderSocialEcosystemModal === 'function' ? window.renderSocialEcosystemModal(type) : '';
  } else if (type === 'privacy_settings') {
    body = typeof window.renderPrivacySettingsBody === 'function' ? window.renderPrivacySettingsBody() : '';
  } else if (type === 'avatar_studio') {
    body = typeof window.renderAvatarStudioModalBody === 'function' ? window.renderAvatarStudioModalBody() : '';
  } else if (type === 'report_menu' || type === 'report_user' || type === 'report_app' || type === 'report_suggestion' || type === 'my_tickets' || type === 'moderation_center') {
    body = typeof window.renderReportModalBody === 'function' ? window.renderReportModalBody(type) : '';
  } else if (type === 'mkt_create') {
    body = typeof window.renderMktCreateModal === 'function' ? window.renderMktCreateModal() : '';
  } else if (type === 'mkt_detail') {
    body = typeof window.renderMktDetailModal === 'function' ? window.renderMktDetailModal() : '';
  } else if (type === 'mkt_my_listings') {
    body = typeof window.renderMktMyListingsModal === 'function' ? window.renderMktMyListingsModal() : '';
  } else if (type === 'mkt_report') {
    body = typeof window.renderMktReportModal === 'function' ? window.renderMktReportModal() : '';
  } else if (type === 'mkt_rules') {
    body = typeof window.renderMktRulesModal === 'function' ? window.renderMktRulesModal() : '';
  } else if (type === 'mkt_admin') {
    body = typeof window.renderMktAdminModal === 'function' ? window.renderMktAdminModal() : '';
  } else if (type === 'exit_confirm') {
    return `<div class="exit-dialog-backdrop" onclick="if(event.target===this)window.closeModal()">
      <div class="exit-dialog-card" role="alertdialog" aria-modal="true" aria-labelledby="exit-dialog-title">
        <div class="exit-dialog-icon">🚪</div>
        <div id="exit-dialog-title" class="exit-dialog-title">Uygulamadan çıkmak istiyor musun?</div>
        <div class="grid-2" style="gap:10px;width:100%;">
          <button class="btn-danger" style="padding:12px;font-weight:800;" onclick="window.confirmExitApp()">ÇIKIŞ</button>
          <button class="btn-secondary" style="padding:12px;font-weight:800;" onclick="window.closeModal()">VAZGEÇTİM</button>
        </div>
      </div>
    </div>`;
  } else if (type === 'close_room_confirm') {
    const roomId = payload;
    return `<div class="exit-dialog-backdrop" onclick="if(event.target===this)window.closeModal()">
      <div class="exit-dialog-card" role="alertdialog" aria-modal="true" aria-labelledby="close-room-dialog-title">
        <div class="exit-dialog-icon">⚠️</div>
        <div id="close-room-dialog-title" class="exit-dialog-title">Odayı kapatmak istediğinize emin misiniz?</div>
        <div class="grid-2" style="gap:10px;width:100%;">
          <button type="button" class="btn-danger" style="padding:12px;font-weight:800;" onclick="window.closeRoomPermanently('${window.esc(roomId)}')">Kapat</button>
          <button type="button" class="btn-secondary" style="padding:12px;font-weight:800;" onclick="window.closeModal()">Vazgeçtim</button>
        </div>
      </div>
    </div>`;
  } else if (type === 'delete_room_confirm') {
    const roomId = payload;
    return `<div class="exit-dialog-backdrop" onclick="if(event.target===this)window.closeModal()">
      <div class="exit-dialog-card" role="alertdialog" aria-modal="true" aria-labelledby="delete-room-dialog-title">
        <div class="exit-dialog-icon">🗑️</div>
        <div id="delete-room-dialog-title" class="exit-dialog-title">Silmek istediğine emin misin?</div>
        <div class="grid-2" style="gap:10px;width:100%;">
          <button type="button" class="btn-danger" style="padding:12px;font-weight:800;" onclick="window.deleteOwnRoom('${window.SENTINEL ? window.SENTINEL.escAttr(roomId) : window.esc(roomId)}')">Sil</button>
          <button type="button" class="btn-secondary" style="padding:12px;font-weight:800;" onclick="window.closeModal()">Vazgeçtim</button>
        </div>
      </div>
    </div>`;
  } else if (type === 'delete_blog_confirm') {
    const postId = payload;
    const safePostId = window.SENTINEL ? window.SENTINEL.escAttr(postId) : window.esc(postId);
    return `<div class="exit-dialog-backdrop" onclick="if(event.target===this)window.closeModal()">
      <div class="exit-dialog-card" role="alertdialog" aria-modal="true" aria-labelledby="delete-blog-dialog-title">
        <div class="exit-dialog-icon">🗑️</div>
        <div id="delete-blog-dialog-title" class="exit-dialog-title">Silmek istediğinize emin misiniz?</div>
        <div class="grid-2" style="gap:10px;width:100%;">
          <button type="button" class="btn-danger" style="padding:12px;font-weight:800;" onclick="window.confirmDeleteBlogPost('${safePostId}')">Sil</button>
          <button type="button" class="btn-secondary" style="padding:12px;font-weight:800;" onclick="window.closeModal()">Vazgeçtim</button>
        </div>
      </div>
    </div>`;
  } else if (type === 'block_user_confirm') {
    const targetUid = payload;
    const safeUid = window.SENTINEL ? window.SENTINEL.escAttr(targetUid) : window.esc(targetUid);
    return `<div class="exit-dialog-backdrop" onclick="if(event.target===this)window.closeModal()">
      <div class="exit-dialog-card" role="alertdialog" aria-modal="true" aria-labelledby="block-user-dialog-title">
        <div class="exit-dialog-icon">🚫</div>
        <div id="block-user-dialog-title" class="exit-dialog-title">Bu kullanıcıyı engellemek istiyor musunuz?</div>
        <div class="grid-2" style="gap:10px;width:100%;">
          <button type="button" class="btn-danger" style="padding:12px;font-weight:800;" onclick="window.blockUser('${safeUid}')">Engelle</button>
          <button type="button" class="btn-secondary" style="padding:12px;font-weight:800;" onclick="window.closeModal()">Vazgeçtim</button>
        </div>
      </div>
    </div>`;
  } else if (type === 'room_kick_confirm') {
    const info = payload || {};
    const safeRoomId = window.SENTINEL ? window.SENTINEL.escAttr(info.roomId || '') : window.esc(info.roomId || '');
    const safeUid = window.SENTINEL ? window.SENTINEL.escAttr(info.userId || '') : window.esc(info.userId || '');
    const targetUser = window.getUser ? window.getUser(info.userId) : null;
    const targetName = targetUser?.name || info.userName || 'Kullanıcı';
    return `<div class="exit-dialog-backdrop" onclick="if(event.target===this)window.closeModal()">
      <div class="exit-dialog-card" role="alertdialog" aria-modal="true" aria-labelledby="room-kick-dialog-title">
        <div class="exit-dialog-icon">🚪</div>
        <div id="room-kick-dialog-title" class="exit-dialog-title">Odadan atmak istediğine emin misin?</div>
        <div style="font-size:12px;color:var(--text-secondary);margin-top:-4px;">${window.esc(targetName)} bu odadan çıkarılacak.</div>
        <div class="grid-2" style="gap:10px;width:100%;">
          <button type="button" class="btn-danger" style="padding:12px;font-weight:800;" onclick="window.kickAudienceUser('${safeRoomId}','${safeUid}')">Odadan At</button>
          <button type="button" class="btn-secondary" style="padding:12px;font-weight:800;" onclick="window.closeModal()">Kalsın</button>
        </div>
      </div>
    </div>`;
  } else if (type === 'flappy_mini_card') {
    const uid = window.ui?.flappyTargetUserId;
    const u = (window.state?.users || []).find(x => x.id === uid) || window.getMe();
    const isVip = typeof window.flappyIsUserVipActive === 'function' ? window.flappyIsUserVipActive(u) : false;
    body = `
      <div class="sheet-header"><div class="sheet-title">👤 Kullanıcı Kartı</div><button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
      <div class="list-card${isVip ? ' vip-profile-card' : ''}" style="cursor:pointer;padding:14px;" onclick="window.openFullUserProfile && window.openFullUserProfile('${window.SENTINEL.escAttr(u.id)}');">
        <div class="list-card-left">
          ${window.renderUserAvatar(u, 52, true)}
          <div>
            <div class="list-card-title" style="font-size:15px;display:flex;align-items:center;gap:6px;">${window.esc(u.name)} ${isVip ? '<span class="badge-pill amber">VIP</span>' : ''}</div>
            <div class="list-card-sub">${window.esc(u.username || '')} • ID: ${window.esc(u.profileId || '—')}</div>
            <div style="font-size:11px;color:var(--accent-cyan);margin-top:3px;">Profili görmek için dokun →</div>
          </div>
        </div>
      </div>
    `;
  } else if (type === 'flappy_vip_gate') {
    const p = window.flappyGetPricing ? window.flappyGetPricing() : { vipMonthlyMinor: 99900 };
    const priceTxt = window.flappyFormatTRY ? window.flappyFormatTRY(p.vipMonthlyMinor) : '999,00 TL';
    body = `
      <div class="sheet-header"><div class="sheet-title">👑 VIP Özellik</div><button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
      <div style="text-align:center;display:flex;flex-direction:column;gap:10px;padding:6px 2px;">
        <div style="font-size:38px;">🔒</div>
        <div style="font-family:var(--font-display);font-size:17px;font-weight:800;color:#fff;">Bu özellik sadece VIP üyelere özeldir.</div>
        <p style="font-size:12.5px;color:var(--text-secondary);line-height:1.5;margin:0;">
          Büyük profil fotoğrafına normal kullanıcılar erişemez. Aktif VIP üyeler (<b>${window.esc(priceTxt)} / ay</b>):<br/>
          • Sınırsız büyük profil fotoğrafı görüntüleme<br/>
          • Sınırsız profil fotoğrafı değiştirme<br/>
          • Özel VIP rozeti, tasarım ve ışıldama efekti<br/>
          • Gönderdiğin ve aldığın hediyeler ile günlük Aura 2 katı Aura olarak işlenir
        </p>
        <div style="font-size:10.5px;color:#fca5a5;">Not: VIP üyelik ilan ve ilan fotoğrafı ücretlerinde indirim sağlamaz.</div>
        <button class="btn-gold" style="width:100%;padding:12px;" onclick="window.closeAllModals();window.state.activeTab='store';window.state.storeTab='vip';window.renderApp();">VIP Üyelik Sayfasına Git</button>
      </div>
    `;
  } else if (type === 'flappy_profile_photo_full') {
    const uid = window.ui?.flappyTargetUserId;
    const me = window.getMe();
    const u = (window.state?.users || []).find(x => x.id === uid) || me;
    const canView = (u.id === me.id) || (typeof window.flappyIsUserVipActive === 'function' && window.flappyIsUserVipActive(me));
    const fullSrc = (u.id === me.id && u.photoFullLocalPreview) ? u.photoFullLocalPreview : '';
    body = `
      <div class="sheet-header"><div class="sheet-title">🖼️ Profil Fotoğrafı (${window.esc(u.name)})</div><button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
      ${canView && fullSrc ? `
        <div style="border-radius:14px;overflow:hidden;border:1px solid rgba(255,255,255,0.12);background:#09090b;">
          <img src="${fullSrc}" alt="${window.esc(u.name)}" style="width:100%;max-height:60vh;object-fit:contain;display:block;" />
        </div>
        <div style="font-size:11px;color:var(--text-secondary);text-align:center;">Canlıda bu görsel yalnızca sunucu onaylı, kısa süreli (60 sn) imzalı bağlantı ile yüklenir.</div>
      ` : canView ? `
        <div class="list-card" style="text-align:center;font-size:12px;color:var(--text-secondary);">
          Bu kullanıcının büyük profil fotoğrafı sunucu tarafında (<code>profile_full</code>) korumalıdır. Canlı erişim için Firebase Cloud Functions ve Storage kurulumu tamamlanmalıdır.
        </div>
      ` : `
        <div class="list-card" style="text-align:center;font-size:13px;font-weight:700;color:#fde68a;">Bu özellik sadece VIP üyelere özeldir.</div>
      `}
    `;
  } else if (type === 'flappy_payment_required') {
    const ctx = window.ui?.flappyPaymentCtx || {};
    const priceTxt = window.flappyFormatTRY ? window.flappyFormatTRY(ctx.amountMinor || 0) : '0,00 TL';
    body = `
      <div class="sheet-header"><div class="sheet-title">💳 ${window.esc(ctx.title || 'Ödeme Gerekli')}</div><button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
      <div style="background:rgba(245,158,11,0.1);border:1px solid rgba(245,158,11,0.35);border-radius:12px;padding:12px;font-size:12.5px;color:#fef3c7;line-height:1.5;">
        <b>Tutar:</b> ${window.esc(priceTxt)}<br/>
        ${window.esc(ctx.description || '')}
      </div>
      <div style="background:rgba(244,63,94,0.1);border:1px solid rgba(244,63,94,0.32);border-radius:12px;padding:11px;font-size:11.5px;color:#fecdd3;line-height:1.5;">
        ⛔ <b>Gerçek ödeme sağlayıcısı henüz yapılandırılmadı.</b><br/>
        Güvenlik kuralı gereği sahte ödeme kabul edilmez; ödeme sunucu tarafında (webhook imza doğrulamalı) onaylanmadan fotoğraf yükleme, ilan yayını veya VIP yetkisi verilmez.
      </div>
      <button class="btn-secondary" style="width:100%;padding:11px;" onclick="window.closeModal()">Tamam</button>
    `;
  } else if (type === 'external_share') {
    const pid = String(payload || '');
    const post = (window.state?.posts || []).find(p => p.id === pid);
    const safePid = window.SENTINEL ? window.SENTINEL.escAttr(pid) : pid;
    body = `
      <div class="sheet-header"><div class="sheet-title">📤 Paylaş</div><button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
      <div style="display:flex;flex-direction:column;gap:9px;">
        ${post ? `<button type="button" class="list-card" style="cursor:pointer;padding:12px;" onclick="window.shareExternally('post','${safePid}')"><div class="list-card-left"><span style="font-size:20px;">📤</span><div><div class="list-card-title" style="font-size:13px;">Bu Paylaşımı Paylaş</div><div class="list-card-sub" style="font-size:11px;">Paylaşımı diğer uygulamalara gönder</div></div></div><span>→</span></button>` : ''}
        <button type="button" class="list-card" style="cursor:pointer;padding:12px;" onclick="window.shareExternally('profile','${safePid}')"><div class="list-card-left"><span style="font-size:20px;">👤</span><div><div class="list-card-title" style="font-size:13px;">Profilimi Paylaş</div><div class="list-card-sub" style="font-size:11px;">Adın, kullanıcı adın ve ID’n ile paylaş</div></div></div><span>→</span></button>
        <button type="button" class="list-card" style="cursor:pointer;padding:12px;" onclick="window.shareExternally('app','${safePid}')"><div class="list-card-left"><span style="font-size:20px;">🔗</span><div><div class="list-card-title" style="font-size:13px;">Uygulama Bağlantısını Paylaş</div><div class="list-card-sub" style="font-size:11px;">Arkadaşlarını uygulamaya davet et</div></div></div><span>→</span></button>
      </div>
    `;
  } else if (type === 'room_exit_confirm') {
    return `<div class="modal-backdrop exit-confirm-backdrop" onclick="if(event.target===this)window.closeModal()">
      <div class="modal-sheet exit-confirm-sheet" role="alertdialog" aria-modal="true" aria-label="Odadan Çıkış">
        <div style="font-size:28px;">💬</div>
        <div style="font-family:var(--font-display);font-size:17px;font-weight:800;color:#fff;">Odadan çıkmak istediğine emin misin?</div>
        <div class="grid-2" style="gap:10px;width:100%;">
          <button type="button" class="btn-danger" style="padding:12px;font-weight:800;" onclick="window.leaveVoiceRoom(true)">Çık</button>
          <button type="button" class="btn-primary" style="padding:12px;font-weight:800;" onclick="window.closeModal()">Kal</button>
        </div>
      </div>
    </div>`;
  }

  const nestedBackBar = (type !== 'exit_confirm' && window.ui.modalHistory && window.ui.modalHistory.length > 0)
    ? `<button class="modal-back-bar" onclick="window.closeModal()" aria-label="Önceki adıma dön">← Önceki Adım</button>`
    : '';

  const mNoAnim = window.ui._renderNoAnimModal ? ' no-anim' : '';
  const noBlurCls = (type === 'room_bg_store' || type === 'room_admin') ? ' no-blur' : '';
  const sheetCls = type === 'room_bg_store' ? ' room-store-sheet' : '';
  return `<div class="modal-backdrop${mNoAnim}${noBlurCls}" onclick="if(event.target===this){if(window.ui.modal&&window.ui.modal.type==='mkt_create'&&typeof window.mktCloseCreateModal==='function'){window.mktCloseCreateModal();}else if(window.ui.modal&&window.ui.modal.type==='create_room'&&typeof window.crHandleBackNavigation==='function'){window.crHandleBackNavigation();}else{window.closeModal();}}">
    <div class="modal-sheet${mNoAnim}${sheetCls}">${nestedBackBar}${body}</div>
  </div>`;
};

window.renderAuthOverlay = function() {
  return `
  <div class="auth-overlay">
    <div style="text-align:center;display:flex;flex-direction:column;align-items:center;gap:8px;">
      ${window.VEXONA_ICONS.logo(52)}
      <div style="font-family:var(--font-display);font-size:28px;font-weight:700;letter-spacing:0.06em;color:#fff;">LOBIYOGO</div>
      <p style="font-size:13px;color:var(--text-secondary);">Yeni Nesil Toplu Sohbet, Oyun & Dijital Topluluk</p>
    </div>
    <div class="auth-card">
      <div style="font-family:var(--font-display);font-size:17px;font-weight:700;">LOBIYOGO'ya Giriş Yap / Kayıt Ol</div>
      <div class="field"><label>Kullanıcı Adı</label><input id="auth-name" type="text" value="KuzeyNova" /></div>
      <div class="field"><label>Cinsiyet</label>
        <select id="auth-gender">
          <option value="male">♂ Erkek (Mavi)</option>
          <option value="female">♀ Kadın (Pembe)</option>
        </select>
      </div>
      <div class="field"><label>Gmail / E-posta Adresi</label><input id="auth-email" type="email" placeholder="ornek@gmail.com" /></div>
      <div style="font-size:11px;color:#fda4af;background:rgba(244,63,94,0.1);border:1px solid rgba(244,63,94,0.3);border-radius:9px;padding:7px 9px;line-height:1.4;">
        ⚠️ Gmail hesabının <b>gerçek şifresini kesinlikle girme</b>. Yalnızca <b>LOBIYOGO</b> için yeni bir şifre belirle.
      </div>
      <div class="field"><label>LOBIYOGO Şifresi</label><input id="auth-pass" type="password" placeholder="En az 10 karakter, büyük/küçük, rakam, sembol" oninput="window.checkAuthPassword(this.value)" /></div>
      <div class="field"><label>Şifre Tekrar</label><input id="auth-pass-confirm" type="password" placeholder="Şifreni tekrar yaz" /></div>
      <div id="auth-pw-hint" style="font-size:11px;color:var(--text-secondary);">Her girişte ve kayıtta e-postana <b>3 dakika geçerli 6 haneli doğrulama kodu (OTP)</b> gönderilir.</div>
      <div style="font-size:11px;color:#cbd5f5;background:rgba(34,211,238,0.08);border:1px solid rgba(34,211,238,0.28);border-radius:9px;padding:7px 9px;line-height:1.45;">
        📜 Kişisel verilerinizin işlenmesi ve yurt dışı aktarımı (Firebase / Resend) hakkında detaylı bilgi için <a href="legal/privacy-policy.html" style="color:var(--accent-cyan);font-weight:700;">KVKK Aydınlatma Metni</a>'ni okuyabilirsiniz.
      </div>
      <label style="display:flex;align-items:flex-start;gap:8px;font-size:11px;color:var(--text-secondary);line-height:1.4;cursor:pointer;">
        <input id="auth-consent" type="checkbox" style="margin-top:2px;accent-color:var(--accent-cyan);" />
        <span>18 yaşında veya büyüğüm; <a href="legal/terms.html" style="color:var(--accent-cyan);">Kullanım Koşulları &amp; 5651 Künye</a>, <a href="legal/copyright.html" style="color:var(--accent-cyan);">Telif &amp; Marka (FSEK/DMCA)</a>, <a href="legal/distance-sales.html" style="color:var(--accent-cyan);">Mesafeli Satış &amp; İade</a> ve <a href="legal/child-safety.html" style="color:var(--accent-cyan);">Çocuk Güvenliği (CSAE)</a> metinlerini kabul ediyorum.</span>
      </label>
      <label style="display:flex;align-items:flex-start;gap:8px;font-size:10.5px;color:var(--text-secondary);line-height:1.4;cursor:pointer;">
        <input id="auth-kvkk-read" type="checkbox" style="margin-top:2px;accent-color:var(--accent-cyan);" />
        <span><a href="legal/privacy-policy.html" style="color:var(--accent-cyan);">KVKK Aydınlatma Metni</a>'ni okudum ve anladım (ticari tanıtım e-postası gönderilmez; yalnızca OTP doğrulama kodu iletilir).</span>
      </label>
      <button class="btn-primary" style="width:100%;padding:12px;" onclick="window.completeAuth()">LOBIYOGO'ya Giriş Yap &amp; Keşfet</button>
      <button class="btn-secondary" style="width:100%;padding:11px;margin-top:4px;" onclick="window.LOBI_FIREBASE && window.LOBI_FIREBASE.signInWithGoogle()">🔐 Google ile Giriş Yap (Firebase)</button>
      <button type="button" class="btn-secondary" style="width:100%;padding:10px;margin-top:6px;border-color:rgba(34,211,238,0.45);color:#67e8f9;font-weight:700;" onclick="window.GROWTH && window.GROWTH.enterGuestPreview()">👀 Önce Göz At (Misafir Önizleme)</button>
      <div style="font-size:10px;color:var(--text-muted);text-align:center;">Misafir önizlemede hesap oluşturulmaz; <a href="legal/privacy-policy.html" style="color:#67e8f9;">Gizlilik &amp; KVKK</a> • <a href="legal/terms.html" style="color:#67e8f9;">Künye</a></div>
    </div>
  </div>`;
};
