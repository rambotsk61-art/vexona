/* LOBIYOGO — Room Owner Authority, Moderation, 30-Background Design Store & Gold Economy */

window.ROOM_CREATION_FEE_GOLD = 10;
window.ROOM_SEAT_OPTIONS = [4, 6, 8, 10, 12];

window.ROOM_BG_COLLECTIONS = [
  { id: 'all', label: 'Tümü' },
  { id: 'nature', label: 'Doğa' },
  { id: 'luxury', label: 'Lüks' },
  { id: 'fantasy', label: 'Fantastik' },
  { id: 'romantic', label: 'Romantik' },
  { id: 'owned', label: 'Satın Aldıklarım' },
];

window.ROOM_BACKGROUNDS = [
  // A. Doğa ve manzara (1-8)
  { id: 'bg_sunset', name: 'Gün Batımı', collection: 'nature', tier: 'Standart', priceGold: 50, img: 'assets/room_bgs/bg_sunset.jpg' },
  { id: 'bg_starry_night', name: 'Yıldızlı Gece', collection: 'nature', tier: 'Standart', priceGold: 50, img: 'assets/room_bgs/bg_starry_night.jpg' },
  { id: 'bg_tropical', name: 'Tropikal Cennet', collection: 'nature', tier: 'Özel', priceGold: 100, img: 'assets/room_bgs/bg_tropical.jpg' },
  { id: 'bg_sakura', name: 'Sakura Bahçesi', collection: 'nature', tier: 'Premium', priceGold: 200, img: 'assets/room_bgs/bg_sakura.jpg' },
  { id: 'bg_waterfall', name: 'Şelale', collection: 'nature', tier: 'Özel', priceGold: 100, img: 'assets/room_bgs/bg_waterfall.jpg' },
  { id: 'bg_aurora', name: 'Kuzey Işıkları', collection: 'nature', tier: 'Premium', priceGold: 200, img: 'assets/room_bgs/bg_aurora.jpg' },
  { id: 'bg_seascape', name: 'Deniz Manzarası', collection: 'nature', tier: 'Standart', priceGold: 50, img: 'assets/room_bgs/bg_seascape.jpg' },
  { id: 'bg_autumn', name: 'Sonbahar', collection: 'nature', tier: 'Standart', priceGold: 50, img: 'assets/room_bgs/bg_autumn.jpg' },

  // B. Lüks ve modern (9-15)
  { id: 'bg_vip_gold', name: 'VIP Altın', collection: 'luxury', tier: 'VIP', priceGold: 350, img: 'assets/room_bgs/bg_vip_gold.jpg' },
  { id: 'bg_diamond', name: 'Elmas', collection: 'luxury', tier: 'Koleksiyon', priceGold: 500, img: 'assets/room_bgs/bg_diamond.jpg' },
  { id: 'bg_neon_city', name: 'Neon Şehir', collection: 'luxury', tier: 'Premium', priceGold: 200, img: 'assets/room_bgs/bg_neon_city.jpg' },
  { id: 'bg_luxury_hotel', name: 'Lüks Otel', collection: 'luxury', tier: 'VIP', priceGold: 350, img: 'assets/room_bgs/bg_luxury_hotel.jpg' },
  { id: 'bg_black_marble', name: 'Siyah Mermer', collection: 'luxury', tier: 'Premium', priceGold: 200, img: 'assets/room_bgs/bg_black_marble.jpg' },
  { id: 'bg_purple_galaxy', name: 'Mor Galaksi', collection: 'luxury', tier: 'VIP', priceGold: 350, img: 'assets/room_bgs/bg_purple_galaxy.jpg' },
  { id: 'bg_modern_lounge', name: 'Modern Lounge', collection: 'luxury', tier: 'Özel', priceGold: 100, img: 'assets/room_bgs/bg_modern_lounge.jpg' },

  // C. Fantastik ve oyun (16-23)
  { id: 'bg_dragon_kingdom', name: 'Ejderha Krallığı', collection: 'fantasy', tier: 'Koleksiyon', priceGold: 500, img: 'assets/room_bgs/bg_dragon_kingdom.jpg' },
  { id: 'bg_space_station', name: 'Uzay İstasyonu', collection: 'fantasy', tier: 'VIP', priceGold: 350, img: 'assets/room_bgs/bg_space_station.jpg' },
  { id: 'bg_cyberpunk', name: 'Siberpunk', collection: 'fantasy', tier: 'Premium', priceGold: 200, img: 'assets/room_bgs/bg_cyberpunk.jpg' },
  { id: 'bg_ice_kingdom', name: 'Buz Krallığı', collection: 'fantasy', tier: 'Premium', priceGold: 200, img: 'assets/room_bgs/bg_ice_kingdom.jpg' },
  { id: 'bg_fire_kingdom', name: 'Ateş Krallığı', collection: 'fantasy', tier: 'VIP', priceGold: 350, img: 'assets/room_bgs/bg_fire_kingdom.jpg' },
  { id: 'bg_magic_forest', name: 'Büyülü Orman', collection: 'fantasy', tier: 'Özel', priceGold: 100, img: 'assets/room_bgs/bg_magic_forest.jpg' },
  { id: 'bg_dark_castle', name: 'Karanlık Kale', collection: 'fantasy', tier: 'Premium', priceGold: 200, img: 'assets/room_bgs/bg_dark_castle.jpg' },
  { id: 'bg_cyber_arena', name: 'Cyber Arena', collection: 'fantasy', tier: 'Koleksiyon', priceGold: 500, img: 'assets/room_bgs/bg_cyber_arena.jpg' },

  // D. Romantik ve sosyal (24-30)
  { id: 'bg_romantic_evening', name: 'Romantik Akşam', collection: 'romantic', tier: 'Özel', priceGold: 100, img: 'assets/room_bgs/bg_romantic_evening.jpg' },
  { id: 'bg_heart_garden', name: 'Kalp Bahçesi', collection: 'romantic', tier: 'Premium', priceGold: 200, img: 'assets/room_bgs/bg_heart_garden.jpg' },
  { id: 'bg_paris_night', name: 'Paris Gecesi', collection: 'romantic', tier: 'VIP', priceGold: 350, img: 'assets/room_bgs/bg_paris_night.jpg' },
  { id: 'bg_moonlight', name: 'Ay Işığı', collection: 'romantic', tier: 'Standart', priceGold: 50, img: 'assets/room_bgs/bg_moonlight.jpg' },
  { id: 'bg_coffee_lounge', name: 'Kahve Salonu', collection: 'romantic', tier: 'Standart', priceGold: 50, img: 'assets/room_bgs/bg_coffee_lounge.jpg' },
  { id: 'bg_modern_party', name: 'Modern Parti', collection: 'romantic', tier: 'Özel', priceGold: 100, img: 'assets/room_bgs/bg_modern_party.jpg' },
  { id: 'bg_sunrise', name: 'Gün Doğumu', collection: 'romantic', tier: 'Standart', priceGold: 50, img: 'assets/room_bgs/bg_sunrise.jpg' },

  // E. Temalı Oda Koleksiyonu (31-36)
  { id: 'bg_sohbet_odasi', name: 'Sohbet Odası', collection: 'romantic', tier: 'Özel', priceGold: 100, img: 'assets/room_bgs/bg_sohbet_odasi.jpg' },
  { id: 'bg_eglence_odasi', name: 'Eğlence Odası', collection: 'luxury', tier: 'Premium', priceGold: 200, img: 'assets/room_bgs/bg_eglence_odasi.jpg' },
  { id: 'bg_dostluk_odasi', name: 'Dostluk Odası', collection: 'romantic', tier: 'Özel', priceGold: 100, img: 'assets/room_bgs/bg_dostluk_odasi.jpg' },
  { id: 'bg_ask_sevgi_odasi', name: 'Aşk & Sevgi Odası', collection: 'romantic', tier: 'Premium', priceGold: 200, img: 'assets/room_bgs/bg_ask_sevgi_odasi.jpg' },
  { id: 'bg_bilgi_odasi', name: 'Bilgi Odası', collection: 'nature', tier: 'Özel', priceGold: 100, img: 'assets/room_bgs/bg_bilgi_odasi.jpg' },
  { id: 'bg_oyun_odasi', name: 'Oyun Odası', collection: 'fantasy', tier: 'Premium', priceGold: 200, img: 'assets/room_bgs/bg_oyun_odasi.jpg' },

  // F. Özel Premium Koleksiyon (37-61)
  { id: 'bg_vip_gold_crown', name: 'Altın Taç Lounge', collection: 'luxury', tier: 'VIP', priceGold: 350, img: 'assets/room_bgs/bg_vip_gold_crown.jpg' },
  { id: 'bg_ice_castle_moon', name: 'Buz Şatosu & Dolunay', collection: 'fantasy', tier: 'VIP', priceGold: 350, img: 'assets/room_bgs/bg_ice_castle_moon.jpg' },
  { id: 'bg_purple_neon_tunnel', name: 'Mor Neon Tünel', collection: 'fantasy', tier: 'Premium', priceGold: 200, img: 'assets/room_bgs/bg_purple_neon_tunnel.jpg' },
  { id: 'bg_crystal_waterfall', name: 'Kristal Şelale', collection: 'nature', tier: 'Premium', priceGold: 200, img: 'assets/room_bgs/bg_crystal_waterfall.jpg' },
  { id: 'bg_rose_silk', name: 'Gül İpeği', collection: 'romantic', tier: 'Özel', priceGold: 100, img: 'assets/room_bgs/bg_rose_silk.jpg' },
  { id: 'bg_neon_skyline', name: 'Neon Gökdelenler', collection: 'luxury', tier: 'Premium', priceGold: 200, img: 'assets/room_bgs/bg_neon_skyline.jpg' },
  { id: 'bg_violet_nebula', name: 'Mor Nebula', collection: 'fantasy', tier: 'VIP', priceGold: 350, img: 'assets/room_bgs/bg_violet_nebula.jpg' },
  { id: 'bg_aurora_lake', name: 'Kuzey Işıkları Gölü', collection: 'nature', tier: 'Premium', priceGold: 200, img: 'assets/room_bgs/bg_aurora_lake.jpg' },
  { id: 'bg_deep_ocean', name: 'Derin Okyanus', collection: 'nature', tier: 'Özel', priceGold: 100, img: 'assets/room_bgs/bg_deep_ocean.jpg' },
  { id: 'bg_gold_obsidian', name: 'Siyah Mermer & Altın', collection: 'luxury', tier: 'VIP', priceGold: 350, img: 'assets/room_bgs/bg_gold_obsidian.jpg' },
  { id: 'bg_eternal_rings', name: 'Altın Alyanslar', collection: 'romantic', tier: 'VIP', priceGold: 350, img: 'assets/room_bgs/bg_eternal_rings.jpg' },
  { id: 'bg_amethyst_crystal', name: 'Ametist Kristalleri', collection: 'fantasy', tier: 'Premium', priceGold: 200, img: 'assets/room_bgs/bg_amethyst_crystal.jpg' },
  { id: 'bg_neon_orchid', name: 'Mor Orkide', collection: 'romantic', tier: 'Özel', priceGold: 100, img: 'assets/room_bgs/bg_neon_orchid.jpg' },
  { id: 'bg_gold_arches', name: 'Altın Kemerler', collection: 'luxury', tier: 'Koleksiyon', priceGold: 500, img: 'assets/room_bgs/bg_gold_arches.jpg' },
  { id: 'bg_aurora_silk', name: 'Neon İpek Dalga', collection: 'luxury', tier: 'Özel', priceGold: 100, img: 'assets/room_bgs/bg_aurora_silk.jpg' },
  { id: 'bg_cyber_cubes', name: 'Siber Küpler', collection: 'fantasy', tier: 'Özel', priceGold: 100, img: 'assets/room_bgs/bg_cyber_cubes.jpg' },
  { id: 'bg_royal_corridor', name: 'Kraliyet Sarayı', collection: 'luxury', tier: 'Koleksiyon', priceGold: 500, img: 'assets/room_bgs/bg_royal_corridor.jpg' },
  { id: 'bg_star_observatory', name: 'Gözlemevi & Yıldızlar', collection: 'nature', tier: 'VIP', priceGold: 350, img: 'assets/room_bgs/bg_star_observatory.jpg' },
  { id: 'bg_cyber_street', name: 'Neon Yağmur Sokağı', collection: 'fantasy', tier: 'Premium', priceGold: 200, img: 'assets/room_bgs/bg_cyber_street.jpg' },
  { id: 'bg_gold_dust_wave', name: 'Altın Tozu', collection: 'luxury', tier: 'Standart', priceGold: 50, img: 'assets/room_bgs/bg_gold_dust_wave.jpg' },
  { id: 'bg_sapphire_diamond', name: 'Safir Elmas', collection: 'luxury', tier: 'Koleksiyon', priceGold: 500, img: 'assets/room_bgs/bg_sapphire_diamond.jpg' },
  { id: 'bg_moonlit_waves', name: 'Ay Işığı Dalgaları', collection: 'nature', tier: 'Standart', priceGold: 50, img: 'assets/room_bgs/bg_moonlit_waves.jpg' },
  { id: 'bg_purple_smoke', name: 'Mor Duman', collection: 'fantasy', tier: 'Standart', priceGold: 50, img: 'assets/room_bgs/bg_purple_smoke.jpg' },
  { id: 'bg_velvet_roses', name: 'Kırmızı Kadife & Gül', collection: 'romantic', tier: 'Premium', priceGold: 200, img: 'assets/room_bgs/bg_velvet_roses.jpg' },
  { id: 'bg_cyan_wave', name: 'Turkuaz Enerji Dalgası', collection: 'nature', tier: 'Standart', priceGold: 50, img: 'assets/room_bgs/bg_cyan_wave.jpg' },

  // G. Özel Konsept Koleksiyon (62-66)
  { id: 'bg_penthouse_fireplace', name: 'Şömineli Penthouse', collection: 'luxury', tier: 'VIP', priceGold: 350, img: 'assets/room_bgs/bg_penthouse_fireplace.jpg' },
  { id: 'bg_istanbul_terrace', name: 'İstanbul Terası', collection: 'romantic', tier: 'VIP', priceGold: 350, img: 'assets/room_bgs/bg_istanbul_terrace.jpg' },
  { id: 'bg_romantic_candles', name: 'Kalpli Mum & Güller', collection: 'romantic', tier: 'Premium', priceGold: 200, img: 'assets/room_bgs/bg_romantic_candles.jpg' },
  { id: 'bg_cosmic_library', name: 'Kozmik Kütüphane', collection: 'fantasy', tier: 'VIP', priceGold: 350, img: 'assets/room_bgs/bg_cosmic_library.jpg' },
  { id: 'bg_neon_gaming_club', name: 'Neon Espor Odası', collection: 'fantasy', tier: 'Premium', priceGold: 200, img: 'assets/room_bgs/bg_neon_gaming_club.jpg' },
];

