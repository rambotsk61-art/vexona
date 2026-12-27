/* LOBIYOGO — Visual Layered Avatar Studio, 3-Tier Store, Inventory, Outfits & ID Search */

window.AVATAR_STUDIO_CATS = [
  { id: 'hair', label: 'Saç' },
  { id: 'top', label: 'Üst' },
  { id: 'pants', label: 'Pantolon' },
  { id: 'shoes', label: 'Ayakkabı' },
  { id: 'hat', label: 'Şapka' },
  { id: 'accessory', label: 'Aksesuar' },
  { id: 'frame', label: 'Çerçeve' },
];

window.AVATAR_STUDIO_ITEMS = [
  // Hair
  { id: 'hair_short', cat: 'hair', name: 'Kısa Klasik', access: 'free', price: 0, level: 1, rarity: 'Standart', color: '#4f46e5', key: 'hairStyle', val: 'spiky' },
  { id: 'hair_long', cat: 'hair', name: 'Uzun Düz', access: 'free', price: 0, level: 1, rarity: 'Standart', color: '#7c3aed', key: 'hairStyle', val: 'long' },
  { id: 'hair_curly', cat: 'hair', name: 'Kıvırcık', access: 'free', price: 0, level: 1, rarity: 'Standart', color: '#ec4899', key: 'hairStyle', val: 'curl' },
  { id: 'hair_ponytail', cat: 'hair', name: 'At Kuyruğu', access: 'free', price: 0, level: 1, rarity: 'Standart', color: '#0ea5e9', key: 'hairStyle', val: 'ponytail' },
  { id: 'hair_cyber_wave', cat: 'hair', name: 'Siber Dalga', access: 'level', price: 0, level: 5, rarity: 'Nadir', color: '#22d3ee', key: 'hairStyle', val: 'wave' },
  { id: 'hair_vip_braid', cat: 'hair', name: 'VIP Mohawk', access: 'gold', price: 250, level: 1, rarity: 'VIP', color: '#f59e0b', key: 'hairStyle', val: 'mohawk' },
  // Tops
  { id: 'top_tshirt', cat: 'top', name: 'Temel Tişört', access: 'free', price: 0, level: 1, rarity: 'Standart', color: '#4f46e5', key: 'topColor', val: '#4f46e5' },
  { id: 'top_hoodie', cat: 'top', name: 'Kapüşonlu', access: 'free', price: 0, level: 1, rarity: 'Standart', color: '#0ea5e9', key: 'topColor', val: '#0ea5e9' },
  { id: 'top_shirt', cat: 'top', name: 'Klasik Gömlek', access: 'free', price: 0, level: 1, rarity: 'Standart', color: '#10b981', key: 'topColor', val: '#10b981' },
  { id: 'top_leather_jacket', cat: 'top', name: 'Deri Ceket', access: 'gold', price: 250, level: 1, rarity: 'Özel', color: '#1e293b', key: 'topColor', val: '#1e293b' },
  { id: 'top_phantom_jacket', cat: 'top', name: 'Hayalet Ceket', access: 'level', price: 0, level: 10, rarity: 'Nadir', color: '#7c3aed', key: 'topColor', val: '#7c3aed' },
  { id: 'top_royal_armor', cat: 'top', name: 'Kraliyet Zırhı', access: 'level', price: 0, level: 40, rarity: 'Epik', color: '#f59e0b', key: 'topColor', val: '#f59e0b' },
  // Pants
  { id: 'pants_jeans', cat: 'pants', name: 'Kot Pantolon', access: 'free', price: 0, level: 1, rarity: 'Standart', color: '#2563eb', key: 'bottomColor', val: '#2563eb' },
  { id: 'pants_jogger', cat: 'pants', name: 'Eşofman', access: 'free', price: 0, level: 1, rarity: 'Standart', color: '#334155', key: 'bottomColor', val: '#334155' },
  { id: 'pants_shorts', cat: 'pants', name: 'Şort', access: 'free', price: 0, level: 1, rarity: 'Standart', color: '#0d9488', key: 'bottomColor', val: '#0d9488' },
  { id: 'pants_cargo', cat: 'pants', name: 'Kargo Pantolon', access: 'gold', price: 180, level: 1, rarity: 'Özel', color: '#4d7c0f', key: 'bottomColor', val: '#4d7c0f' },
  { id: 'pants_classic', cat: 'pants', name: 'Klasik Kumaş', access: 'gold', price: 220, level: 1, rarity: 'Nadir', color: '#0f172a', key: 'bottomColor', val: '#0f172a' },
  // Shoes
  { id: 'shoes_sneaker', cat: 'shoes', name: 'Spor Ayakkabı', access: 'free', price: 0, level: 1, rarity: 'Standart', color: '#22d3ee', key: 'shoeColor', val: '#22d3ee' },
  { id: 'shoes_classic', cat: 'shoes', name: 'Klasik Ayakkabı', access: 'free', price: 0, level: 1, rarity: 'Standart', color: '#78350f', key: 'shoeColor', val: '#78350f' },
  { id: 'shoes_boots', cat: 'shoes', name: 'Bot', access: 'gold', price: 200, level: 1, rarity: 'Özel', color: '#334155', key: 'shoeColor', val: '#334155' },
  { id: 'shoes_neon_boots', cat: 'shoes', name: 'Neon Çizme', access: 'level', price: 0, level: 15, rarity: 'Nadir', color: '#ec4899', key: 'shoeColor', val: '#ec4899' },
  // Hats
  { id: 'hat_none', cat: 'hat', name: 'Şapkasız', access: 'free', price: 0, level: 1, rarity: 'Standart', color: '#64748b', key: 'hat', val: 'none' },
  { id: 'hat_cap', cat: 'hat', name: 'Spor Şapka', access: 'free', price: 0, level: 1, rarity: 'Standart', color: '#22d3ee', key: 'hat', val: 'cap' },
  { id: 'hat_beanie', cat: 'hat', name: 'Bere', access: 'free', price: 0, level: 1, rarity: 'Standart', color: '#ec4899', key: 'hat', val: 'beanie' },
  { id: 'hat_crown', cat: 'hat', name: 'Altın Taç', access: 'gold', price: 350, level: 1, rarity: 'VIP', color: '#fbbf24', key: 'hat', val: 'crown' },
  { id: 'hat_dragon_helm', cat: 'hat', name: 'Hale / Taç', access: 'level', price: 0, level: 20, rarity: 'Epik', color: '#fde68a', key: 'hat', val: 'halo' },
  // Accessories
  { id: 'acc_none', cat: 'accessory', name: 'Aksesuarsız', access: 'free', price: 0, level: 1, rarity: 'Standart', color: '#64748b', key: 'accessory', val: 'none' },
  { id: 'acc_glasses', cat: 'accessory', name: 'Gözlük', access: 'free', price: 0, level: 1, rarity: 'Standart', color: '#e2e8f0', key: 'accessory', val: 'glasses' },
  { id: 'acc_headset', cat: 'accessory', name: 'Oyuncu Kulaklığı', access: 'gold', price: 160, level: 1, rarity: 'Nadir', color: '#6366f1', key: 'accessory', val: 'headset' },
  { id: 'acc_visor', cat: 'accessory', name: 'Siber Vizör', access: 'gold', price: 240, level: 1, rarity: 'Epik', color: '#22d3ee', key: 'accessory', val: 'visor' },
  { id: 'acc_star_wings', cat: 'accessory', name: 'Astral Kanat', access: 'level', price: 0, level: 25, rarity: 'Epik', color: '#a855f7', key: 'wings', val: 'astral' },
  // Frames
  { id: 'frame_classic', cat: 'frame', name: 'Klasik', access: 'free', price: 0, level: 1, rarity: 'Standart', color: '#94a3b8', key: 'frame', val: 'none' },
  { id: 'frame_neon', cat: 'frame', name: 'Neon Dalga', access: 'gold', price: 150, level: 1, rarity: 'Nadir', color: '#22d3ee', key: 'frame', val: 'neon' },
  { id: 'frame_gold_vip', cat: 'frame', name: 'VIP Altın', access: 'gold', price: 400, level: 1, rarity: 'VIP', color: '#fbbf24', key: 'frame', val: 'gold' },
  { id: 'frame_fire', cat: 'frame', name: 'Alev', access: 'gold', price: 300, level: 1, rarity: 'Epik', color: '#f43f5e', key: 'frame', val: 'flame' },
  { id: 'frame_diamond_pulse', cat: 'frame', name: 'Elmas Nabız', access: 'level', price: 0, level: 30, rarity: 'Epik', color: '#67e8f9', key: 'frame', val: 'diamond' },
  { id: 'frame_legend_galaxy', cat: 'frame', name: 'Galaksi Efsane', access: 'level', price: 0, level: 50, rarity: 'Efsanevi', color: '#a855f7', key: 'frame', val: 'astral' },
];

