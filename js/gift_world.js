/* LOBI GIFT WORLD — 16 Categories, 1–100,000 Loby Gold Catalog, 6-Tier Animations & Virtual Couple/Marriage */

window.LOBI_GIFT_CATS = [
  { id: 'all', name: 'Tümü', icon: '🎁' },
  { id: 'fav', name: 'Favoriler', icon: '⭐' },
  { id: 'hearts', name: 'Kalpler & Romantik', icon: '💖' },
  { id: 'flowers', name: 'Çiçekler & Doğa', icon: '🌹' },
  { id: 'animals', name: 'Hayvanlar', icon: '🧸' },
  { id: 'food', name: 'Yiyecek & İçecek', icon: '☕' },
  { id: 'fun', name: 'Eğlence & Komik', icon: '🎈' },
  { id: 'gaming', name: 'Oyun & Gamer', icon: '🎮' },
  { id: 'luxury', name: 'Lüks & VIP', icon: '👑' },
  { id: 'vehicles', name: 'Otomobil & Ulaşım', icon: '🏎️' },
  { id: 'lifestyle', name: 'Ev & Yaşam', icon: '🏰' },
  { id: 'gems', name: 'Mücevher & Taş', icon: '💎' },
  { id: 'rings', name: 'Yüzük & Teklif', icon: '💍' },
  { id: 'celebration', name: 'Özel Gün', icon: '🎂' },
  { id: 'music_art', name: 'Müzik & Sanat', icon: '🎧' },
  { id: 'space_fantasy', name: 'Uzay & Fantastik', icon: '🚀' },
  { id: 'seasonal', name: 'Sezonluk', icon: '🎆' },
  { id: 'mystery', name: 'Sürpriz', icon: '🧰' }
];

window.getGiftAnimTier = function(cost) {
  if (cost <= 100) return { level: 1, label: 'Hızlı', cls: 't1', dur: 1100 };
  if (cost <= 1000) return { level: 2, label: 'Renkli', cls: 't2', dur: 1600 };
  if (cost <= 10000) return { level: 3, label: 'Büyük', cls: 't3', dur: 2200 };
  if (cost <= 30000) return { level: 4, label: 'Premium', cls: 't4', dur: 2800 };
  if (cost <= 60000) return { level: 5, label: 'Tam Ekran', cls: 't5', dur: 3400 };
  return { level: 6, label: 'Efsanevi', cls: 't6', dur: 4200 };
};