window.ensureGoldState = function() {
  if (!window.state) return;
  if (!Array.isArray(window.state.ownedRoomBgs)) window.state.ownedRoomBgs = [];
  if (!Array.isArray(window.state.goldLedger)) window.state.goldLedger = [];
  if (!Array.isArray(window.state.appliedGoldGrants)) window.state.appliedGoldGrants = [];
  const me = (typeof window.getMe === 'function') ? window.getMe() : null;
  if (!me) return;
  if (typeof me.orbs !== 'number') me.orbs = 0;

  // One-time idempotent 1:1 migration: legacy state.gold -> unified Loby Gold (me.orbs)
  if (!window.state.lobbyGoldUnified) {
    const legacyGold = (typeof window.state.gold === 'number' && window.state.gold > 0) ? window.state.gold : 0;
    if (legacyGold > 0) {
      const prev = me.orbs;
      me.orbs = prev + legacyGold;
      window.state.goldLedger.unshift({
        id: 'gtx_mig_' + Date.now(),
        userId: me.id,
        type: 'currency_migration_lobby_gold',
        amount: legacyGold,
        prevBalance: prev,
        newBalance: me.orbs,
        refId: '1:1_legacy_gold_to_lobby_gold',
        createdAt: new Date().toISOString(),
      });
    }
    window.state.gold = 0;
    window.state.lobbyGoldUnified = true;
  }

  // Ensure VX-100101's one-time +100,000 Loby Gold grant is preserved once
  const grantId = 'grant_vx100101_100k_gold_v1';
  if (me.profileId === 'VX-100101' && !window.state.appliedGoldGrants.includes(grantId)) {
    const prev = me.orbs;
    me.orbs = prev + 100000;
    window.state.appliedGoldGrants.push(grantId);
    window.state.goldLedger.unshift({
      id: 'gtx_' + Date.now(),
      userId: me.id,
      type: 'admin_grant',
      amount: 100000,
      prevBalance: prev,
      newBalance: me.orbs,
      refId: 'VX-100101:' + grantId,
      createdAt: new Date().toISOString(),
    });
  }
};