/* Distinct SVG miniature thumbnail per product category */
window.renderStudioItemThumb = function(item) {
  const c = item.color || '#6366f1';
  if (item.cat === 'pants') {
    return `<svg width="46" height="46" viewBox="0 0 48 48"><path d="M12 8 H36 L38 42 H27 L24 24 L21 42 H10 Z" fill="${c}" stroke="#e2e8f0" stroke-width="1.5" stroke-linejoin="round"/><line x1="12" y1="14" x2="36" y2="14" stroke="#fff" stroke-opacity="0.35" stroke-width="1.5"/></svg>`;
  }
  if (item.cat === 'shoes') {
    return `<svg width="46" height="46" viewBox="0 0 48 48"><path d="M8 30 L14 18 L24 22 L38 28 Q42 32 40 36 H8 Z" fill="${c}" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/><rect x="8" y="34" width="32" height="4" rx="2" fill="#e2e8f0"/></svg>`;
  }
  if (item.cat === 'top') {
    return `<svg width="46" height="46" viewBox="0 0 48 48"><path d="M14 10 L8 18 L14 22 L14 40 H34 V22 L40 18 L34 10 L28 13 Q24 16 20 13 Z" fill="${c}" stroke="#e2e8f0" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
  }
  if (item.cat === 'hat') {
    if (item.id === 'hat_crown') return `<svg width="46" height="46" viewBox="0 0 48 48"><polygon points="8,34 11,14 20,24 24,10 28,24 37,14 40,34" fill="#fbbf24" stroke="#fef3c7" stroke-width="1.5"/></svg>`;
    return `<svg width="46" height="46" viewBox="0 0 48 48"><path d="M10 30 Q24 10 38 30 Z" fill="${c}" stroke="#fff" stroke-width="1.5"/><rect x="7" y="29" width="34" height="5" rx="2.5" fill="${c}"/></svg>`;
  }
  if (item.cat === 'hair') {
    return `<svg width="46" height="46" viewBox="0 0 48 48"><path d="M10 32 Q12 10 24 10 Q36 10 38 32 L33 22 L28 18 L24 26 L19 18 L14 23 Z" fill="${c}" stroke="#fff" stroke-width="1.2"/></svg>`;
  }
  if (item.cat === 'frame') {
    return `<svg width="46" height="46" viewBox="0 0 48 48"><circle cx="24" cy="24" r="16" fill="rgba(15,23,42,0.8)" stroke="${c}" stroke-width="4"/></svg>`;
  }
  return `<svg width="46" height="46" viewBox="0 0 48 48"><circle cx="17" cy="24" r="7" fill="none" stroke="${c}" stroke-width="2.5"/><circle cx="31" cy="24" r="7" fill="none" stroke="${c}" stroke-width="2.5"/><line x1="24" y1="24" x2="24" y2="24" stroke="${c}" stroke-width="2.5"/></svg>`;
};

window.ensureStudioState = function() {
  if (!window.state) return;
  if (!Array.isArray(window.state.ownedAvatarItems)) {
    window.state.ownedAvatarItems = window.AVATAR_STUDIO_ITEMS.filter(i => i.access === 'free').map(i => i.id);
  }
  if (!Array.isArray(window.state.avatarCombos)) window.state.avatarCombos = [];
  if (!window.ui._studioUndo) window.ui._studioUndo = [];
  if (!window.ui._studioRedo) window.ui._studioRedo = [];
};

window.studioCanUse = function(item) {
  window.ensureStudioState();
  const me = window.getMe();
  if (window.state.ownedAvatarItems.includes(item.id)) return true;
  if (item.access === 'free') return true;
  if (item.access === 'level' && (me.level || 1) >= item.level) return true;
  return false;
};

window.studioPreviewItem = function(itemId) {
  window.ensureStudioState();
  const item = window.AVATAR_STUDIO_ITEMS.find(i => i.id === itemId);
  if (!item) return;
  const me = window.getMe();
  if (!window.ui._studioDraft) window.ui._studioDraft = { ...(me.avatarConfig || {}) };
  window.ui._studioUndo.push({ ...window.ui._studioDraft });
  window.ui._studioRedo = [];
  window.ui._studioDraft[item.key] = item.val;
  window.ui._studioSelectedItem = itemId;
  window.renderOverlays();
};

window.studioUndo = () => {
  if (!window.ui._studioUndo?.length) return;
  window.ui._studioRedo.push({ ...(window.ui._studioDraft || window.getMe().avatarConfig || {}) });
  window.ui._studioDraft = window.ui._studioUndo.pop();
  window.renderOverlays();
};

window.studioRedo = () => {
  if (!window.ui._studioRedo?.length) return;
  window.ui._studioUndo.push({ ...(window.ui._studioDraft || window.getMe().avatarConfig || {}) });
  window.ui._studioDraft = window.ui._studioRedo.pop();
  window.renderOverlays();
};

window.studioBuyItem = function(itemId) {
  window.ensureStudioState();
  if (typeof window.ensureGoldState === 'function') window.ensureGoldState();
  const item = window.AVATAR_STUDIO_ITEMS.find(i => i.id === itemId);
  if (!item) return;
  if (window.state.ownedAvatarItems.includes(item.id)) { window.showToast('Bu ürüne zaten sahipsin.'); return; }
  if (item.access === 'level') {
    window.showToast(`🔒 Bu ürün Seviye ${item.level} olduğunda otomatik açılır.`);
    return;
  }
  const bal = typeof window.getGoldBalance === 'function' ? window.getGoldBalance() : (window.getMe()?.orbs || 0);
  if (bal < item.price) {
    window.showToast(`⚠️ Yeterli Loby Gold yok! Gerekli: ${item.price} Loby Gold`);
    return;
  }
  if (typeof window.recordGoldTx === 'function' && !window.recordGoldTx('avatar_purchase', -item.price, item.id)) return;
  window.state.ownedAvatarItems.push(item.id);
  window.saveVexonaState();
  window.renderOverlays();
  window.showToast(`✅ ${item.name} envanterine eklendi!`);
};

window.studioSaveAvatar = function() {
  const me = window.getMe();
  const draft = window.ui._studioDraft || me.avatarConfig || {};
  me.avatarConfig = { ...draft };
  window.ui._studioDraft = null;
  window.ui._studioUndo = [];
  window.ui._studioRedo = [];
  window.saveVexonaState();
  window.renderApp();
  window.renderOverlays();
  window.showToast('✨ Avatar kaydedildi!');
};

window.studioSaveCombo = function() {
  window.ensureStudioState();
  const name = (document.getElementById('studio-combo-name')?.value || '').trim();
  if (!name) { window.showToast('⚠️ Kombinasyon adı yazın (örn: VIP, Spor)'); return; }
  const me = window.getMe();
  const cfg = { ...(window.ui._studioDraft || me.avatarConfig || {}) };
  window.state.avatarCombos.unshift({ id: 'cmb_' + Date.now(), name, config: cfg });
  window.saveVexonaState();
  window.renderOverlays();
  window.showToast(`💾 "${name}" kombini kaydedildi!`);
};

window.studioApplyCombo = function(id) {
  window.ensureStudioState();
  const c = window.state.avatarCombos.find(x => x.id === id);
  if (!c) return;
  const me = window.getMe();
  me.avatarConfig = { ...c.config };
  window.ui._studioDraft = { ...c.config };
  window.saveVexonaState();
  window.renderApp();
  window.renderOverlays();
  window.showToast(`🎨 "${c.name}" kombini uygulandı!`);
};

window.searchUserByIdUI = function() {
  const raw = (document.getElementById('uid-search-input')?.value || '').trim().toUpperCase();
  if (!raw) { window.showToast('⚠️ Kullanıcı ID girin (örn: VX-100102)'); return; }
  const found = (window.state.users || []).find(u => (u.profileId || '').toUpperCase() === raw);
  if (!found) { window.showToast('❌ Bu ID ile eşleşen kullanıcı bulunamadı.'); return; }
  window.openUserProfileModal(found.id);
};

window.setStudioCat = cat => { window.ui.studioCat = cat; window.renderOverlays(); };

window.renderAvatarStudioModalBody = function() {
  window.ensureStudioState();
  if (typeof window.ensureGoldState === 'function') window.ensureGoldState();
  const me = window.getMe();
  const cat = window.ui.studioCat || 'pants';
  const draft = window.ui._studioDraft || me.avatarConfig || {};
  const items = window.AVATAR_STUDIO_ITEMS.filter(i => i.cat === cat);
  const gold = typeof window.getGoldBalance === 'function' ? window.getGoldBalance() : (me.orbs || 0);

  return `
    <div class="sheet-header">
      <div class="sheet-title">🎭 Avatar & Kıyafet Stüdyosu</div>
      <div style="display:flex;align-items:center;gap:6px;">
        <span class="badge-pill amber">${window.VEXONA_ICONS.orb(13)} ${gold.toLocaleString('tr-TR')} Loby Gold</span>
        <button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button>
      </div>
    </div>
    <div style="display:flex;gap:10px;align-items:center;background:rgba(15,23,42,0.75);border:1px solid var(--border-subtle);border-radius:16px;padding:10px;">
      <div style="width:92px;height:110px;flex-shrink:0;display:flex;align-items:center;justify-content:center;border-radius:12px;background:rgba(2,6,23,0.7);">${window.renderAvatarSVG(draft, 'full')}</div>
      <div style="flex:1;display:flex;flex-direction:column;gap:6px;">
        <div style="font-size:12px;font-weight:700;color:#fff;">Canlı Önizleme • Sv.${me.level || 1}</div>
        <div style="display:flex;gap:5px;">
          <button class="btn-secondary" style="padding:5px 8px;font-size:11px;" onclick="window.studioUndo()">↶ Geri Al</button>
          <button class="btn-secondary" style="padding:5px 8px;font-size:11px;" onclick="window.studioRedo()">↷ İleri</button>
        </div>
        <button class="btn-primary" style="padding:7px;font-size:11.5px;" onclick="window.studioSaveAvatar()">💾 Avatarı Kaydet</button>
      </div>
    </div>
    <div style="display:flex;gap:5px;overflow-x:auto;padding-bottom:3px;scrollbar-width:none;">
      ${window.AVATAR_STUDIO_CATS.map(c => `<button class="pill-tab ${cat === c.id ? 'active' : ''}" style="white-space:nowrap;font-size:11px;" onclick="window.setStudioCat('${c.id}')">${c.label}</button>`).join('')}
    </div>
    <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;max-height:38vh;overflow-y:auto;">
      ${items.map(item => {
        const owned = window.studioCanUse(item);
        const badge = owned ? '<span style="color:#6ee7b7;">ÜCRETSİZ / SAHİPSİN</span>' : item.access === 'gold' ? `<span style="color:#fbbf24;">${window.VEXONA_ICONS.orb(13)} ${item.price} LOBY GOLD</span>` : `<span style="color:#a5b4fc;">🔒 SV.${item.level} GEREKLİ</span>`;
        return `<div class="list-card" style="flex-direction:column;align-items:center;gap:4px;padding:8px;cursor:pointer;" onclick="window.studioPreviewItem('${item.id}')">
          ${window.renderStudioItemThumb(item)}
          <div style="font-size:11.5px;font-weight:700;color:#fff;text-align:center;">${window.esc(item.name)}</div>
          <div style="font-size:9.5px;font-weight:800;">${badge}</div>
          ${!owned && item.access === 'gold' ? `<button class="btn-gold" style="padding:4px 10px;font-size:10px;width:100%;" onclick="event.stopPropagation();window.studioBuyItem('${item.id}')">Satın Al</button>` : ''}
        </div>`;
      }).join('')}
    </div>
    <div style="display:flex;gap:6px;margin-top:4px;">
      <input id="studio-combo-name" type="text" placeholder="Kombin adı (örn: VIP, Spor)..." style="flex:1;padding:7px 9px;border-radius:10px;background:#0f172a;border:1px solid var(--border-subtle);color:#fff;font-size:11.5px;" />
      <button class="btn-secondary" style="padding:7px 10px;font-size:11px;white-space:nowrap;" onclick="window.studioSaveCombo()">Kombin Kaydet</button>
    </div>
    ${window.state.avatarCombos.length ? `<div style="display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;">${window.state.avatarCombos.map(c => `<button class="pill-tab" style="white-space:nowrap;font-size:11px;" onclick="window.studioApplyCombo('${c.id}')">👕 ${window.esc(c.name)}</button>`).join('')}</div>` : ''}
  `;
};