window.LOBI_GIFTS_CATALOG = [
  // A. Ucuz ve günlük (1–120)
  { id: 'gw_single_heart', cat: 'hearts', name: 'Tek Kalp', icon: '❤️', cost: 1, popular: true },
  { id: 'gw_smile', cat: 'fun', name: 'Gülümseme', icon: '😊', cost: 5 },
  { id: 'gw_mini_star', cat: 'space_fantasy', name: 'Mini Yıldız', icon: '⭐', cost: 10 },
  { id: 'gw_coffee', cat: 'food', name: 'Kahve', icon: '☕', cost: 15, popular: true },
  { id: 'gw_small_flower', cat: 'flowers', name: 'Küçük Çiçek', icon: '🌸', cost: 20 },
  { id: 'gw_kiss', cat: 'hearts', name: 'Öpücük', icon: '💋', cost: 25 },
  { id: 'gw_daisy', cat: 'flowers', name: 'Papatya', icon: '🌼', cost: 30 },
  { id: 'gw_chocolate', cat: 'food', name: 'Çikolata', icon: '🍫', cost: 35 },
  { id: 'gw_cute_cat', cat: 'animals', name: 'Sevimli Kedi', icon: '🐱', cost: 40, popular: true },
  { id: 'gw_mini_bear', cat: 'animals', name: 'Mini Ayıcık', icon: '🧸', cost: 50 },
  { id: 'gw_balloon', cat: 'fun', name: 'Balon', icon: '🎈', cost: 60 },
  { id: 'gw_gift_box', cat: 'mystery', name: 'Hediye Kutusu', icon: '🎁', cost: 75 },
  { id: 'gw_rainbow', cat: 'flowers', name: 'Gökkuşağı', icon: '🌈', cost: 90 },
  { id: 'gw_heart_balloon', cat: 'hearts', name: 'Kalp Balonu', icon: '💗', cost: 100 },
  { id: 'gw_sweet_panda', cat: 'animals', name: 'Tatlı Panda', icon: '🐼', cost: 120, isNew: true },
  // B. Orta (150–1.500)
  { id: 'gw_red_rose', cat: 'flowers', name: 'Kırmızı Gül', icon: '🌹', cost: 150, popular: true },
  { id: 'gw_bouquet', cat: 'flowers', name: 'Buket', icon: '💐', cost: 200 },
  { id: 'gw_plush_bear', cat: 'animals', name: 'Peluş Ayıcık', icon: '🐻', cost: 250 },
  { id: 'gw_heart_cake', cat: 'celebration', name: 'Kalpli Pasta', icon: '🎂', cost: 300 },
  { id: 'gw_gold_star', cat: 'space_fantasy', name: 'Altın Yıldız', icon: '🌟', cost: 350 },
  { id: 'gw_cute_dog', cat: 'animals', name: 'Sevimli Köpek', icon: '🐶', cost: 400 },
  { id: 'gw_flower_basket', cat: 'flowers', name: 'Çiçek Sepeti', icon: '🧺', cost: 450 },
  { id: 'gw_love_letter', cat: 'hearts', name: 'Romantik Mektup', icon: '💌', cost: 500 },
  { id: 'gw_diamond_heart', cat: 'gems', name: 'Pırlanta Kalp', icon: '💝', cost: 600 },
  { id: 'gw_music_box', cat: 'music_art', name: 'Müzik Kutusu', icon: '🎵', cost: 700 },
  { id: 'gw_silver_crown', cat: 'luxury', name: 'Gümüş Taç', icon: '🥈', cost: 800 },
  { id: 'gw_love_balloon', cat: 'hearts', name: 'Aşk Balonu', icon: '💖', cost: 900 },
  { id: 'gw_gold_butterfly', cat: 'flowers', name: 'Altın Kelebek', icon: '🦋', cost: 1000, isNew: true },
  { id: 'gw_rose_garden', cat: 'flowers', name: 'Gül Bahçesi', icon: '🌺', cost: 1200 },
  { id: 'gw_big_bear', cat: 'animals', name: 'Büyük Ayıcık', icon: '🧸', cost: 1500 },
  // C. Değerli (2.000–10.000)
  { id: 'gw_gold_rose', cat: 'flowers', name: 'Altın Gül', icon: '🥀', cost: 2000 },
  { id: 'gw_diamond_necklace', cat: 'gems', name: 'Pırlanta Kolye', icon: '📿', cost: 2500 },
  { id: 'gw_gold_bracelet', cat: 'gems', name: 'Altın Bileklik', icon: '✨', cost: 3000 },
  { id: 'gw_crystal_heart', cat: 'hearts', name: 'Kristal Kalp', icon: '💎', cost: 3500 },
  { id: 'gw_luxury_choco', cat: 'food', name: 'Lüks Çikolata', icon: '🎁', cost: 4000 },
  { id: 'gw_love_car', cat: 'vehicles', name: 'Aşk Arabası', icon: '🚗', cost: 4500 },
  { id: 'gw_diamond_crown', cat: 'luxury', name: 'Elmas Taç', icon: '👑', cost: 5000, popular: true },
  { id: 'gw_romantic_boat', cat: 'vehicles', name: 'Romantik Tekne', icon: '⛵', cost: 6000 },
  { id: 'gw_luxury_watch', cat: 'luxury', name: 'Lüks Saat', icon: '⌚', cost: 7000 },
  { id: 'gw_butterfly_garden', cat: 'flowers', name: 'Kelebek Bahçesi', icon: '🌸', cost: 8000 },
  { id: 'gw_diamond_ring', cat: 'rings', name: 'Pırlanta Yüzük', icon: '💍', cost: 9000, isRing: true },
  { id: 'gw_royal_throne', cat: 'luxury', name: 'Kraliyet Tahtı', icon: '🪑', cost: 10000 },
  // D. Premium & VIP (12.000–100.000)
  { id: 'gw_vip_sportscar', cat: 'vehicles', name: 'VIP Spor Araba', icon: '🏎️', cost: 12000, popular: true },
  { id: 'gw_gold_dragon', cat: 'space_fantasy', name: 'Altın Ejderha', icon: '🐉', cost: 15000 },
  { id: 'gw_luxury_heli', cat: 'vehicles', name: 'Lüks Helikopter', icon: '🚁', cost: 18000 },
  { id: 'gw_crystal_palace', cat: 'lifestyle', name: 'Kristal Saray', icon: '🏯', cost: 20000 },
  { id: 'gw_private_yacht', cat: 'vehicles', name: 'Özel Yat', icon: '🛥️', cost: 25000 },
  { id: 'gw_diamond_choker', cat: 'gems', name: 'Elmas Kolye', icon: '💎', cost: 30000 },
  { id: 'gw_gold_royal_car', cat: 'vehicles', name: 'Altın Kraliyet Arabası', icon: '🚘', cost: 35000 },
  { id: 'gw_private_island', cat: 'lifestyle', name: 'Özel Ada', icon: '🏝️', cost: 40000 },
  { id: 'gw_luxury_mansion', cat: 'lifestyle', name: 'Lüks Malikâne', icon: '🏡', cost: 45000 },
  { id: 'gw_super_sportscar', cat: 'vehicles', name: 'Süper Spor Araba', icon: '🏁', cost: 50000 },
  { id: 'gw_spaceship', cat: 'space_fantasy', name: 'Uzay Gemisi', icon: '🚀', cost: 60000 },
  { id: 'gw_legend_dragon', cat: 'space_fantasy', name: 'Efsanevi Ejderha', icon: '🔥', cost: 70000 },
  { id: 'gw_gold_castle', cat: 'lifestyle', name: 'Altın Şato', icon: '🏰', cost: 80000 },
  { id: 'gw_galaxy', cat: 'space_fantasy', name: 'Galaksi', icon: '🌌', cost: 90000 },
  { id: 'gw_lobi_legend', cat: 'luxury', name: 'LOBI Efsanesi', icon: '🌠', cost: 100000, popular: true },
  // 10-Ring Romantic Collection (remaining 9 alongside gw_diamond_ring)
  { id: 'ring_silver', cat: 'rings', name: 'Gümüş Yüzük', icon: '💍', cost: 500, isRing: true },
  { id: 'ring_gold', cat: 'rings', name: 'Altın Yüzük', icon: '💍', cost: 1500, isRing: true },
  { id: 'ring_heart', cat: 'rings', name: 'Kalp Yüzük', icon: '💖', cost: 3500, isRing: true },
  { id: 'ring_sapphire', cat: 'rings', name: 'Safir Yüzük', icon: '🔷', cost: 15000, isRing: true },
  { id: 'ring_emerald', cat: 'rings', name: 'Zümrüt Yüzük', icon: '💚', cost: 22000, isRing: true },
  { id: 'ring_ruby', cat: 'rings', name: 'Yakut Yüzük', icon: '❤️‍🔥', cost: 32000, isRing: true },
  { id: 'ring_infinity', cat: 'rings', name: 'Sonsuzluk Yüzüğü', icon: '♾️', cost: 50000, isRing: true },
  { id: 'ring_royal', cat: 'rings', name: 'Kraliyet Yüzüğü', icon: '👑', cost: 75000, isRing: true },
  { id: 'ring_lobi_legend', cat: 'rings', name: 'LOBI Efsane Yüzüğü', icon: '🌠', cost: 100000, isRing: true },
  // Gaming, Music, Seasonal & Surprise
  { id: 'gw_pro_gamepad', cat: 'gaming', name: 'Neon Kontrolcü', icon: '🎮', cost: 350, isNew: true },
  { id: 'gw_champ_cup', cat: 'gaming', name: 'Şampiyon Kupası', icon: '🏆', cost: 2200 },
  { id: 'gw_newyear_fire', cat: 'seasonal', name: 'Yılbaşı Havai Fişeği', icon: '🎆', cost: 1200, isLimited: true },
  { id: 'gw_mystery_chest', cat: 'mystery', name: 'Gizem Sandığı', icon: '🧰', cost: 850, isNew: true }
].map(g => ({ ...g, active: true, desc: `Seviye ${window.getGiftAnimTier(g.cost).level} animasyonlu LOBI hediyesi` }));