window.getGoldBalance = function() {
  window.ensureGoldState();
  const me = (typeof window.getMe === 'function') ? window.getMe() : null;
  return me ? (me.orbs || 0) : 0;
};

window.getLobbyGoldBalance = window.getGoldBalance;

window.recordGoldTx = function(type, amount, refId) {
  window.ensureGoldState();
  const me = (typeof window.getMe === 'function') ? window.getMe() : null;
  if (!me) return false;
  const prev = me.orbs || 0;
  const next = prev + amount;
  if (next < 0) return false;
  me.orbs = next;
  window.state.goldLedger.unshift({
    id: 'gtx_' + Date.now(),
    userId: me.id || '',
    type,
    amount,
    prevBalance: prev,
    newBalance: next,
    refId: String(refId || ''),
    createdAt: new Date().toISOString(),
  });
  if (window.state.goldLedger.length > 100) window.state.goldLedger.pop();
  return true;
};

window.syncLiveRoomBgElement = function(room) {
  const bgEl = document.querySelector('.voice-room-overlay .voice-room-bg');
  if (!bgEl || !room) return;
  if (room.customBg && room.cover) {
    bgEl.classList.add('has-custom-bg');
    let img = bgEl.querySelector('img');
    if (!img) {
      img = document.createElement('img');
      img.alt = '';
      bgEl.appendChild(img);
    }
    if (img.getAttribute('src') !== room.cover) {
      img.setAttribute('src', room.cover);
    }
  } else {
    bgEl.classList.remove('has-custom-bg');
    bgEl.innerHTML = '';
  }
};

