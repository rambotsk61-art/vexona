/* Overlays, Voice Chat Room, Modals, Auth Screen, Game Exchange & Admin Panel */

window.renderOverlays = function() {
  const root = document.getElementById('overlay-root');
  if (!root) return;
  let html = '';

  if (window.ui.activeRoomId) {
    html += window.renderVoiceRoomOverlay(window.ui.activeRoomId);
  }
  if (window.ui.modal) {
    html += window.renderActiveModal(window.ui.modal);
  }
  if (window.ui.giftAnim) {
    const ga = window.ui.giftAnim;
    html += `<div class="gift-stage-anim">
      <div class="gift-burst">
        <div style="font-size:64px;line-height:1;">${ga.gift.icon}</div>
        <div style="font-family:var(--font-display);font-size:17px;font-weight:700;color:#fef3c7;">${window.esc(ga.gift.name)}!</div>
        <div style="font-size:12px;color:#e2e8f0;"><b>${window.esc(ga.fromName)}</b> → <b>${window.esc(ga.toName)}</b></div>
      </div>
    </div>`;
  }
  if (!window.state.authenticated) {
    html += window.renderAuthOverlay();
  }

  root.innerHTML = html;

  const chatBox = document.getElementById('room-chat-scroll');
  if (chatBox) chatBox.scrollTop = chatBox.scrollHeight;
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

  return `
  <div class="voice-room-overlay">
    <div class="voice-room-bg"><img src="${room.cover}" alt="" /></div>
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
        ${(isOwner || isMod) ? `<button class="icon-btn" onclick="window.openModal('room_admin','${room.id}')" title="Oda Yönetimi">⚙️</button>` : ''}
        <button class="icon-btn" onclick="window.reportContent('${window.SENTINEL.escAttr(room.name)}','Oda şikâyeti')" title="Şikâyet Et">🚩</button>
      </div>
    </header>

    <div style="position:relative;z-index:2;padding:8px 14px 0;display:flex;align-items:center;justify-content:space-between;font-size:11.5px;color:#cbd5f5;">
      <span>📜 ${window.esc(room.rules)}</span>
    </div>

    <!-- Circular Seats Stage -->
    <div class="seats-stage">
      ${room.seats.map((seat, idx) => {
        if (!seat) {
          return `
          <div class="seat-slot" onclick="window.clickSeat('${room.id}', ${idx})">
            <div class="seat-circle"><span class="seat-plus">+</span></div>
            <div class="seat-label" style="color:var(--text-muted);">Koltuk ${idx + 1}</div>
          </div>`;
        }
        const u = window.getUser(seat.userId);
        const ownerTag = room.ownerId === u.id ? '<span class="seat-role-dot">SAHİP</span>' : (room.modIds || []).includes(u.id) ? '<span class="seat-role-dot mod">MOD</span>' : '';
        const micClass = seat.muted ? 'locked' : seat.micOn ? 'on' : 'off';
        const micIcon = seat.muted ? '🚫' : seat.micOn ? '🎤' : '🔇';
        return `
        <div class="seat-slot" onclick="window.clickSeat('${room.id}', ${idx})">
          <div class="seat-circle occupied ${seat.speaking && seat.micOn && !seat.muted ? 'speaking' : ''}">
            ${window.renderUserAvatar(u, 54, false)}
            ${ownerTag}
            <span class="seat-mic-badge ${micClass}">${micIcon}</span>
          </div>
          <div class="seat-label">
            ${window.esc(u.name)}
            ${seat.speaking && seat.micOn && !seat.muted ? `<span class="voice-eq-bar"><span></span><span></span><span></span></span>` : ''}
          </div>
        </div>`;
      }).join('')}
    </div>

    <!-- Mini Text Chat -->
    <div class="room-chat-area" id="room-chat-scroll">
      ${room.messages.map(m => {
        if (m.type === 'system') return `<div class="chat-bubble system">${window.esc(m.text)}</div>`;
        if (m.type === 'gift') return `<div class="chat-bubble gift">🎁 <b>${window.esc(m.author)}</b> ${window.esc(m.text)}</div>`;
        return `<div class="chat-bubble"><span class="chat-author">${window.esc(m.author)}</span>${window.esc(m.text)}</div>`;
      }).join('')}
    </div>

    ${window.ui.emojiPickerOpen ? `
      <div style="position:relative;z-index:3;display:flex;align-items:center;justify-content:space-around;padding:7px 10px;background:rgba(14,18,38,0.96);border-top:1px solid var(--border-subtle);">
        ${['🔥','🎉','👏','💜','⚡','🎧','😂','👑','🚀','💎'].map(em => `<button style="font-size:20px;padding:3px 6px;" onclick="window.sendRoomEmoji('${room.id}','${em}')">${em}</button>`).join('')}
      </div>
    ` : ''}

    <!-- Fixed Bottom Message & Voice Controls Bar -->
    <div class="room-controls-bar">
      <button class="icon-btn" style="background:${mySeat && mySeat.micOn ? 'rgba(16,185,129,0.22)' : 'rgba(244,63,94,0.2)'};color:${mySeat && mySeat.micOn ? '#6ee7b7' : '#fda4af'};" onclick="window.toggleMyMic('${room.id}')" title="Mikrofon">
        ${mySeat && mySeat.micOn ? window.VEXONA_ICONS.micOn : window.VEXONA_ICONS.micOff}
      </button>
      ${mySeat ? `<button class="icon-btn" onclick="window.standUpSeat('${room.id}')" title="Koltuktan Kalk">⬆️</button>` : ''}
      <input id="room-chat-input" class="room-chat-input" type="text" placeholder="Mesaj yaz..." onkeydown="if(event.key==='Enter')window.sendRoomMessage('${room.id}')" />
      <button class="icon-btn" onclick="window.toggleEmojiPicker()" title="Emoji">😊</button>
      <button class="icon-btn" style="background:rgba(245,158,11,0.2);color:#fde68a;" onclick="window.openSendGiftModal('g_spark','${room.id}')" title="Hediye Gönder">${window.VEXONA_ICONS.gift}</button>
      <button class="icon-btn" style="background:var(--grad-brand);color:#fff;" onclick="window.sendRoomMessage('${room.id}')" title="Gönder">${window.VEXONA_ICONS.send}</button>
    </div>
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
        <div style="position:absolute;bottom:10px;left:12px;color:#fff;font-size:12px;font-weight:600;">${window.esc(cat.sub)} • ${cat.activeRooms} aktif oda</div>
      </div>
      <div class="grid-2">
        <button class="btn-primary" style="padding:12px;" onclick="window.openModal('create_room','${cat.id}')">➕ ODA AÇ</button>
        <button class="btn-gold" style="padding:12px;" onclick="window.autoMatchRoom('${cat.id}')">⚡ EŞLEŞ</button>
      </div>
      ${matchingRooms.length ? `
        <div style="font-size:12px;font-weight:700;color:var(--text-secondary);">Bu Kategorideki Odalar</div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${matchingRooms.map(r => `<div class="list-card" style="cursor:pointer;" onclick="window.closeModal();window.joinVoiceRoom('${r.id}')"><div><div class="list-card-title">${window.esc(r.name)}</div><div class="list-card-sub">${r.seats.filter(Boolean).length}/${r.maxUsers} kişi</div></div><span style="color:var(--accent-cyan);font-weight:700;">Katıl →</span></div>`).join('')}
        </div>` : `<div class="list-card"><span style="font-size:12px;color:var(--text-secondary);">İlk odayı sen kurabilir veya genel eşleşmeyi başlatabilirsin!</span></div>`}
    `;
  } else if (type === 'create_room') {
    const defCat = payload || 'battle_arena';
    body = `
      <div class="sheet-header"><div class="sheet-title">🎙️ Yeni Sesli Oda Aç</div><button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
      <div class="field"><label>Oda Adı</label><input id="cr-name" type="text" placeholder="Örn: Gece Strateji Sohbeti" /></div>
      <div class="field"><label>Açıklama</label><input id="cr-desc" type="text" placeholder="Kısa oda açıklaması..." /></div>
      <div class="grid-2">
        <div class="field"><label>Kategori</label>
          <select id="cr-cat">${window.VEXONA_CATEGORIES.map(c => `<option value="${c.id}" ${c.id === defCat ? 'selected' : ''}>${c.emoji} ${window.esc(c.name)}</option>`).join('')}</select>
        </div>
        <div class="field"><label>Maks. Kullanıcı</label>
          <select id="cr-max"><option value="4">4 Koltuk</option><option value="6">6 Koltuk</option><option value="8" selected>8 Koltuk</option></select>
        </div>
      </div>
      <div class="field"><label>Oda Kuralları</label><input id="cr-rules" type="text" value="Saygılı iletişim, spam yasak." /></div>
      <div class="grid-2">
        <label class="list-card" style="cursor:pointer;font-size:12px;"><input id="cr-private" type="checkbox" style="width:auto;" onchange="document.getElementById('cr-pass-wrap').style.display=this.checked?'flex':'none'" /> 🔒 Şifreli / Özel Oda</label>
        <label class="list-card" style="cursor:pointer;font-size:12px;"><input id="cr-match" type="checkbox" checked style="width:auto;" /> ⚡ Otomatik Eşleşme</label>
      </div>
      <div class="field" id="cr-pass-wrap" style="display:none;"><label>Oda Şifresi</label><input id="cr-password" type="text" placeholder="Örn: 1234" /></div>
      <button class="btn-primary" style="width:100%;padding:12px;" onclick="window.submitCreateRoom()">Odayı Oluştur ve Katıl</button>
    `;
  } else if (type === 'room_admin') {
    const room = window.state.rooms.find(r => r.id === payload);
    if (!room) return '';
    body = `
      <div class="sheet-header"><div class="sheet-title">⚙️ Oda Yönetimi</div><button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
      <div class="grid-2">
        <button class="btn-secondary" onclick="window.toggleRoomLock('${room.id}')">${room.locked ? '🔓 Kilidi Aç' : '🔒 Odayı Kilitle'}</button>
        <button class="btn-secondary" onclick="window.toggleRoomMatch('${room.id}')">${room.autoMatch ? '⏸ Eşleşmeyi Durdur' : '⚡ Eşleşmeyi Başlat'}</button>
        <button class="btn-secondary" onclick="window.toggleRoomPrivacy('${room.id}')">${room.isPrivate ? '🌍 Herkese Açık Yap' : '🛡️ Özel Oda Yap'}</button>
        <button class="btn-danger" onclick="window.closeRoomPermanently('${room.id}')">Odayı Kapat</button>
      </div>
      <div class="field">
        <label>Oda Kurallarını Düzenle</label>
        <div style="display:flex;gap:6px;">
          <input id="ra-rules" type="text" value="${window.esc(room.rules)}" />
          <button class="btn-primary" onclick="window.saveRoomRules('${room.id}')">Kaydet</button>
        </div>
      </div>
      <div style="font-size:12px;font-weight:700;color:var(--text-secondary);">Koltuktaki Kullanıcılar</div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${room.seats.map((s, idx) => {
          if (!s) return '';
          const u = window.getUser(s.userId);
          return `<div class="list-card">
            <div class="list-card-left">${window.renderUserAvatar(u, 32, false)}<div class="list-card-title" style="font-size:12.5px;">${window.esc(u.name)}</div></div>
            ${u.id !== window.state.currentUserId ? `
              <div style="display:flex;gap:5px;">
                <button class="btn-secondary" style="padding:4px 8px;font-size:11px;" onclick="window.modMuteSeat('${room.id}',${idx})">${s.muted ? 'Sesi Aç' : 'Sustur'}</button>
                <button class="btn-secondary" style="padding:4px 8px;font-size:11px;" onclick="window.modToggleRole('${room.id}','${u.id}')">${(room.modIds||[]).includes(u.id) ? 'Mod Al' : 'Mod Yap'}</button>
                <button class="btn-danger" style="padding:4px 8px;font-size:11px;" onclick="window.modKickSeat('${room.id}',${idx})">Çıkar</button>
              </div>` : `<span class="badge-pill amber">Sen</span>`}
          </div>`;
        }).join('')}
      </div>
      <div style="font-size:12px;font-weight:700;color:var(--text-secondary);">Son Yönetim Kayıtları</div>
      <div style="display:flex;flex-direction:column;gap:6px;">
        ${window.state.auditLogs.slice(0, 3).map(l => `<div class="list-card" style="padding:7px 10px;"><span style="font-size:11px;color:var(--text-secondary);">[${l.time}] ${window.esc(l.text)}</span></div>`).join('')}
      </div>
    `;
  } else if (type === 'send_gift') {
    const { giftId, roomId } = payload || {};
    const me = window.getMe();
    const targets = window.state.users.filter(u => u.id !== me.id);
    body = `
      <div class="sheet-header"><div class="sheet-title">🎁 Dijital Hediye Gönder</div><button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
      <div class="field"><label>Alıcı</label>
        <select id="gift-target">${targets.map(u => `<option value="${u.id}">${window.esc(u.name)} (${window.esc(u.username)})</option>`).join('')}</select>
      </div>
      <div class="grid-3">
        ${window.VEXONA_GIFTS.map(g => `
          <button class="store-card" style="cursor:pointer;${g.id === giftId ? 'border-color:var(--accent-amber);' : ''}" onclick="window.sendGift('${g.id}', document.getElementById('gift-target').value, '${roomId || ''}')">
            <div style="font-size:28px;">${g.icon}</div>
            <div style="font-size:10.5px;font-weight:700;">${window.esc(g.name)}</div>
            <div class="store-price-tag">${window.VEXONA_ICONS.orb(11)} ${g.cost}</div>
          </button>
        `).join('')}
      </div>
      <div style="font-size:11.5px;color:var(--text-secondary);text-align:center;">Bakiyen: <b style="color:#fde68a;">${me.orbs.toLocaleString('tr-TR')} Orb</b></div>
    `;
  } else if (type === 'direct_chat') {
    const conv = window.state.conversations.find(c => c.userId === payload);
    const u = window.getUser(payload);
    if (conv) conv.unread = 0;
    body = `
      <div class="sheet-header">
        <div class="list-card-left">${window.renderUserAvatar(u, 36, true)}<div><div class="sheet-title" style="font-size:15px;">${window.esc(u.name)}</div><div style="font-size:11px;color:#6ee7b7;">${u.online ? 'Çevrimiçi' : 'Çevrimdışı'}</div></div></div>
        <div style="display:flex;gap:6px;">
          <button class="icon-btn" onclick="window.blockUser('${u.id}')" title="Engelle">🚫</button>
          <button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button>
        </div>
      </div>
      <div class="dm-thread" id="dm-scroll">
        ${(conv?.messages || []).map(m => `<div class="dm-msg ${m.from === 'me' ? 'me' : 'them'}">${window.esc(m.text)}<div style="font-size:9.5px;opacity:0.7;margin-top:3px;text-align:right;">${window.esc(m.time || '')}${m.from === 'me' ? ' ✓✓' : ''}</div></div>`).join('')}
      </div>
      <div style="display:flex;gap:7px;">
        <input id="dm-input" class="room-chat-input" placeholder="Özel mesaj yaz..." onkeydown="if(event.key==='Enter')window.sendDirectMessage('${u.id}')" />
        <button class="btn-primary" onclick="window.sendDirectMessage('${u.id}')">Gönder</button>
      </div>
    `;
  } else if (type === 'user_profile') {
    const u = window.getUser(payload);
    const me = window.getMe();
    const isFollowing = (me.followingIds || []).includes(u.id);
    body = `
      <div class="sheet-header"><div class="sheet-title">${window.esc(u.name)}</div><button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
      <div style="display:flex;align-items:center;gap:14px;">
        <div class="avatar-showcase" style="width:94px;height:112px;">${window.renderAvatarSVG(u.avatarConfig || {}, 'full')}</div>
        <div style="display:flex;flex-direction:column;gap:5px;min-width:0;">
          <div style="font-size:12px;color:var(--accent-cyan);">${window.esc(u.username)} • Sv.${u.level}</div>
          <p style="font-size:12.5px;color:var(--text-secondary);">${window.esc(u.bio || 'VEXONA oyuncusu')}</p>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;">
            <span class="badge-pill rose">🔥 ${window.formatNum(u.popularity || 0)}</span>
            <span class="badge-pill cyan">🛡️ ${window.formatNum(u.protection || 0)}</span>
          </div>
        </div>
      </div>
      ${u.id !== me.id ? `
        <div class="grid-3">
          <button class="${isFollowing ? 'btn-secondary' : 'btn-primary'}" onclick="window.toggleFollow('${u.id}')">${isFollowing ? 'Takipte' : 'Takip Et'}</button>
          <button class="btn-secondary" onclick="window.openDirectChat('${u.id}')">Mesaj</button>
          <button class="btn-gold" onclick="window.openSendGiftModal('g_spark')">Hediye</button>
        </div>
        <button class="btn-secondary" style="width:100%;" onclick="window.supportUserProtection('${u.id}')">🛡️ Koruma Puanı Gönder (+50 Orb)</button>
      ` : ''}
    `;
  } else if (type === 'new_post') {
    body = `
      <div class="sheet-header"><div class="sheet-title">✍️ Yeni Gönderi</div><button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
      <div class="field"><label>Ne düşünüyorsun?</label><textarea id="np-text" rows="3" placeholder="Toplulukla paylaş..."></textarea></div>
      <div class="field"><label>Kapak Görseli (Opsiyonel)</label>
        <select id="np-img">
          <option value="">Görselsiz</option>
          ${window.VEXONA_CATEGORIES.slice(0, 6).map(c => `<option value="${c.img}">${c.emoji} ${window.esc(c.name)}</option>`).join('')}
        </select>
      </div>
      <button class="btn-primary" onclick="window.submitNewPost()">Paylaş</button>
    `;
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
    body = `
      <div class="sheet-header"><div class="sheet-title">🎯 Günlük Görevler & Etkinlikler</div><button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
      <div style="display:flex;flex-direction:column;gap:9px;">
        ${window.state.quests.map(q => {
          const done = q.progress >= q.target;
          return `<div class="list-card">
            <div class="list-card-left"><span style="font-size:22px;">${q.icon}</span><div><div class="list-card-title" style="font-size:13px;">${window.esc(q.title)}</div><div class="list-card-sub" style="color:#fde68a;">Ödül: +${q.reward} Orb • ${q.progress}/${q.target}</div></div></div>
            ${q.claimed ? `<span class="badge-pill emerald">Alındı</span>` : done ? `<button class="btn-gold" style="padding:6px 11px;font-size:11.5px;" onclick="window.claimQuest('${q.id}')">Al</button>` : `<span class="badge-pill">Devam</span>`}
          </div>`;
        }).join('')}
      </div>
    `;
  } else if (type === 'exchange') {
    const ef = window.ui.exchangeFilter || 'Tümü';
    const exCats = ['Tümü', ...new Set(window.state.exchangeListings.map(x => x.category))];
    const list = ef === 'Tümü' ? window.state.exchangeListings : window.state.exchangeListings.filter(x => x.category === ef);
    body = `
      <div class="sheet-header"><div class="sheet-title">🔄 GAME EXCHANGE</div><button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
      <div style="background:rgba(34,211,238,0.1);border:1px solid rgba(34,211,238,0.3);border-radius:12px;padding:9px 11px;font-size:11.5px;color:#cffafe;">
        🛡️ Yalnızca ilgili oyunların kullanım koşullarına uygun, devredilmesine izin verilen dijital varlıklar listelenir. Escrow & yönetici onay mekanizması aktiftir.
      </div>
      <div class="pill-tabs" style="margin-bottom:0;">
        ${exCats.map(c => `<button class="pill-tab ${ef === c ? 'active' : ''}" onclick="window.setExchangeFilter('${window.SENTINEL.escAttr(c)}')">${window.esc(c)}</button>`).join('')}
      </div>
      <button class="btn-primary" onclick="window.openModal('new_listing')">+ Yeni İlan Oluştur</button>
      <div style="display:flex;flex-direction:column;gap:10px;">
        ${list.map(ex => {
          const seller = window.getUser(ex.sellerId);
          return `<div class="listing-card">
            <div class="listing-img-wrap">
              <img src="${ex.img}" alt="" />
              <span class="room-live-tag" style="background:${ex.status === 'Onaylı' ? 'rgba(16,185,129,0.9)' : 'rgba(245,158,11,0.9)'};">${ex.status}</span>
              <span class="room-count-tag">${window.esc(ex.category)}</span>
            </div>
            <div class="room-card-body">
              <div class="room-title" style="font-size:13.5px;">${window.esc(ex.title)}</div>
              <div style="font-size:11.5px;color:var(--text-secondary);">${window.esc(ex.desc)}</div>
              <div class="room-footer">
                <span style="font-family:var(--font-display);font-size:16px;font-weight:700;color:#fde68a;">${window.esc(ex.price)}</span>
                <div style="display:flex;gap:5px;">
                  <button class="btn-secondary" style="padding:5px 8px;font-size:11px;" onclick="window.reportContent('${window.SENTINEL.escAttr(ex.title)}','Exchange ilanı şikâyeti')" title="Raporla">🚩</button>
                  <button class="btn-secondary" style="padding:5px 9px;font-size:11px;" onclick="window.toggleFavListing('${ex.id}')">${ex.fav ? '★' : '☆'}</button>
                  <button class="btn-primary" style="padding:5px 10px;font-size:11px;" onclick="window.openDirectChat('${seller.id}')">Satıcıya Yaz</button>
                </div>
              </div>
            </div>
          </div>`;
        }).join('')}
      </div>
    `;
  } else if (type === 'new_listing') {
    body = `
      <div class="sheet-header"><div class="sheet-title">📝 Yeni Pazar İlanı</div><button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
      <div class="field"><label>İlan Başlığı</label><input id="ex-title" type="text" placeholder="Örn: Devredilebilir Koleksiyon Paketi" /></div>
      <div class="grid-2">
        <div class="field"><label>Kategori</label><select id="ex-cat">${window.VEXONA_CATEGORIES.map(c => `<option>${window.esc(c.name)}</option>`).join('')}</select></div>
        <div class="field"><label>Fiyat</label><input id="ex-price" type="text" placeholder="₺500" /></div>
      </div>
      <div class="field"><label>Açıklama</label><textarea id="ex-desc" rows="2" placeholder="Devir koşulları ve içerik bilgisi..."></textarea></div>
      <button class="btn-primary" onclick="window.submitExchangeListing()">İlanı Onaya Gönder</button>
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
      <div class="list-card"><div><div class="list-card-title">E2EE Mesaj & Sesli Oda Güvenliği</div><div class="list-card-sub">Zarf: <code>signal-x3dh-dr-v1</code> • Bildirimler içerik gizler • Ses: <code>DTLS-SRTP</code></div></div><button class="btn-secondary" style="padding:5px 9px;font-size:11px;white-space:nowrap;" onclick="window.runE2EEDemoTest()">E2EE Test</button></div>
      <div class="list-card"><div><div class="list-card-title">Ödeme & Para Hareketi Güvenliği</div><div class="list-card-sub">Double-Entry Ledger • <code>Idempotency-Key</code> • Webhook HMAC • Çekim limiti & 2. Admin Onayı (Maker-Checker)</div></div><span class="badge-pill emerald">Aktif</span></div>
      <div class="list-card"><div><div class="list-card-title">Play Store & Gizlilik Uyumu</div><div class="list-card-sub">API 36 (Android 16) • HTTPS Network Config • <code>debuggable=false</code> • Play Integrity / Billing / RTDN API hazır</div></div><span class="badge-pill emerald">API 36</span></div>
      <div class="grid-2" style="gap:6px;">
        <a class="btn-secondary" style="text-align:center;text-decoration:none;font-size:11px;padding:7px 8px;" href="legal/privacy-policy.html">📜 Gizlilik Politikası</a>
        <a class="btn-secondary" style="text-align:center;text-decoration:none;font-size:11px;padding:7px 8px;" href="legal/child-safety.html">🛡️ Çocuk Güvenliği (CSAE)</a>
        <a class="btn-secondary" style="text-align:center;text-decoration:none;font-size:11px;padding:7px 8px;" href="legal/terms.html">⚖️ Kullanım & UGC</a>
        <a class="btn-secondary" style="text-align:center;text-decoration:none;font-size:11px;padding:7px 8px;" href="legal/account-deletion.html">🗑️ Hesap Silme Bilgisi</a>
      </div>
      <button class="btn-secondary" style="width:100%;font-size:11.5px;border-color:rgba(244,63,94,0.4);color:#fecdd3;" onclick="window.openSafetyFeedback()">🚨 Güvenlik / CSAE Endişesi Bildir</button>
      <div class="list-card"><div><div class="list-card-title">Çocuk & Hassas Kullanıcı Koruması</div><div class="list-card-sub">Varsayılan sıkı gizlilik ve mesaj filtresi</div></div><button class="${sec.minorProtection ? 'badge-pill cyan' : 'badge-pill'}" onclick="window.toggleMinorProtection()">${sec.minorProtection ? 'Açık' : 'Kapalı'}</button></div>
      <div class="list-card"><div><div class="list-card-title">Dosya İmza Kontrolü Testi</div><div class="list-card-sub">PNG / JPEG / GIF / WebP magic-byte doğrulama</div></div><label class="btn-secondary" style="padding:5px 9px;font-size:11px;cursor:pointer;">Test Et<input type="file" hidden accept="image/*" onchange="window.testMediaFile(this.files[0])" /></label></div>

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
        <button class="pill-tab ${at === 'store' ? 'active' : ''}" onclick="window.setAdminTab('store')">Mağaza</button>
        <button class="pill-tab ${at === 'events' ? 'active' : ''}" onclick="window.setAdminTab('events')">Etkinlik</button>
      </div>
      ${at === 'overview' ? `
        <div class="kpi-grid">
          <div class="kpi-card"><div class="kpi-num">${window.state.users.length}</div><div class="kpi-lbl">Aktif Kullanıcı</div></div>
          <div class="kpi-card"><div class="kpi-num">${window.state.rooms.length}</div><div class="kpi-lbl">Sesli Oda</div></div>
          <div class="kpi-card"><div class="kpi-num">${window.state.reports.length}</div><div class="kpi-lbl">Açık Şikâyet</div></div>
          <div class="kpi-card"><div class="kpi-num">${window.state.exchangeListings.filter(x => x.status !== 'Onaylı').length}</div><div class="kpi-lbl">Bekleyen İlan</div></div>
        </div>
        <div style="font-size:12px;font-weight:700;color:var(--text-secondary);">Son Yönetim Kayıtları</div>
        ${window.state.auditLogs.slice(0, 5).map(l => `<div class="list-card" style="padding:8px 10px;"><span style="font-size:11.5px;color:var(--text-secondary);">[${l.time}] ${window.esc(l.text)}</span></div>`).join('')}
      ` : at === 'users' ? `
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${window.state.users.map(u => `<div class="list-card"><div class="list-card-left">${window.renderUserAvatar(u, 32, false)}<div><div class="list-card-title" style="font-size:12.5px;">${window.esc(u.name)}</div><div class="list-card-sub">Sv.${u.level} • ${u.orbs ?? 0} Orb</div></div></div><button class="btn-secondary" style="padding:4px 9px;font-size:11px;" onclick="window.showToast('${window.SENTINEL.escAttr(u.name)} hesabı denetlendi')">İncele</button></div>`).join('')}
        </div>
      ` : at === 'reports' ? `
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${window.state.reports.map(r => `<div class="list-card"><div><div class="list-card-title" style="font-size:12.5px;">${window.esc(r.target)}</div><div class="list-card-sub">${window.esc(r.reason)} • ${r.date}</div></div><button class="btn-primary" style="padding:5px 9px;font-size:11px;" onclick="window.resolveReport('${r.id}')">Çöz</button></div>`).join('') || `<div class="list-card">Açık şikâyet yok!</div>`}
        </div>
      ` : at === 'store' ? `
        <div class="field"><label>Yeni Hediye Adı</label><input id="adm-g-name" type="text" placeholder="Örn: Süpernova Kristali" /></div>
        <div class="grid-2">
          <div class="field"><label>Emoji / İkon</label><input id="adm-g-icon" type="text" value="💎" /></div>
          <div class="field"><label>Fiyat (Orb)</label><input id="adm-g-cost" type="number" value="300" /></div>
        </div>
        <button class="btn-primary" onclick="window.adminAddGift()">Mağazaya Hediye Ekle</button>
      ` : at === 'events' ? `
        <div class="field"><label>Yeni Görev / Etkinlik Başlığı</label><input id="adm-q-title" type="text" placeholder="Örn: Hafta Sonu Turnuvasına Katıl" /></div>
        <div class="field"><label>Ödül (Orb)</label><input id="adm-q-reward" type="number" value="400" /></div>
        <button class="btn-gold" onclick="window.adminAddQuest()">Etkinlik / Görev Yayınla</button>
      ` : `
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${window.state.exchangeListings.map(ex => `<div class="list-card"><div><div class="list-card-title" style="font-size:12px;">${window.esc(ex.title)}</div><div class="list-card-sub">${ex.status} • ${ex.price}</div></div>${ex.status !== 'Onaylı' ? `<button class="btn-primary" style="padding:5px 10px;font-size:11px;" onclick="window.approveListing('${ex.id}')">Onayla</button>` : `<span class="badge-pill emerald">Onaylı</span>`}</div>`).join('')}
        </div>
      `}
    `;
    }
  } else if (type === 'edit_profile') {
    const me = window.getMe();
    body = `
      <div class="sheet-header"><div class="sheet-title">✏️ Profili Düzenle</div><button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
      <div class="field"><label>Görünen Ad</label><input id="ep-name" type="text" value="${window.esc(me.name)}" /></div>
      <div class="field"><label>Kullanıcı Adı</label><input id="ep-user" type="text" value="${window.esc(me.username)}" /></div>
      <div class="field"><label>Biyografi</label><textarea id="ep-bio" rows="3">${window.esc(me.bio)}</textarea></div>
      <button class="btn-primary" style="width:100%;padding:12px;" onclick="window.saveProfileEdit()">Değişiklikleri Kaydet</button>
    `;
  } else if (type === 'notifications') {
    const unreadTx = window.state.transactions.slice(0, 4);
    const logs = window.state.auditLogs.slice(0, 4);
    body = `
      <div class="sheet-header"><div class="sheet-title">🔔 Bildirim Merkezi</div><button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
      <button class="btn-gold" style="width:100%;" onclick="window.openModal('quests')">🎯 Günlük Görevleri Aç</button>
      <div style="font-size:12px;font-weight:700;color:var(--text-secondary);">Cüzdan & Ödül Hareketleri</div>
      <div style="display:flex;flex-direction:column;gap:7px;">
        ${unreadTx.map(tx => `<div class="list-card" style="padding:9px 11px;"><div><div class="list-card-title" style="font-size:12px;">${window.esc(tx.title)}</div><div class="list-card-sub">${window.esc(tx.time)}</div></div><span style="font-weight:700;color:${tx.amount>=0?'#6ee7b7':'#fda4af'};">${tx.amount>=0?'+':''}${tx.amount} Orb</span></div>`).join('')}
      </div>
      <div style="font-size:12px;font-weight:700;color:var(--text-secondary);">Topluluk & Sistem Bildirimleri</div>
      <div style="display:flex;flex-direction:column;gap:7px;">
        ${logs.map(l => `<div class="list-card" style="padding:8px 11px;"><span style="font-size:11.5px;color:var(--text-secondary);">[${l.time}] ${window.esc(l.text)}</span></div>`).join('')}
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
  } else if (type === 'exit_confirm') {
    return `<div class="exit-dialog-backdrop" onclick="if(event.target===this)window.closeModal()">
      <div class="exit-dialog-card" role="alertdialog" aria-modal="true" aria-labelledby="exit-dialog-title">
        <div class="exit-dialog-icon">🚪</div>
        <div id="exit-dialog-title" class="exit-dialog-title">Çıkmak istiyor musun?</div>
        <div class="grid-2" style="gap:10px;width:100%;">
          <button class="btn-danger" style="padding:12px;font-weight:700;" onclick="window.confirmExitApp()">Çıkış</button>
          <button class="btn-secondary" style="padding:12px;font-weight:700;" onclick="window.closeModal()">Vazgeçtim</button>
        </div>
      </div>
    </div>`;
  }

  const nestedBackBar = (type !== 'exit_confirm' && window.ui.modalHistory && window.ui.modalHistory.length > 0)
    ? `<button class="modal-back-bar" onclick="window.closeModal()" aria-label="Önceki adıma dön">← Önceki Adım</button>`
    : '';

  return `<div class="modal-backdrop" onclick="if(event.target===this)window.closeModal()">
    <div class="modal-sheet"><div class="sheet-handle"></div>${nestedBackBar}${body}</div>
  </div>`;
};

window.renderAuthOverlay = function() {
  return `
  <div class="auth-overlay">
    <div style="text-align:center;display:flex;flex-direction:column;align-items:center;gap:8px;">
      ${window.VEXONA_ICONS.logo(52)}
      <div style="font-family:var(--font-display);font-size:28px;font-weight:700;letter-spacing:0.06em;color:#fff;">VEXONA</div>
      <p style="font-size:13px;color:var(--text-secondary);">Yeni Nesil Sesli Sohbet, Oyun & Dijital Topluluk</p>
    </div>
    <div class="auth-card">
      <div style="font-family:var(--font-display);font-size:17px;font-weight:700;">Hesabına Giriş Yap / Kayıt Ol</div>
      <div class="field"><label>Kullanıcı Adı</label><input id="auth-name" type="text" value="KuzeyNova" /></div>
      <div class="field"><label>E-posta veya Telefon</label><input id="auth-email" type="email" value="kuzey@vexona.app" /></div>
      <div class="field"><label>Şifre</label><input id="auth-pass" type="password" placeholder="En az 10 karakter, büyük/küçük, rakam, sembol" oninput="window.checkAuthPassword(this.value)" /></div>
      <div id="auth-pw-hint" style="font-size:11px;color:var(--text-secondary);">Güçlü parola politikası aktif (Argon2id üretim hedefi).</div>
      <label style="display:flex;align-items:flex-start;gap:8px;font-size:11px;color:var(--text-secondary);line-height:1.4;cursor:pointer;">
        <input id="auth-consent" type="checkbox" checked style="margin-top:2px;accent-color:var(--accent-cyan);" />
        <span>18 yaşında veya büyüğüm; <a href="legal/terms.html" style="color:var(--accent-cyan);">Kullanım Koşulları &amp; UGC</a>, <a href="legal/privacy-policy.html" style="color:var(--accent-cyan);">Gizlilik Politikası</a> ve <a href="legal/child-safety.html" style="color:var(--accent-cyan);">Çocuk Güvenliği (CSAE)</a> standartlarını kabul ediyorum.</span>
      </label>
      <button class="btn-primary" style="width:100%;padding:12px;" onclick="window.completeAuth()">Giriş Yap & Keşfet</button>
    </div>
  </div>`;
};