window.getGiftAnimMode = function() {
  return (window.state && window.state.giftAnimMode) || 'full'; // 'full' | 'reduced' | 'off'
};

window.setGiftAnimMode = function(mode) {
  window.state.giftAnimMode = mode;
  window.renderOverlays();
  window.showToast(mode === 'off' ? 'Hediye animasyonları kapatıldı' : mode === 'reduced' ? 'Azaltılmış animasyon açıldı' : 'Tam animasyon açıldı');
};

window.toggleGiftFav = function(giftId) {
  window.state.giftFavs = Array.isArray(window.state.giftFavs) ? window.state.giftFavs : [];
  const idx = window.state.giftFavs.indexOf(giftId);
  if (idx >= 0) window.state.giftFavs.splice(idx, 1);
  else window.state.giftFavs.push(giftId);
  window.vibrateTap?.(8);
  window.renderApp();
};

window.playGiftWorldAnimation = function(gift, qty = 1, recipientName = '') {
  const mode = window.getGiftAnimMode();
  if (mode === 'off' || !gift) return;
  const tier = window.getGiftAnimTier(gift.cost);
  const dur = mode === 'reduced' ? 900 : tier.dur;
  const old = document.getElementById('gw-anim-stage');
  if (old) old.remove();
  const el = document.createElement('div');
  el.id = 'gw-anim-stage';
  el.className = `gw-anim-stage ${tier.cls}${mode === 'reduced' ? ' reduced' : ''}`;
  el.innerHTML = `
    <div class="gw-anim-card">
      <div class="gw-anim-tier">SEVİYE ${tier.level} • ${tier.label.toUpperCase()}</div>
      <div class="gw-anim-icon">${gift.icon}</div>
      <div class="gw-anim-title">${window.esc(gift.name)}${qty > 1 ? ` ×${qty}` : ''}</div>
      ${recipientName ? `<div class="gw-anim-sub">${window.esc(recipientName)} kişisine gönderildi</div>` : `<div class="gw-anim-sub">Animasyon Önizlemesi</div>`}
    </div>`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), dur);
};