window.buyRoomBackground = function(bgId, roomId = '') {
  window.ensureGoldState();
  const bg = window.ROOM_BACKGROUNDS.find(b => b.id === bgId);
  if (!bg) return;
  if (window.state.ownedRoomBgs.includes(bg.id)) {
    window.showToast('Bu arka plana zaten sahipsin.');
    return;
  }
  const bal = window.getGoldBalance();
  if (bal < bg.priceGold) {
    window.showToast(`⚠️ Yeterli Loby Gold yok! Gerekli: ${bg.priceGold} Loby Gold (Mevcut: ${bal})`);
    return;
  }
  if (!window.recordGoldTx('background_purchase', -bg.priceGold, bg.id)) return;
  window.state.ownedRoomBgs.push(bg.id);
  window.addLog(`Arka plan satın alındı: ${bg.name} (-${bg.priceGold} Loby Gold)`);
  window.saveVexonaState();
  if (document.getElementById('room-bg-store-fs') && typeof window.syncRoomBgStoreUI === 'function') {
    window.syncRoomBgStoreUI(roomId, bg.id);
    if (typeof window.renderTopbar === 'function') window.renderTopbar();
  } else {
    window.renderApp();
  }
  window.showToast(`✅ ${bg.name} envanterine eklendi! (-${bg.priceGold} Loby Gold)`);
};

window.resetRoomBackground = function(roomId) {
  const room = (window.state.rooms || []).find(r => r.id === roomId);
  const me = window.getMe();
  if (!room || room.ownerId !== me.id) {
    window.showToast('⛔ Bu işlem için oda sahibi yetkisi gerekiyor.');
    return;
  }
  room.backgroundId = '';
  room.customBg = false;
  window.addLog(`${room.name}: arka plan varsayılana döndürüldü`);
  window.saveVexonaState();
  if (document.getElementById('room-bg-store-fs') && typeof window.syncRoomBgStoreUI === 'function') {
    window.syncLiveRoomBgElement(room);
    window.syncRoomBgStoreUI(roomId, '');
  } else {
    window.renderOverlays();
  }
  window.showToast('🎨 Oda arka planı varsayılan uygulama rengine döndürüldü.');
};

window.applyRoomBackground = function(roomId, bgId) {
  window.ensureGoldState();
  const room = (window.state.rooms || []).find(r => r.id === roomId);
  const me = window.getMe();
  if (!room || room.ownerId !== me.id) {
    window.showToast('⛔ Bu işlem için oda sahibi yetkisi gerekiyor.');
    return;
  }
  const bg = window.ROOM_BACKGROUNDS.find(b => b.id === bgId);
  if (!bg) return;
  if (!window.state.ownedRoomBgs.includes(bg.id)) {
    window.showToast('⚠️ Önce bu arka planı satın almalısın.');
    return;
  }
  room.backgroundId = bg.id;
  room.cover = bg.img;
  room.customBg = true;
  window.addLog(`${room.name}: arka plan "${bg.name}" olarak değiştirildi`);
  window.saveVexonaState();
  if (document.getElementById('room-bg-store-fs') && typeof window.syncRoomBgStoreUI === 'function') {
    window.syncLiveRoomBgElement(room);
    window.syncRoomBgStoreUI(roomId, bg.id);
  } else {
    window.renderOverlays();
  }
  window.showToast(`🎨 Arka plan uygulandı: ${bg.name}`);
};