window.openGiftConfirm = function(giftId, recipientId = '', roomId = '') {
  const me = window.getMe();
  const firstOther = window.state.users.find(u => u.id !== me.id);
  window.ui.gwConfirm = {
    giftId,
    recipientId: recipientId || (firstOther ? firstOther.id : me.id),
    qty: 1,
    roomId: roomId || ''
  };
  window.openModal('gw_confirm');
};

window.confirmGiftWorldSend = function() {
  const cfg = window.ui.gwConfirm;
  if (!cfg) return;
  const gift = window.LOBI_GIFTS_CATALOG.find(g => g.id === cfg.giftId);
  if (!gift || !gift.active) { window.showToast('Hediye bulunamadı'); return; }
  const qty = Math.max(1, Math.min(99, Number(cfg.qty) || 1));
  const total = gift.cost * qty;
  const me = window.getMe();
  if ((me.orbs || 0) < total) {
    window.closeModal();
    window.openOrbStore();
    window.showToast(`⚠️ Yetersiz Loby Gold (${total.toLocaleString('tr-TR')} gerekli)`);
    return;
  }
  const target = window.getUser(cfg.recipientId);
  const auraMult = typeof window.getVipAuraMultiplier === 'function' ? window.getVipAuraMultiplier(me, target) : 1;
  const auraGain = Math.min(50000, Math.round(total * 0.5)) * auraMult;
  me.orbs -= total;
  target.giftsReceived = (target.giftsReceived || 0) + qty;
  target.popularity = (target.popularity || 0) + auraGain;
  if (typeof window.addDmAuraBond === 'function') {
    window.addDmAuraBond(target.id, Math.max(10, Math.round(total * auraMult)));
  }
  window.state.giftHistory = Array.isArray(window.state.giftHistory) ? window.state.giftHistory : [];
  window.state.giftHistory.unshift({
    id: 'gh_' + Date.now(),
    giftId: gift.id,
    name: gift.name,
    icon: gift.icon,
    qty,
    totalCost: total,
    auraAmount: auraGain,
    senderId: me.id,
    recipientId: target.id,
    recipientName: target.name,
    ts: new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
  });
  const targetRoomId = cfg.roomId || window.ui.activeRoomId || '';
  if (!targetRoomId && typeof window.sendDmGiftNotification === 'function') {
    window.sendDmGiftNotification(target.id, {
      icon: gift.icon,
      name: gift.name,
      qty,
      cost: total,
      kind: 'gift',
      text: `${gift.icon} ${gift.name}${qty > 1 ? ` ×${qty}` : ''} gönderildi (${total.toLocaleString('tr-TR')} Loby Gold)`
    });
  }
  window.vibrateTap?.(18);
  if (targetRoomId) {
    window.closeAllModals();
  } else {
    window.closeModal();
  }
  window.renderApp();
  window.renderOverlays();
  if (targetRoomId) {
    if (typeof window.showToast === 'function') {
      window.showToast(`🎁 ${gift.name} gönderildi! 3 saniye içinde odada görünecek...`);
    }
    const senderName = me.name;
    const targetName = target.name;
    setTimeout(() => {
      const r = (window.state.rooms || []).find(x => x.id === targetRoomId);
      if (r) {
        r.messages.push({ id: 'gf_' + Date.now(), type: 'gift', author: senderName, text: `${targetName} kişisine ${gift.icon} ${gift.name}${qty > 1 ? ` ×${qty}` : ''} gönderdi!` });
        if (typeof window.saveVexonaState === 'function') window.saveVexonaState();
      }
      window.renderOverlays();
      if (window.triggerGiftAnim) {
        window.triggerGiftAnim({ ...gift, name: qty > 1 ? `${gift.name} ×${qty}` : gift.name }, senderName, targetName);
      } else {
        window.playGiftWorldAnimation(gift, qty, targetName);
      }
    }, 3000);
  } else {
    window.playGiftWorldAnimation(gift, qty, target.name);
  }
};