window.ownerModAction = function(roomId, targetUserId, action) {
  const room = (window.state.rooms || []).find(r => r.id === roomId);
  const me = window.getMe();
  if (!room || room.ownerId !== me.id) {
    window.showToast('⛔ Bu işlem için oda sahibi yetkisi gerekiyor.');
    return;
  }
  const u = window.getUser(targetUserId);
  room.textMutedUsers = Array.isArray(room.textMutedUsers) ? room.textMutedUsers : [];
  room.miniChatBlockedUsers = Array.isArray(room.miniChatBlockedUsers) ? room.miniChatBlockedUsers : [];
  const seatIdx = (room.seats || []).findIndex(s => s && s.userId === targetUserId);

  if (action === 'kick') {
    if (targetUserId === me.id) {
      window.showToast('⚠️ Oda sahibi kendi hesabını odadan çıkaramaz.');
      return;
    }
    if (seatIdx >= 0) room.seats[seatIdx] = null;
    room.audienceIds = (room.audienceIds || []).filter(uid => uid !== targetUserId);
    room.messages.push({ id: 'k_' + Date.now(), type: 'system', text: `${u.name} oda sahibi tarafından odadan çıkarıldı.` });
    window.showToast(`🚪 ${u.name} odadan çıkarıldı.`);
  } else if (action === 'voice_toggle') {
    if (seatIdx >= 0 && room.seats[seatIdx]) {
      room.seats[seatIdx].muted = !room.seats[seatIdx].muted;
      room.seats[seatIdx].speaking = false;
      window.showToast(room.seats[seatIdx].muted ? `🔇 ${u.name} sesli susturuldu.` : `🎤 ${u.name} sesi açıldı.`);
    }
  } else if (action === 'text_toggle') {
    const i = room.textMutedUsers.indexOf(targetUserId);
    if (i >= 0) {
      room.textMutedUsers.splice(i, 1);
      window.showToast(`💬 ${u.name} yazılı sohbeti açıldı.`);
    } else {
      room.textMutedUsers.push(targetUserId);
      window.showToast(`🔇 ${u.name} yazılı olarak susturuldu.`);
    }
  } else if (action === 'mini_chat_toggle') {
    const i = room.miniChatBlockedUsers.indexOf(targetUserId);
    if (i >= 0) {
      room.miniChatBlockedUsers.splice(i, 1);
      window.showToast(`✅ ${u.name} mini chat engeli kaldırıldı.`);
    } else {
      room.miniChatBlockedUsers.push(targetUserId);
      window.showToast(`🚫 ${u.name} mini chat mesajları engellendi.`);
    }
  }

  window.addLog(`Oda sahibi (${room.name}): ${action} → ${u.name}`);
  window.saveVexonaState();
  window.renderOverlays();
};

window.resizeRoomSeats = function(roomId, newCount) {
  const room = (window.state.rooms || []).find(r => r.id === roomId);
  const me = window.getMe();
  if (!room || room.ownerId !== me.id) {
    window.showToast('⛔ Bu işlem için oda sahibi yetkisi gerekiyor.');
    return;
  }
  const target = parseInt(newCount, 10);
  if (!Number.isInteger(target) || target < 2 || target > 12) return;
  const occupiedSeats = (room.seats || []).filter(Boolean);
  if (target < occupiedSeats.length) {
    window.showToast(`⚠️ Dolu koltuk sayısı (${occupiedSeats.length}) hedef sayıdan (${target}) fazla. Önce oyuncular ayrılmalı.`);
    return;
  }
  // Preserve every occupied seat without kicking anyone
  const nextSeats = (room.seats || []).slice(0, target);
  for (let i = target; i < (room.seats || []).length; i++) {
    if (room.seats[i]) {
      const emptyIdx = nextSeats.findIndex(s => !s);
      if (emptyIdx >= 0) nextSeats[emptyIdx] = room.seats[i];
    }
  }
  while (nextSeats.length < target) nextSeats.push(null);
  room.seats = nextSeats;
  room.maxUsers = target;
  room.lockedSeats = (room.lockedSeats || []).filter(idx => idx >= 0 && idx < target);
  window.addLog(`${room.name}: koltuk sayısı ${target} olarak güncellendi`);
  window.saveVexonaState();
  window.renderOverlays();
  window.showToast(`💺 Koltuk sayısı ${target} olarak güncellendi.`);
};

window.getFilteredRoomBgs = function(filter) {
  const owned = window.state.ownedRoomBgs || [];
  return window.ROOM_BACKGROUNDS.filter(bg => {
    if (filter === 'all') return true;
    if (filter === 'owned') return owned.includes(bg.id);
    return bg.collection === filter;
  }).sort((a, b) => (Number(a.priceGold) || 0) - (Number(b.priceGold) || 0));
};

window.buildRoomBgCardsHtml = function(roomId, room, filter) {
  const owned = window.state.ownedRoomBgs || [];
  const items = window.getFilteredRoomBgs(filter);
  if (!items.length) {
    return `<div style="grid-column:1/-1;text-align:center;color:var(--text-secondary);font-size:12px;padding:18px 0;">Henüz satın aldığın bir arka plan yok.</div>`;
  }
  return items.map(bg => {
    const isOwned = owned.includes(bg.id);
    const isActive = room && room.customBg && room.backgroundId === bg.id;
    return `
    <div class="room-bg-card${isActive ? ' is-active' : ''}" data-bg-id="${bg.id}">
      <div style="height:112px;position:relative;overflow:hidden;background:rgba(30,41,59,0.75);flex-shrink:0;">
        <img src="${bg.img}" alt="${window.esc(bg.name)}" loading="eager" style="width:100%;height:100%;object-fit:cover;display:block;" />
        <span style="position:absolute;top:6px;left:6px;background:rgba(6,10,24,0.78);color:#fde68a;font-size:9.5px;font-weight:800;padding:2px 6px;border-radius:99px;">${bg.tier}</span>
      </div>
      <div style="padding:8px;display:flex;flex-direction:column;gap:5px;">
        <div style="font-size:12px;font-weight:700;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${window.esc(bg.name)}</div>
        <div class="room-bg-status" style="font-size:11px;color:#fbbf24;font-weight:700;">${isOwned ? '✅ Envanterinde' : `${window.VEXONA_ICONS.orb(13)} ${bg.priceGold} Loby Gold`}</div>
        ${isOwned
          ? `<button type="button" class="room-bg-action-btn ${isActive ? 'btn-secondary' : 'btn-primary'}" style="padding:7px;font-size:11px;" onclick="window.applyRoomBackground('${roomId}','${bg.id}')">${isActive ? 'Kullanılıyor' : 'Kullan'}</button>`
          : `<button type="button" class="room-bg-action-btn btn-gold" style="padding:7px;font-size:11px;" onclick="window.buyRoomBackground('${bg.id}','${roomId}')">Satın Al</button>`
        }
      </div>
    </div>`;
  }).join('');
};