window.sendCoupleProposalUI = function(toUserId, ringId) {
  const me = window.getMe();
  if (!toUserId || toUserId === me.id) { window.showToast('Lütfen bir kullanıcı seç'); return; }
  const ring = window.LOBI_GIFTS_CATALOG.find(g => g.id === ringId) || window.LOBI_GIFTS_CATALOG.find(g => g.isRing);
  window.state.virtualCouple = {
    partnerId: toUserId,
    partnerName: window.getUser(toUserId).name,
    ringId: ring.id,
    ringName: ring.name,
    ringIcon: ring.icon,
    stage: 'pending',
    startedAt: new Date().toISOString()
  };
  window.playGiftWorldAnimation(ring, 1, window.getUser(toUserId).name);
  window.renderOverlays();
  window.showToast(`💍 ${window.getUser(toUserId).name} kişisine teklif gönderildi (karşılıklı rıza gerekir)`);
};

window.acceptVirtualCoupleDemo = function(stage = 'dating') {
  if (!window.state.virtualCouple) return;
  window.state.virtualCouple.stage = stage;
  window.state.virtualCouple.startedAt = new Date().toISOString();
  window.renderApp();
  window.showToast(stage === 'married' ? '💞 Sanal evlilik töreni tamamlandı!' : stage === 'engaged' ? '💍 Sanal nişan onaylandı!' : '💖 Artık sanal çiftsiniz!');
};

window.endVirtualCoupleUI = function() {
  window.state.virtualCouple = null;
  window.renderApp();
  window.showToast('Sanal ilişki durumu sonlandırıldı');
};

window.adminAddGiftWorld = function() {
  const name = (document.getElementById('adm-gw-name')?.value || '').trim();
  const icon = (document.getElementById('adm-gw-icon')?.value || '🎁').trim();
  const cat = document.getElementById('adm-gw-cat')?.value || 'mystery';
  const cost = Number(document.getElementById('adm-gw-cost')?.value || 0);
  if (!name || !Number.isInteger(cost) || cost < 1 || cost > 100000) {
    window.showToast('Hediye adı ve 1–100.000 arası Loby Gold fiyatı gerekli');
    return;
  }
  window.LOBI_GIFTS_CATALOG.unshift({
    id: 'gw_' + Date.now(),
    cat,
    name,
    icon,
    cost,
    active: true,
    isNew: true,
    desc: `Seviye ${window.getGiftAnimTier(cost).level} yönetici hediyesi`
  });
  window.renderOverlays();
  window.showToast(`✅ ${name} (${cost.toLocaleString('tr-TR')} Loby Gold) eklendi`);
};