window.syncRoomBgStoreUI = function(roomId) {
  const room = (window.state.rooms || []).find(r => r.id === roomId);
  const owned = window.state.ownedRoomBgs || [];
  const balEl = document.getElementById('room-bg-store-balance');
  if (balEl) {
    balEl.innerHTML = `${window.VEXONA_ICONS.orb(13)} ${window.getGoldBalance().toLocaleString('tr-TR')} Loby Gold`;
  }
  const tabsEl = document.getElementById('room-bg-tabs');
  if (tabsEl) {
    tabsEl.querySelectorAll('button[data-col]').forEach(btn => {
      const col = btn.getAttribute('data-col');
      const isAct = col === (window.ui.roomBgFilter || 'all');
      btn.classList.toggle('active', isAct);
      if (col === 'owned') {
        const meta = (window.ROOM_BG_COLLECTIONS || []).find(c => c.id === 'owned');
        btn.textContent = `${meta ? meta.label : 'Envanterim'} (${owned.length})`;
      }
    });
  }
  const grid = document.getElementById('room-bg-grid');
  if (!grid) return;
  grid.querySelectorAll('.room-bg-card[data-bg-id]').forEach(card => {
    const bgId = card.getAttribute('data-bg-id');
    const bg = (window.ROOM_BACKGROUNDS || []).find(b => b.id === bgId);
    if (!bg) return;
    const isOwned = owned.includes(bgId);
    const isActive = Boolean(room && room.customBg && room.backgroundId === bgId);
    card.classList.toggle('is-active', isActive);
    const statusEl = card.querySelector('.room-bg-status');
    if (statusEl) {
      statusEl.innerHTML = isOwned ? '✅ Envanterinde' : `${window.VEXONA_ICONS.orb(13)} ${bg.priceGold} Loby Gold`;
    }
    const actionBtn = card.querySelector('.room-bg-action-btn');
    if (actionBtn) {
      if (isOwned) {
        actionBtn.className = `room-bg-action-btn ${isActive ? 'btn-secondary' : 'btn-primary'}`;
        actionBtn.textContent = isActive ? 'Kullanılıyor' : 'Kullan';
        actionBtn.setAttribute('onclick', `window.applyRoomBackground('${roomId}','${bgId}')`);
      } else {
        actionBtn.className = 'room-bg-action-btn btn-gold';
        actionBtn.textContent = 'Satın Al';
        actionBtn.setAttribute('onclick', `window.buyRoomBackground('${bgId}','${roomId}')`);
      }
    }
  });
};

window.setRoomBgFilter = function(col) {
  window.ui.roomBgFilter = col;
  const fsEl = document.getElementById('room-bg-store-fs');
  const grid = document.getElementById('room-bg-grid');
  if (fsEl && grid && window.ui.modal && window.ui.modal.type === 'room_bg_store') {
    const roomId = window.ui.modal.payload;
    const room = (window.state.rooms || []).find(r => r.id === roomId);
    const tabsEl = document.getElementById('room-bg-tabs');
    if (tabsEl) {
      tabsEl.querySelectorAll('button[data-col]').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-col') === col);
      });
    }
    grid.innerHTML = window.buildRoomBgCardsHtml(roomId, room, col);
    grid.scrollTop = 0;
    return;
  }
  window.renderOverlays();
};

window.renderRoomBgStoreBody = function(roomId) {
  window.ensureGoldState();
  const room = (window.state.rooms || []).find(r => r.id === roomId);
  const filter = window.ui.roomBgFilter || 'all';
  const owned = window.state.ownedRoomBgs || [];
  const closeFn = (typeof window.returnToRoomAdmin === 'function' && room)
    ? `window.returnToRoomAdmin('${roomId}')`
    : 'window.closeModal()';
  return `
    <div class="sheet-header" style="flex-shrink:0;">
      <div class="sheet-title">🎨 Oda Tasarım Mağazası</div>
      <div style="display:flex;align-items:center;gap:6px;">
        <span id="room-bg-store-balance" class="badge-pill amber">${window.VEXONA_ICONS.orb(13)} ${window.getGoldBalance().toLocaleString('tr-TR')} Loby Gold</span>
        <button type="button" class="icon-btn" aria-label="Kapat" onclick="${closeFn}">${window.VEXONA_ICONS.close}</button>
      </div>
    </div>
    <div id="room-bg-tabs" style="display:flex;gap:6px;overflow-x:auto;padding-bottom:4px;scrollbar-width:none;">
      ${window.ROOM_BG_COLLECTIONS.map(c => `<button type="button" data-col="${c.id}" class="pill-tab ${filter === c.id ? 'active' : ''}" style="white-space:nowrap;" onclick="window.setRoomBgFilter('${c.id}')">${c.label}${c.id === 'owned' ? ` (${owned.length})` : ''}</button>`).join('')}
    </div>
    <div id="room-bg-grid" style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px;padding-right:2px;align-content:start;">
      ${window.buildRoomBgCardsHtml(roomId, room, filter)}
    </div>
  `;
};