window.renderGiftWorldStore = function() {
  const cat = window.ui.gwCat || 'all';
  const sort = window.ui.gwSort || 'default';
  const q = (window.ui.gwQuery || '').trim().toLowerCase();
  const favs = window.state.giftFavs || [];
  let list = window.LOBI_GIFTS_CATALOG.filter(g => g.active !== false);
  if (cat === 'fav') list = list.filter(g => favs.includes(g.id));
  else if (cat !== 'all') list = list.filter(g => g.cat === cat);
  if (q) list = list.filter(g => g.name.toLowerCase().includes(q));
  if (sort === 'asc') list = [...list].sort((a, b) => a.cost - b.cost);
  else if (sort === 'desc') list = [...list].sort((a, b) => b.cost - a.cost);
  else if (sort === 'popular') list = [...list].sort((a, b) => (b.popular ? 1 : 0) - (a.popular ? 1 : 0));
  else if (sort === 'new') list = [...list].sort((a, b) => (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0));
  else if (sort === 'premium') list = list.filter(g => g.cost >= 10000).sort((a, b) => b.cost - a.cost);

  return `
  <div style="display:flex;flex-direction:column;gap:8px;">
    <div class="list-card" style="padding:8px 11px;background:linear-gradient(90deg,rgba(244,114,182,0.16),rgba(139,92,246,0.14));border-color:rgba(244,114,182,0.35);">
      <div style="font-size:12px;font-weight:800;color:#fbcfe8;">🎁 LOBI GIFT WORLD (${window.LOBI_GIFTS_CATALOG.length} hediye)</div>
      <button class="btn-secondary" style="padding:4px 9px;font-size:10.5px;" onclick="window.openModal('couple_hub')">💍 Çift & Yüzük</button>
    </div>
    <div style="display:flex;gap:6px;">
      <input type="text" placeholder="Hediye ara..." value="${window.esc(window.ui.gwQuery || '')}" oninput="window.ui.gwQuery=this.value;window.renderApp();" style="flex:1;padding:7px 10px;border-radius:10px;background:var(--bg-card);border:1px solid var(--border-subtle);color:#fff;font-size:12px;" />
      <select onchange="window.ui.gwSort=this.value;window.renderApp();" style="padding:7px 8px;border-radius:10px;background:var(--bg-card);border:1px solid var(--border-subtle);color:#fff;font-size:11.5px;">
        <option value="default" ${sort==='default'?'selected':''}>Sırala</option>
        <option value="asc" ${sort==='asc'?'selected':''}>Ucuz→Pahalı</option>
        <option value="desc" ${sort==='desc'?'selected':''}>Pahalı→Ucuz</option>
        <option value="popular" ${sort==='popular'?'selected':''}>Popüler</option>
        <option value="new" ${sort==='new'?'selected':''}>Yeni</option>
        <option value="premium" ${sort==='premium'?'selected':''}>Premium (10k+)</option>
      </select>
    </div>
    <div class="pill-tabs" style="margin-bottom:0;">
      ${window.LOBI_GIFT_CATS.map(c => `<button class="pill-tab ${cat === c.id ? 'active' : ''}" onclick="window.ui.gwCat='${c.id}';window.renderApp();">${c.icon} ${window.esc(c.name)}</button>`).join('')}
    </div>
    <div class="grid-2">
      ${list.slice(0, 40).map(g => {
        const tier = window.getGiftAnimTier(g.cost);
        const isFav = favs.includes(g.id);
        return `
        <div class="store-card" style="padding:10px 8px;">
          <button class="gw-fav-btn" onclick="window.toggleGiftFav('${g.id}')" title="Favori">${isFav ? '⭐' : '☆'}</button>
          <span class="badge-pill ${tier.level >= 5 ? 'amber' : tier.level >= 3 ? 'rose' : 'cyan'}" style="position:absolute;top:6px;left:6px;font-size:8.5px;">S${tier.level}</span>
          <div style="font-size:32px;margin-top:8px;cursor:pointer;" onclick="window.playGiftWorldAnimation(window.LOBI_GIFTS_CATALOG.find(x=>x.id==='${g.id}'))" title="Önizle">${g.icon}</div>
          <div style="font-weight:700;font-size:12px;text-align:center;">${window.esc(g.name)}</div>
          <div class="store-price-tag" style="font-size:11.5px;">${window.VEXONA_ICONS.orb(12)} ${g.cost.toLocaleString('tr-TR')}</div>
          <div style="display:flex;gap:4px;width:100%;margin-top:4px;">
            <button class="btn-secondary" style="padding:5px 7px;font-size:10.5px;" onclick="window.playGiftWorldAnimation(window.LOBI_GIFTS_CATALOG.find(x=>x.id==='${g.id}'))">▶</button>
            <button class="btn-primary" style="flex:1;padding:5px 6px;font-size:11px;" onclick="window.openGiftConfirm('${g.id}')">Gönder</button>
          </div>
        </div>`;
      }).join('') || `<div style="grid-column:1/-1;text-align:center;color:var(--text-secondary);font-size:12px;padding:18px;">Bu filtrede hediye bulunamadı.</div>`}
    </div>
  </div>`;
};
