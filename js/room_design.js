/* LOBIYOGO — Professional Oda Tasarım Mağazası
 * Features:
 * - Sections: Arka Planlar, Koltuklar, Mini Chat, Efektler, Tasarımlarım
 * - Horizontal scrollable categories: Tümü, Romantik, Lüks, Fantastik, Neon, Doğa, Galaksi, Modern, Eğlence, VIP Özel
 * - Fixed-dimension 2-column card grid with pagination / infinite scroll (12 items/page)
 * - 30 legacy low-quality backgrounds archived (removed from store, preserved for existing owners/rooms)
 * - Detail sheet, Free Demo Room Preview, EVET/HAYIR confirmation modal, double-spend lock
 * - 3-Tier VIP enforcement: Bronze cannot buy VIP Özel; Gold & Royal can
 * - Persistent per-room background, seat theme, mini-chat theme & visual effect
 */

window.ROOM_CREATION_FEE_GOLD = 10;
window.ROOM_SEAT_OPTIONS = [4, 6, 8, 10, 12];

window.ROOM_DESIGN_SECTIONS = [
  { id: 'backgrounds', label: 'Arka Planlar', icon: '🖼️' },
  { id: 'seats', label: 'Koltuklar', icon: '💺' },
  { id: 'minichat', label: 'Mini Chat', icon: '💬' },
  { id: 'mine', label: 'Tasarımlarım', icon: '🎒' },
];

window.ROOM_BG_COLLECTIONS = [
  { id: 'all', label: 'Tümü' },
  { id: 'romantic', label: 'Romantik' },
  { id: 'luxury', label: 'Lüks' },
  { id: 'fantasy', label: 'Fantastik' },
  { id: 'neon', label: 'Neon' },
  { id: 'nature', label: 'Doğa' },
  { id: 'galaxy', label: 'Galaksi' },
  { id: 'modern', label: 'Modern' },
  { id: 'fun', label: 'Eğlence' },
  { id: 'vip', label: 'VIP Özel' },
];

/* ── Active Store Catalog (36 Approved High-Quality Backgrounds) ──────────── */
window.ROOM_BACKGROUNDS = [
  // Temalı Oda Koleksiyonu (6)
  { id: 'bg_sohbet_odasi', name: 'Sohbet Odası', collection: 'modern', categoryLabel: 'Modern', tier: 'Özel', priceGold: 100, vipRequired: false, img: 'assets/room_bgs/bg_sohbet_odasi.jpg' },
  { id: 'bg_eglence_odasi', name: 'Eğlence Odası', collection: 'fun', categoryLabel: 'Eğlence', tier: 'Premium', priceGold: 200, vipRequired: false, img: 'assets/room_bgs/bg_eglence_odasi.jpg' },
  { id: 'bg_dostluk_odasi', name: 'Dostluk Odası', collection: 'romantic', categoryLabel: 'Romantik', tier: 'Özel', priceGold: 100, vipRequired: false, img: 'assets/room_bgs/bg_dostluk_odasi.jpg' },
  { id: 'bg_ask_sevgi_odasi', name: 'Aşk & Sevgi Odası', collection: 'romantic', categoryLabel: 'Romantik', tier: 'Premium', priceGold: 200, vipRequired: false, img: 'assets/room_bgs/bg_ask_sevgi_odasi.jpg' },
  { id: 'bg_bilgi_odasi', name: 'Bilgi Odası', collection: 'modern', categoryLabel: 'Modern', tier: 'Özel', priceGold: 100, vipRequired: false, img: 'assets/room_bgs/bg_bilgi_odasi.jpg' },
  { id: 'bg_oyun_odasi', name: 'Oyun Odası', collection: 'fun', categoryLabel: 'Eğlence', tier: 'Premium', priceGold: 200, vipRequired: false, img: 'assets/room_bgs/bg_oyun_odasi.jpg' },

  // Özel Premium Koleksiyon (25)
  { id: 'bg_gold_dust_wave', name: 'Altın Tozu', collection: 'luxury', categoryLabel: 'Lüks', tier: 'Standart', priceGold: 50, vipRequired: false, img: 'assets/room_bgs/bg_gold_dust_wave.jpg' },
  { id: 'bg_moonlit_waves', name: 'Ay Işığı Dalgaları', collection: 'nature', categoryLabel: 'Doğa', tier: 'Standart', priceGold: 50, vipRequired: false, img: 'assets/room_bgs/bg_moonlit_waves.jpg' },
  { id: 'bg_purple_smoke', name: 'Mor Duman', collection: 'fantasy', categoryLabel: 'Fantastik', tier: 'Standart', priceGold: 50, vipRequired: false, img: 'assets/room_bgs/bg_purple_smoke.jpg' },
  { id: 'bg_cyan_wave', name: 'Turkuaz Dalga', collection: 'nature', categoryLabel: 'Doğa', tier: 'Standart', priceGold: 50, vipRequired: false, img: 'assets/room_bgs/bg_cyan_wave.jpg' },

  { id: 'bg_rose_silk', name: 'Pembe İpek', collection: 'romantic', categoryLabel: 'Romantik', tier: 'Özel', priceGold: 100, vipRequired: false, img: 'assets/room_bgs/bg_rose_silk.jpg' },
  { id: 'bg_neon_orchid', name: 'Mor Orkide', collection: 'romantic', categoryLabel: 'Romantik', tier: 'Özel', priceGold: 100, vipRequired: false, img: 'assets/room_bgs/bg_neon_orchid.jpg' },
  { id: 'bg_deep_ocean', name: 'Okyanus', collection: 'nature', categoryLabel: 'Doğa', tier: 'Özel', priceGold: 100, vipRequired: false, img: 'assets/room_bgs/bg_deep_ocean.jpg' },
  { id: 'bg_aurora_silk', name: 'Neon İpek Dalga', collection: 'neon', categoryLabel: 'Neon', tier: 'Özel', priceGold: 100, vipRequired: false, img: 'assets/room_bgs/bg_aurora_silk.jpg' },
  { id: 'bg_cyber_cubes', name: 'Siber Küpler', collection: 'neon', categoryLabel: 'Neon', tier: 'Özel', priceGold: 100, vipRequired: false, img: 'assets/room_bgs/bg_cyber_cubes.jpg' },

  { id: 'bg_purple_neon_tunnel', name: 'Mor Portal', collection: 'neon', categoryLabel: 'Neon', tier: 'Premium', priceGold: 200, vipRequired: false, img: 'assets/room_bgs/bg_purple_neon_tunnel.jpg' },
  { id: 'bg_crystal_waterfall', name: 'Zümrüt Şelale', collection: 'nature', categoryLabel: 'Doğa', tier: 'Premium', priceGold: 200, vipRequired: false, img: 'assets/room_bgs/bg_crystal_waterfall.jpg' },
  { id: 'bg_neon_skyline', name: 'Neon Şehir', collection: 'neon', categoryLabel: 'Neon', tier: 'Premium', priceGold: 200, vipRequired: false, img: 'assets/room_bgs/bg_neon_skyline.jpg' },
  { id: 'bg_aurora_lake', name: 'Kuzey Işıkları', collection: 'nature', categoryLabel: 'Doğa', tier: 'Premium', priceGold: 200, vipRequired: false, img: 'assets/room_bgs/bg_aurora_lake.jpg' },
  { id: 'bg_amethyst_crystal', name: 'Ametist Kristal', collection: 'fantasy', categoryLabel: 'Fantastik', tier: 'Premium', priceGold: 200, vipRequired: false, img: 'assets/room_bgs/bg_amethyst_crystal.jpg' },
  { id: 'bg_cyber_street', name: 'Neon Yağmur Sokağı', collection: 'neon', categoryLabel: 'Neon', tier: 'Premium', priceGold: 200, vipRequired: false, img: 'assets/room_bgs/bg_cyber_street.jpg' },
  { id: 'bg_velvet_roses', name: 'Gül Bahçesi', collection: 'romantic', categoryLabel: 'Romantik', tier: 'Premium', priceGold: 200, vipRequired: false, img: 'assets/room_bgs/bg_velvet_roses.jpg' },

  { id: 'bg_violet_nebula', name: 'Galaksi', collection: 'galaxy', categoryLabel: 'Galaksi', tier: 'Özel', priceGold: 300, vipRequired: false, img: 'assets/room_bgs/bg_violet_nebula.jpg' },
  { id: 'bg_star_observatory', name: 'Yıldız Gözlemevi', collection: 'galaxy', categoryLabel: 'Galaksi', tier: 'Özel', priceGold: 300, vipRequired: false, img: 'assets/room_bgs/bg_star_observatory.jpg' },
  { id: 'bg_ice_castle_moon', name: 'Kristal Şato', collection: 'fantasy', categoryLabel: 'Fantastik', tier: 'VIP Özel', priceGold: 300, vipRequired: true, img: 'assets/room_bgs/bg_ice_castle_moon.jpg' },
  { id: 'bg_gold_obsidian', name: 'Siyah Altın', collection: 'luxury', categoryLabel: 'Lüks', tier: 'VIP Özel', priceGold: 300, vipRequired: true, img: 'assets/room_bgs/bg_gold_obsidian.jpg' },
  { id: 'bg_eternal_rings', name: 'Altın Alyanslar', collection: 'romantic', categoryLabel: 'Romantik', tier: 'VIP Özel', priceGold: 300, vipRequired: true, img: 'assets/room_bgs/bg_eternal_rings.jpg' },
  { id: 'bg_vip_gold_crown', name: 'Altın Taç Lounge', collection: 'luxury', categoryLabel: 'Lüks', tier: 'VIP Özel', priceGold: 300, vipRequired: true, img: 'assets/room_bgs/bg_vip_gold_crown.jpg' },

  { id: 'bg_gold_arches', name: 'Altın Kemerler', collection: 'luxury', categoryLabel: 'Lüks', tier: 'VIP Özel', priceGold: 500, vipRequired: true, img: 'assets/room_bgs/bg_gold_arches.jpg' },
  { id: 'bg_royal_corridor', name: 'Altın Saray', collection: 'luxury', categoryLabel: 'Lüks', tier: 'VIP Özel', priceGold: 500, vipRequired: true, img: 'assets/room_bgs/bg_royal_corridor.jpg' },
  { id: 'bg_sapphire_diamond', name: 'Safir Elmas', collection: 'luxury', categoryLabel: 'Lüks', tier: 'VIP Özel', priceGold: 500, vipRequired: true, img: 'assets/room_bgs/bg_sapphire_diamond.jpg' },

  // Özel Konsept Koleksiyon (5)
  { id: 'bg_romantic_candles', name: 'Kalpli Mum & Güller', collection: 'romantic', categoryLabel: 'Romantik', tier: 'Premium', priceGold: 200, vipRequired: false, img: 'assets/room_bgs/bg_romantic_candles.jpg' },
  { id: 'bg_neon_gaming_club', name: 'Neon Espor Odası', collection: 'fun', categoryLabel: 'Eğlence', tier: 'Premium', priceGold: 200, vipRequired: false, img: 'assets/room_bgs/bg_neon_gaming_club.jpg' },
  { id: 'bg_penthouse_fireplace', name: 'Şömineli Penthouse', collection: 'modern', categoryLabel: 'Modern', tier: 'VIP Özel', priceGold: 300, vipRequired: true, img: 'assets/room_bgs/bg_penthouse_fireplace.jpg' },
  { id: 'bg_istanbul_terrace', name: 'İstanbul Terası', collection: 'romantic', categoryLabel: 'Romantik', tier: 'VIP Özel', priceGold: 300, vipRequired: true, img: 'assets/room_bgs/bg_istanbul_terrace.jpg' },
  { id: 'bg_cosmic_library', name: 'Kozmik Kütüphane', collection: 'galaxy', categoryLabel: 'Galaksi', tier: 'VIP Özel', priceGold: 500, vipRequired: true, img: 'assets/room_bgs/bg_cosmic_library.jpg' },

  // Romantik & Aşk Koleksiyonu (30)
  { id: 'bg_altin_kalpler', name: 'Altın Kalpler', collection: 'romantic', categoryLabel: 'Romantik', tier: 'VIP Özel', priceGold: 300, vipRequired: true, img: 'assets/room_bgs/bg_altin_kalpler.jpg' },
  { id: 'bg_pembe_ay_isigi', name: 'Pembe Ay Işığı', collection: 'romantic', categoryLabel: 'Romantik', tier: 'VIP Özel', priceGold: 300, vipRequired: true, img: 'assets/room_bgs/bg_pembe_ay_isigi.jpg' },
  { id: 'bg_kalp_agaci', name: 'Kalp Ağacı', collection: 'romantic', categoryLabel: 'Romantik', tier: 'Premium', priceGold: 200, vipRequired: false, img: 'assets/room_bgs/bg_kalp_agaci.jpg' },
  { id: 'bg_cam_fanus_gul', name: 'Cam Fanus Gül', collection: 'romantic', categoryLabel: 'Romantik', tier: 'VIP Özel', priceGold: 500, vipRequired: true, img: 'assets/room_bgs/bg_cam_fanus_gul.jpg' },
  { id: 'bg_fenerli_sahil', name: 'Fenerli Sahil', collection: 'romantic', categoryLabel: 'Romantik', tier: 'Premium', priceGold: 200, vipRequired: false, img: 'assets/room_bgs/bg_fenerli_sahil.jpg' },
  { id: 'bg_gul_ve_mum', name: 'Gül & Mum', collection: 'romantic', categoryLabel: 'Romantik', tier: 'Özel', priceGold: 100, vipRequired: false, img: 'assets/room_bgs/bg_gul_ve_mum.jpg' },
  { id: 'bg_neon_kalp_denizi', name: 'Neon Kalp Denizi', collection: 'neon', categoryLabel: 'Neon', tier: 'Premium', priceGold: 200, vipRequired: false, img: 'assets/room_bgs/bg_neon_kalp_denizi.jpg' },
  { id: 'bg_isikli_bahce', name: 'Işıklı Bahçe', collection: 'romantic', categoryLabel: 'Romantik', tier: 'Özel', priceGold: 100, vipRequired: false, img: 'assets/room_bgs/bg_isikli_bahce.jpg' },
  { id: 'bg_sahilde_ask', name: 'Sahilde Aşk', collection: 'romantic', categoryLabel: 'Romantik', tier: 'Özel', priceGold: 100, vipRequired: false, img: 'assets/room_bgs/bg_sahilde_ask.jpg' },
  { id: 'bg_kirmizi_balonlar', name: 'Kırmızı Balonlar', collection: 'romantic', categoryLabel: 'Romantik', tier: 'Standart', priceGold: 50, vipRequired: false, img: 'assets/room_bgs/bg_kirmizi_balonlar.jpg' },
  { id: 'bg_kristal_kalpler', name: 'Kristal Kalpler', collection: 'romantic', categoryLabel: 'Romantik', tier: 'Premium', priceGold: 200, vipRequired: false, img: 'assets/room_bgs/bg_kristal_kalpler.jpg' },
  { id: 'bg_gun_batimi_iskelesi', name: 'Gün Batımı İskelesi', collection: 'romantic', categoryLabel: 'Romantik', tier: 'Premium', priceGold: 200, vipRequired: false, img: 'assets/room_bgs/bg_gun_batimi_iskelesi.jpg' },
  { id: 'bg_gul_buketi', name: 'Gül Buketi', collection: 'romantic', categoryLabel: 'Romantik', tier: 'Özel', priceGold: 100, vipRequired: false, img: 'assets/room_bgs/bg_gul_buketi.jpg' },
  { id: 'bg_ay_isiginda_iki_kisi', name: 'Ay Işığında İki Kişi', collection: 'romantic', categoryLabel: 'Romantik', tier: 'VIP Özel', priceGold: 300, vipRequired: true, img: 'assets/room_bgs/bg_ay_isiginda_iki_kisi.jpg' },
  { id: 'bg_mor_kelebekler', name: 'Mor Kelebekler', collection: 'fantasy', categoryLabel: 'Fantastik', tier: 'Özel', priceGold: 100, vipRequired: false, img: 'assets/room_bgs/bg_mor_kelebekler.jpg' },
  { id: 'bg_neon_ask_tuneli', name: 'Neon Aşk Tüneli', collection: 'neon', categoryLabel: 'Neon', tier: 'VIP Özel', priceGold: 300, vipRequired: true, img: 'assets/room_bgs/bg_neon_ask_tuneli.jpg' },
  { id: 'bg_romantik_ayicik', name: 'Romantik Ayıcık', collection: 'romantic', categoryLabel: 'Romantik', tier: 'Standart', priceGold: 50, vipRequired: false, img: 'assets/room_bgs/bg_romantik_ayicik.jpg' },
  { id: 'bg_kalpli_kavanoz', name: 'Kalpli Kavanoz', collection: 'romantic', categoryLabel: 'Romantik', tier: 'Özel', priceGold: 100, vipRequired: false, img: 'assets/room_bgs/bg_kalpli_kavanoz.jpg' },
  { id: 'bg_gul_kalbi', name: 'Gül Kalbi', collection: 'romantic', categoryLabel: 'Romantik', tier: 'Premium', priceGold: 200, vipRequired: false, img: 'assets/room_bgs/bg_gul_kalbi.jpg' },
  { id: 'bg_romantik_aksam_yemegi', name: 'Romantik Akşam Yemeği', collection: 'romantic', categoryLabel: 'Romantik', tier: 'VIP Özel', priceGold: 300, vipRequired: true, img: 'assets/room_bgs/bg_romantik_aksam_yemegi.jpg' },
  { id: 'bg_pembe_isik_dalgalari', name: 'Pembe Işık Dalgaları', collection: 'romantic', categoryLabel: 'Romantik', tier: 'Özel', priceGold: 100, vipRequired: false, img: 'assets/room_bgs/bg_pembe_isik_dalgalari.jpg' },
  { id: 'bg_masal_satosu', name: 'Masal Şatosu', collection: 'fantasy', categoryLabel: 'Fantastik', tier: 'VIP Özel', priceGold: 500, vipRequired: true, img: 'assets/room_bgs/bg_masal_satosu.jpg' },
  { id: 'bg_sonsuz_guller', name: 'Sonsuz Güller', collection: 'romantic', categoryLabel: 'Romantik', tier: 'Özel', priceGold: 100, vipRequired: false, img: 'assets/room_bgs/bg_sonsuz_guller.jpg' },
  { id: 'bg_parlayan_kalp', name: 'Parlayan Kalp', collection: 'neon', categoryLabel: 'Neon', tier: 'Premium', priceGold: 200, vipRequired: false, img: 'assets/room_bgs/bg_parlayan_kalp.jpg' },
  { id: 'bg_isikli_kalpler', name: 'Işıklı Kalpler', collection: 'romantic', categoryLabel: 'Romantik', tier: 'Standart', priceGold: 50, vipRequired: false, img: 'assets/room_bgs/bg_isikli_kalpler.jpg' },
  { id: 'bg_deniz_kenari', name: 'Deniz Kenarı', collection: 'nature', categoryLabel: 'Doğa', tier: 'Özel', priceGold: 100, vipRequired: false, img: 'assets/room_bgs/bg_deniz_kenari.jpg' },
  { id: 'bg_kristal_ask', name: 'Kristal Aşk', collection: 'luxury', categoryLabel: 'Lüks', tier: 'VIP Özel', priceGold: 300, vipRequired: true, img: 'assets/room_bgs/bg_kristal_ask.jpg' },
  { id: 'bg_buyulu_bahce', name: 'Büyülü Bahçe', collection: 'romantic', categoryLabel: 'Romantik', tier: 'VIP Özel', priceGold: 500, vipRequired: true, img: 'assets/room_bgs/bg_buyulu_bahce.jpg' },
  { id: 'bg_ay_ve_deniz', name: 'Ay ve Deniz', collection: 'nature', categoryLabel: 'Doğa', tier: 'Premium', priceGold: 200, vipRequired: false, img: 'assets/room_bgs/bg_ay_ve_deniz.jpg' },
  { id: 'bg_kirmizi_gul_bahcesi', name: 'Kırmızı Gül Bahçesi', collection: 'romantic', categoryLabel: 'Romantik', tier: 'Premium', priceGold: 200, vipRequired: false, img: 'assets/room_bgs/bg_kirmizi_gul_bahcesi.jpg' },
];

/* ── Archived Legacy Backgrounds (removed from store, kept for existing owners) ─ */
window.LEGACY_ROOM_BACKGROUNDS = [
  { id: 'bg_sunset', name: 'Gün Batımı', img: 'assets/room_bgs/bg_sunset.jpg' },
  { id: 'bg_starry_night', name: 'Yıldızlı Gece', img: 'assets/room_bgs/bg_starry_night.jpg' },
  { id: 'bg_tropical', name: 'Tropikal Cennet', img: 'assets/room_bgs/bg_tropical.jpg' },
  { id: 'bg_sakura', name: 'Sakura Bahçesi', img: 'assets/room_bgs/bg_sakura.jpg' },
  { id: 'bg_waterfall', name: 'Şelale', img: 'assets/room_bgs/bg_waterfall.jpg' },
  { id: 'bg_aurora', name: 'Kuzey Işıkları (Eski)', img: 'assets/room_bgs/bg_aurora.jpg' },
  { id: 'bg_seascape', name: 'Deniz Manzarası', img: 'assets/room_bgs/bg_seascape.jpg' },
  { id: 'bg_autumn', name: 'Sonbahar', img: 'assets/room_bgs/bg_autumn.jpg' },
  { id: 'bg_vip_gold', name: 'VIP Altın', img: 'assets/room_bgs/bg_vip_gold.jpg' },
  { id: 'bg_diamond', name: 'Elmas', img: 'assets/room_bgs/bg_diamond.jpg' },
  { id: 'bg_neon_city', name: 'Neon Şehir (Eski)', img: 'assets/room_bgs/bg_neon_city.jpg' },
  { id: 'bg_luxury_hotel', name: 'Lüks Otel', img: 'assets/room_bgs/bg_luxury_hotel.jpg' },
  { id: 'bg_black_marble', name: 'Siyah Mermer', img: 'assets/room_bgs/bg_black_marble.jpg' },
  { id: 'bg_purple_galaxy', name: 'Mor Galaksi', img: 'assets/room_bgs/bg_purple_galaxy.jpg' },
  { id: 'bg_modern_lounge', name: 'Modern Lounge', img: 'assets/room_bgs/bg_modern_lounge.jpg' },
  { id: 'bg_dragon_kingdom', name: 'Ejderha Krallığı', img: 'assets/room_bgs/bg_dragon_kingdom.jpg' },
  { id: 'bg_space_station', name: 'Uzay İstasyonu', img: 'assets/room_bgs/bg_space_station.jpg' },
  { id: 'bg_cyberpunk', name: 'Siberpunk', img: 'assets/room_bgs/bg_cyberpunk.jpg' },
  { id: 'bg_ice_kingdom', name: 'Buz Krallığı', img: 'assets/room_bgs/bg_ice_kingdom.jpg' },
  { id: 'bg_fire_kingdom', name: 'Ateş Krallığı', img: 'assets/room_bgs/bg_fire_kingdom.jpg' },
  { id: 'bg_magic_forest', name: 'Büyülü Orman', img: 'assets/room_bgs/bg_magic_forest.jpg' },
  { id: 'bg_dark_castle', name: 'Karanlık Kale', img: 'assets/room_bgs/bg_dark_castle.jpg' },
  { id: 'bg_cyber_arena', name: 'Cyber Arena', img: 'assets/room_bgs/bg_cyber_arena.jpg' },
  { id: 'bg_romantic_evening', name: 'Romantik Akşam', img: 'assets/room_bgs/bg_romantic_evening.jpg' },
  { id: 'bg_heart_garden', name: 'Kalp Bahçesi', img: 'assets/room_bgs/bg_heart_garden.jpg' },
  { id: 'bg_paris_night', name: 'Paris Gecesi', img: 'assets/room_bgs/bg_paris_night.jpg' },
  { id: 'bg_moonlight', name: 'Ay Işığı', img: 'assets/room_bgs/bg_moonlight.jpg' },
  { id: 'bg_coffee_lounge', name: 'Kahve Salonu', img: 'assets/room_bgs/bg_coffee_lounge.jpg' },
  { id: 'bg_modern_party', name: 'Modern Parti', img: 'assets/room_bgs/bg_modern_party.jpg' },
  { id: 'bg_sunrise', name: 'Gün Doğumu', img: 'assets/room_bgs/bg_sunrise.jpg' },
];

/* ── Seat Themes ─────────────────────────────────────────────────────────── */
window.ROOM_SEAT_THEMES = [
  { id: 'classic', name: 'Klasik Koltuk', categoryLabel: 'Standart', priceGold: 0, vipRequired: false, color: '#64748b', cls: '', desc: 'Varsayılan yuvarlak oda koltuğu' },
  { id: 'modern', name: 'Modern Kare', categoryLabel: 'Modern', priceGold: 50, vipRequired: false, color: '#38bdf8', cls: 'seat-theme-modern', desc: 'Yumuşak köşeli modern mavi tasarım' },
  { id: 'neon_cyan', name: 'Neon Işıklı Koltuk', categoryLabel: 'Neon', priceGold: 100, vipRequired: false, color: '#22d3ee', cls: 'seat-theme-neon_cyan', desc: 'Parlak cyan neon ışık halkası' },
  { id: 'romantic_pink', name: 'Pembe Romantik', categoryLabel: 'Romantik', priceGold: 100, vipRequired: false, color: '#f472b6', cls: 'seat-theme-romantic_pink', desc: 'Yumuşak pembe parıltılı koltuk' },
  { id: 'emerald_lux', name: 'Zümrüt Lüks', categoryLabel: 'Lüks', priceGold: 200, vipRequired: false, color: '#10b981', cls: 'seat-theme-emerald_lux', desc: 'Zümrüt yeşili kenarlık ve gölge' },
  { id: 'galaxy_purple', name: 'Mor Galaksi', categoryLabel: 'Galaksi', priceGold: 200, vipRequired: false, color: '#a855f7', cls: 'seat-theme-galaxy_purple', desc: 'Mor ışıklı uzay temalı koltuk' },
  { id: 'velvet_red', name: 'Kırmızı Kadife', categoryLabel: 'Romantik', priceGold: 200, vipRequired: false, color: '#fb7185', cls: 'seat-theme-velvet_red', desc: 'Sıcak kadife kırmızı tonlu tasarım' },
  { id: 'gold_royal', name: 'Altın Detaylı Koltuk', categoryLabel: 'Lüks', priceGold: 300, vipRequired: false, color: '#fbbf24', cls: 'seat-theme-gold_royal', desc: 'Altın kenarlıklı gösterişli koltuk' },
  { id: 'diamond_hex', name: 'Elmas Şekilli', categoryLabel: 'Lüks', priceGold: 300, vipRequired: true, color: '#bae6fd', cls: 'seat-theme-diamond_hex', desc: 'Eğimli kristal çerçeve tasarımı' },
  { id: 'vip_throne', name: 'VIP Taht Koltuk', categoryLabel: 'VIP Özel', priceGold: 500, vipRequired: true, color: '#fde047', cls: 'seat-theme-vip_throne', desc: 'Altın ve mor taht silüeti' },
];

/* ── Mini Chat Themes ────────────────────────────────────────────────────── */
window.ROOM_MINICHAT_THEMES = [
  { id: 'default', name: 'Varsayılan Sohbet', categoryLabel: 'Standart', priceGold: 0, vipRequired: false, color: '#94a3b8', cls: '', sample: 'Odaya hoş geldiniz!' },
  { id: 'neon', name: 'Neon Yazı Efekti', categoryLabel: 'Neon', priceGold: 50, vipRequired: false, color: '#22d3ee', cls: 'mc-theme-neon', sample: 'Neon sohbet aktif ✨' },
  { id: 'romantic', name: 'Romantik Balon', categoryLabel: 'Romantik', priceGold: 100, vipRequired: false, color: '#f472b6', cls: 'mc-theme-romantic', sample: 'Sevgi dolu sohbet 💖' },
  { id: 'emerald', name: 'Zümrüt Mesaj', categoryLabel: 'Doğa', priceGold: 100, vipRequired: false, color: '#10b981', cls: 'mc-theme-emerald', sample: 'Keyifli muhabbetler!' },
  { id: 'gold', name: 'Altın Renkli Yazı', categoryLabel: 'Lüks', priceGold: 200, vipRequired: false, color: '#fbbf24', cls: 'mc-theme-gold', sample: 'Altın mesaj stili ⭐' },
  { id: 'galaxy', name: 'Galaksi Balonu', categoryLabel: 'Galaksi', priceGold: 200, vipRequired: false, color: '#a855f7', cls: 'mc-theme-galaxy', sample: 'Yıldızlar arası sohbet' },
  { id: 'luxury_frame', name: 'Lüks Çerçeve', categoryLabel: 'Lüks', priceGold: 300, vipRequired: true, color: '#fde68a', cls: 'mc-theme-luxury_frame', sample: 'Özel çerçeveli mesaj' },
  { id: 'vip_glow', name: 'VIP Parlayan Mesaj', categoryLabel: 'VIP Özel', priceGold: 500, vipRequired: true, color: '#fde047', cls: 'mc-theme-vip_glow', sample: 'VIP özel parlama ✨' },
];

/* ── Room Visual Effects (GPU-friendly CSS) ──────────────────────────────── */
window.ROOM_EFFECT_THEMES = [
  { id: 'none', name: 'Efekt Yok', categoryLabel: 'Standart', priceGold: 0, vipRequired: false, color: '#64748b', icon: '🚫' },
  { id: 'sparkle', name: 'Hafif Parıltı', categoryLabel: 'Modern', priceGold: 50, vipRequired: false, color: '#fde68a', icon: '✨' },
  { id: 'galaxy', name: 'Yıldız Efekti', categoryLabel: 'Galaksi', priceGold: 100, vipRequired: false, color: '#a78bfa', icon: '🌟' },
  { id: 'hearts', name: 'Kalp Efekti', categoryLabel: 'Romantik', priceGold: 100, vipRequired: false, color: '#f472b6', icon: '💖' },
  { id: 'neon', name: 'Neon Işık', categoryLabel: 'Neon', priceGold: 200, vipRequired: false, color: '#22d3ee', icon: '⚡' },
  { id: 'romantic_glow', name: 'Romantik Işık', categoryLabel: 'Romantik', priceGold: 200, vipRequired: true, color: '#fb7185', icon: '🌹' },
  { id: 'gold_particles', name: 'Altın Parçacıklar', categoryLabel: 'VIP Özel', priceGold: 300, vipRequired: true, color: '#fbbf24', icon: '👑' },
];

window.RDS_PAGE_SIZE = 12;
window._rdsPurchaseInFlight = false;

/* ── Lookup Helpers ──────────────────────────────────────────────────────── */
window.findAnyRoomBackground = function(bgId) {
  if (!bgId) return null;
  return (window.ROOM_BACKGROUNDS || []).find(b => b.id === bgId)
    || (window.LEGACY_ROOM_BACKGROUNDS || []).find(b => b.id === bgId)
    || null;
};

window.getRoomDesignItem = function(kind, itemId) {
  if (kind === 'bg') return window.findAnyRoomBackground(itemId);
  if (kind === 'seat') return (window.ROOM_SEAT_THEMES || []).find(x => x.id === itemId) || null;
  if (kind === 'minichat') return (window.ROOM_MINICHAT_THEMES || []).find(x => x.id === itemId) || null;
  if (kind === 'effect') return (window.ROOM_EFFECT_THEMES || []).find(x => x.id === itemId) || null;
  return null;
};

window.getOwnedArrayForKind = function(kind) {
  window.ensureGoldState();
  if (kind === 'bg') return window.state.ownedRoomBgs;
  if (kind === 'seat') return window.state.ownedSeatThemes;
  if (kind === 'minichat') return window.state.ownedMiniChatThemes;
  if (kind === 'effect') return window.state.ownedEffectThemes;
  return [];
};

window.isDesignOwned = function(kind, item) {
  if (!item) return false;
  if ((Number(item.priceGold) || 0) === 0 && !item.vipRequired) return true;
  return window.getOwnedArrayForKind(kind).includes(item.id);
};

window.isDesignActiveInRoom = function(room, kind, itemId) {
  if (!room) return false;
  if (kind === 'bg') return Boolean(room.customBg && room.backgroundId === itemId);
  if (kind === 'seat') return (room.seatThemeId || 'classic') === itemId;
  if (kind === 'minichat') return (room.miniChatThemeId || 'default') === itemId;
  if (kind === 'effect') return (room.effect || 'none') === itemId;
  return false;
};

/* ── VIP Access Check (3-tier: Bronze blocked; Gold & Royal allowed) ─────── */
window.canBuyVipRoomDesign = function(user) {
  const me = user || (typeof window.getMe === 'function' ? window.getMe() : null);
  if (!me) return false;
  let tier = 'none';
  if (window.GROWTH && typeof window.GROWTH.getUserVipTier === 'function') {
    tier = window.GROWTH.getUserVipTier(me);
  } else {
    const active = typeof window.flappyIsUserVipActive === 'function'
      ? window.flappyIsUserVipActive(me)
      : Boolean(me.vipActive && Number(me.vipExpiresAtMs) > Date.now());
    tier = active ? String(me.vipTier || 'royal').toLowerCase() : 'none';
  }
  return tier === 'gold' || tier === 'royal';
};

/* ── Gold State & Ledger (Preserved 100%) ────────────────────────────────── */
window.ensureGoldState = function() {
  if (!window.state) return;
  if (!Array.isArray(window.state.ownedRoomBgs)) window.state.ownedRoomBgs = [];
  if (!Array.isArray(window.state.ownedSeatThemes)) window.state.ownedSeatThemes = ['classic'];
  if (!Array.isArray(window.state.ownedMiniChatThemes)) window.state.ownedMiniChatThemes = ['default'];
  if (!Array.isArray(window.state.ownedEffectThemes)) window.state.ownedEffectThemes = ['none'];
  if (!Array.isArray(window.state.goldLedger)) window.state.goldLedger = [];
  if (!Array.isArray(window.state.appliedGoldGrants)) window.state.appliedGoldGrants = [];
  const me = (typeof window.getMe === 'function') ? window.getMe() : null;
  if (!me) return;
  if (typeof me.orbs !== 'number') me.orbs = 0;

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
    id: 'gtx_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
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

/* ── Live Room DOM Sync ──────────────────────────────────────────────────── */
window.getRoomDesignThemeClasses = function(room) {
  if (!room) return '';
  const seat = (window.ROOM_SEAT_THEMES || []).find(x => x.id === (room.seatThemeId || 'classic'));
  const mc = (window.ROOM_MINICHAT_THEMES || []).find(x => x.id === (room.miniChatThemeId || 'default'));
  return [seat && seat.cls, mc && mc.cls].filter(Boolean).join(' ');
};

window.syncLiveRoomBgElement = function(room) {
  const overlay = document.querySelector('.voice-room-overlay');
  if (!overlay || !room) return;
  const bgEl = overlay.querySelector('.voice-room-bg');
  if (bgEl) {
    if (room.customBg && room.cover) {
      bgEl.classList.add('has-custom-bg');
      let img = bgEl.querySelector('img');
      if (!img) {
        img = document.createElement('img');
        img.alt = '';
        bgEl.appendChild(img);
      }
      if (img.getAttribute('src') !== room.cover) img.setAttribute('src', room.cover);
    } else {
      bgEl.classList.remove('has-custom-bg');
      bgEl.innerHTML = '';
    }
  }
  // Sync effect, seat & mini-chat classes live
  const toRemove = [];
  overlay.classList.forEach(c => {
    if (c.startsWith('room-fx-') || c.startsWith('seat-theme-') || c.startsWith('mc-theme-')) toRemove.push(c);
  });
  toRemove.forEach(c => overlay.classList.remove(c));
  overlay.classList.add('room-fx-' + (room.effect || 'none'));
  const seat = (window.ROOM_SEAT_THEMES || []).find(x => x.id === (room.seatThemeId || 'classic'));
  if (seat && seat.cls) overlay.classList.add(seat.cls);
  const mc = (window.ROOM_MINICHAT_THEMES || []).find(x => x.id === (room.miniChatThemeId || 'default'));
  if (mc && mc.cls) overlay.classList.add(mc.cls);
};

/* ── Purchase Flow (Confirm Modal + VIP Gate + Double-Spend Protection) ──── */
window.requestBuyRoomDesign = function(kind, itemId, roomId) {
  window.ensureGoldState();
  const item = window.getRoomDesignItem(kind, itemId);
  if (!item) return;
  if (window.isDesignOwned(kind, item)) {
    window.applyRoomDesign(roomId, kind, itemId);
    return;
  }
  if (item.vipRequired && !window.canBuyVipRoomDesign()) {
    window.openVipRequiredOverlay();
    return;
  }
  window.openDesignConfirmOverlay(kind, itemId, roomId);
};

window.executeBuyRoomDesign = function(kind, itemId, roomId) {
  if (window._rdsPurchaseInFlight) return;
  window._rdsPurchaseInFlight = true;
  try {
    window.ensureGoldState();
    const item = window.getRoomDesignItem(kind, itemId);
    if (!item) return;
    if (item.vipRequired && !window.canBuyVipRoomDesign()) {
      window.closeRdsSubOverlay('rds-confirm-overlay');
      window.openVipRequiredOverlay();
      return;
    }
    const ownedArr = window.getOwnedArrayForKind(kind);
    if (ownedArr.includes(item.id)) {
      window.closeRdsSubOverlay('rds-confirm-overlay');
      window.showToast('Bu tasarıma zaten sahipsin.');
      return;
    }
    const price = Number(item.priceGold) || 0;
    const bal = window.getGoldBalance();
    if (bal < price) {
      window.closeRdsSubOverlay('rds-confirm-overlay');
      window.showToast(`⚠️ Yeterli Gold yok! Gerekli: ${price} Gold (Mevcut: ${bal})`);
      return;
    }
    const txType = kind === 'bg' ? 'background_purchase' : `room_${kind}_purchase`;
    if (price > 0 && !window.recordGoldTx(txType, -price, `${kind}:${item.id}`)) {
      window.closeRdsSubOverlay('rds-confirm-overlay');
      window.showToast('⚠️ Satın alma tamamlanamadı.');
      return;
    }
    ownedArr.push(item.id);
    window.addLog(`Oda tasarımı satın alındı: ${item.name} (-${price} Gold)`);
    window.saveVexonaState();
    window.closeRdsSubOverlay('rds-confirm-overlay');
    window.closeRdsSubOverlay('rds-detail-overlay');
    if (document.getElementById('room-bg-store-fs')) {
      window.refreshRoomDesignStore(roomId);
      if (typeof window.renderTopbar === 'function') window.renderTopbar();
    } else {
      window.renderApp();
    }
    window.showToast(`✅ ${item.name} satın alındı! (-${price} Gold)`);
  } finally {
    setTimeout(() => { window._rdsPurchaseInFlight = false; }, 350);
  }
};

window.buyRoomBackground = function(bgId, roomId = '') {
  window.requestBuyRoomDesign('bg', bgId, roomId);
};

window.applyRoomDesign = function(roomId, kind, itemId) {
  window.ensureGoldState();
  const room = (window.state.rooms || []).find(r => r.id === roomId);
  const me = window.getMe();
  if (!room || room.ownerId !== me.id) {
    window.showToast('⛔ Bu işlem için oda sahibi yetkisi gerekiyor.');
    return;
  }
  const item = window.getRoomDesignItem(kind, itemId);
  if (!item) return;
  if (!window.isDesignOwned(kind, item)) {
    window.showToast('⚠️ Önce bu tasarımı satın almalısın.');
    return;
  }
  if (kind === 'bg') {
    room.backgroundId = item.id;
    room.cover = item.img;
    room.customBg = true;
  } else if (kind === 'seat') {
    room.seatThemeId = item.id;
  } else if (kind === 'minichat') {
    room.miniChatThemeId = item.id;
  } else if (kind === 'effect') {
    room.effect = item.id;
  }
  window.addLog(`${room.name}: ${kind} tasarımı "${item.name}" yapıldı`);
  window.saveVexonaState();
  window.syncLiveRoomBgElement(room);
  if (document.getElementById('room-bg-store-fs')) {
    window.refreshRoomDesignStore(roomId);
  } else {
    window.renderOverlays();
  }
  window.showToast(`🎨 Uygulandı: ${item.name}`);
};

window.applyRoomBackground = function(roomId, bgId) {
  window.applyRoomDesign(roomId, 'bg', bgId);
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
  window.syncLiveRoomBgElement(room);
  if (document.getElementById('room-bg-store-fs')) {
    window.refreshRoomDesignStore(roomId);
  } else {
    window.renderOverlays();
  }
  window.showToast('🎨 Oda arka planı varsayılana döndürüldü.');
};

window.resetAllRoomDesigns = function(roomId) {
  const room = (window.state.rooms || []).find(r => r.id === roomId);
  const me = window.getMe();
  if (!room || room.ownerId !== me.id) {
    window.showToast('⛔ Bu işlem için oda sahibi yetkisi gerekiyor.');
    return;
  }
  room.backgroundId = '';
  room.customBg = false;
  room.seatThemeId = 'classic';
  room.miniChatThemeId = 'default';
  room.effect = 'none';
  window.addLog(`${room.name}: tüm oda tasarımları varsayılana döndürüldü`);
  window.saveVexonaState();
  window.syncLiveRoomBgElement(room);
  window.refreshRoomDesignStore(roomId);
  window.showToast('↺ Oda varsayılan tasarıma döndürüldü.');
};

/* ── Room Owner Moderation (Preserved 100%) ──────────────────────────────── */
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

/* ── Filtering & Pagination ──────────────────────────────────────────────── */
window.getFilteredRoomBgs = function(filter) {
  return (window.ROOM_BACKGROUNDS || []).filter(bg => {
    if (!filter || filter === 'all') return true;
    if (filter === 'vip') return Boolean(bg.vipRequired);
    return bg.collection === filter;
  }).sort((a, b) => (Number(a.priceGold) || 0) - (Number(b.priceGold) || 0));
};

function renderDesignMediaHtml(kind, item) {
  if (kind === 'bg') {
    return `<img src="${window.esc(item.img)}" alt="${window.esc(item.name)}" loading="lazy" />`;
  }
  if (kind === 'seat') {
    return `<div class="${window.esc(item.cls)}" style="display:flex;align-items:center;justify-content:center;width:100%;height:100%;background:radial-gradient(circle,${item.color}33,#0f172a 75%);">
      <div class="seat-circle occupied" style="width:58px;height:58px;font-size:22px;">💺</div>
    </div>`;
  }
  if (kind === 'minichat') {
    return `<div class="${window.esc(item.cls)}" style="display:flex;align-items:center;justify-content:center;width:100%;height:100%;padding:10px;background:radial-gradient(circle,${item.color}28,#0f172a 75%);">
      <div class="chat-bubble" style="font-size:10.5px;width:100%;text-align:left;"><span class="chat-author">Örnek</span>${window.esc(item.sample || 'Merhaba!')}</div>
    </div>`;
  }
  return `<div class="room-fx-${window.esc(item.id)}" style="position:relative;width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:#0f172a;overflow:hidden;">
    <div class="room-fx-layer" aria-hidden="true"></div>
    <span style="position:relative;z-index:2;font-size:36px;">${item.icon || '✨'}</span>
  </div>`;
}

function renderFixedCardHtml(roomId, room, kind, item) {
  const isOwned = window.isDesignOwned(kind, item);
  const isActive = window.isDesignActiveInRoom(room, kind, item.id);
  const price = Number(item.priceGold) || 0;
  const catLabel = item.categoryLabel || (item.vipRequired ? 'VIP Özel' : 'Standart');
  const safeId = window.esc(item.id);
  const safeName = window.esc(item.name);
  const priceHtml = isOwned
    ? `<span style="color:#34d399;">${isActive ? '● Aktif' : '✓ Sahipsin'}</span>`
    : price === 0
      ? '<span style="color:#94a3b8;">Ücretsiz</span>'
      : `<span>${window.VEXONA_ICONS.orb(12)} ${price} Gold</span>`;

  let actionBtn = '';
  if (isOwned) {
    actionBtn = `<button type="button" class="${isActive ? 'btn-secondary' : 'btn-primary'}" onclick="event.stopPropagation();window.applyRoomDesign('${roomId}','${kind}','${safeId}')">${isActive ? 'Kullanılıyor' : 'Kullan'}</button>`;
  } else {
    actionBtn = `<button type="button" class="btn-gold" onclick="event.stopPropagation();window.requestBuyRoomDesign('${kind}','${safeId}','${roomId}')">Satın Al</button>`;
  }

  return `
    <div class="rds-card${isActive ? ' is-active' : ''}${item.vipRequired ? ' is-vip' : ''}" data-kind="${kind}" data-item-id="${safeId}" onclick="window.openDesignDetailOverlay('${kind}','${safeId}','${roomId}')">
      <div class="rds-card-media">
        ${renderDesignMediaHtml(kind, item)}
        <span class="rds-badge-cat">${window.esc(catLabel)}</span>
        ${item.vipRequired ? '<span class="rds-badge-vip">VIP ÖZEL</span>' : ''}
      </div>
      <div class="rds-card-body">
        <div class="rds-card-name">${safeName}</div>
        <div class="rds-card-meta">${priceHtml}</div>
        <div class="rds-card-actions">
          <button type="button" class="btn-secondary" onclick="event.stopPropagation();window.openDesignPreviewOverlay('${kind}','${safeId}','${roomId}')">Ön İzleme</button>
          ${actionBtn}
        </div>
      </div>
    </div>`;
}

function getSectionItems(section) {
  if (section === 'backgrounds') return { kind: 'bg', items: window.getFilteredRoomBgs(window.ui.roomBgFilter || 'all') };
  if (section === 'seats') return { kind: 'seat', items: window.ROOM_SEAT_THEMES || [] };
  if (section === 'minichat') return { kind: 'minichat', items: window.ROOM_MINICHAT_THEMES || [] };
  return { kind: 'bg', items: window.getFilteredRoomBgs(window.ui.roomBgFilter || 'all') };
}

window.buildRoomBgCardsHtml = function(roomId, room, filter) {
  const items = window.getFilteredRoomBgs(filter);
  const limit = Number(window.ui.rdsPageLimit) || window.RDS_PAGE_SIZE;
  const visible = items.slice(0, limit);
  if (!items.length) {
    return `<div style="grid-column:1/-1;text-align:center;color:var(--text-secondary);font-size:12px;padding:24px 0;">Bu kategoride henüz tasarım yok.</div>`;
  }
  return visible.map(bg => renderFixedCardHtml(roomId, room, 'bg', bg)).join('');
};

window.setRdsMineTab = function(tab, roomId) {
  window.ui.rdsMineTab = (tab === 'seat' || tab === 'minichat') ? tab : 'bg';
  window.refreshRoomDesignStore(roomId, false);
};

function buildMineSectionHtml(roomId, room) {
  const ownedBgIds = window.state.ownedRoomBgs || [];
  const ownedBgs = ownedBgIds.map(id => window.findAnyRoomBackground(id)).filter(Boolean);
  const ownedSeats = (window.ROOM_SEAT_THEMES || []).filter(x => window.isDesignOwned('seat', x));
  const ownedMcs = (window.ROOM_MINICHAT_THEMES || []).filter(x => window.isDesignOwned('minichat', x));
  const activeBg = room && room.customBg ? window.findAnyRoomBackground(room.backgroundId) : null;
  const activeSeat = (window.ROOM_SEAT_THEMES || []).find(x => x.id === (room?.seatThemeId || 'classic'));
  const activeMc = (window.ROOM_MINICHAT_THEMES || []).find(x => x.id === (room?.miniChatThemeId || 'default'));
  const mineTab = (window.ui.rdsMineTab === 'seat' || window.ui.rdsMineTab === 'minichat') ? window.ui.rdsMineTab : 'bg';

  const tabBtnStyle = (isAct, accent) => `display:flex;flex-direction:column;align-items:flex-start;gap:2px;padding:8px 9px;border-radius:10px;border:1.5px solid ${isAct ? accent : 'rgba(148,163,184,0.28)'};background:${isAct ? 'rgba(30,41,59,0.98)' : 'rgba(15,23,42,0.75)'};color:#cbd5e1;font-size:10.5px;text-align:left;cursor:pointer;min-width:0;${isAct ? `box-shadow:0 0 0 1px ${accent}55;` : ''}`;

  let listHtml = '';
  if (mineTab === 'bg') {
    listHtml = `
      <div style="font-size:12px;font-weight:800;color:#fde68a;margin-bottom:8px;">Satın Aldığım Arka Planlar (${ownedBgs.length})</div>
      ${ownedBgs.length ? `<div class="rds-grid">${ownedBgs.map(bg => renderFixedCardHtml(roomId, room, 'bg', bg)).join('')}</div>` : `<div style="font-size:11.5px;color:#94a3b8;padding:14px 0;text-align:center;">Henüz arka plan satın almadın.</div>`}`;
  } else if (mineTab === 'seat') {
    listHtml = `
      <div style="font-size:12px;font-weight:800;color:#67e8f9;margin-bottom:8px;">Koltuk Tasarımlarım (${ownedSeats.length})</div>
      <div class="rds-grid">${ownedSeats.map(s => renderFixedCardHtml(roomId, room, 'seat', s)).join('')}</div>`;
  } else {
    listHtml = `
      <div style="font-size:12px;font-weight:800;color:#c084fc;margin-bottom:8px;">Mini Chat Tasarımlarım (${ownedMcs.length})</div>
      <div class="rds-grid">${ownedMcs.map(m => renderFixedCardHtml(roomId, room, 'minichat', m)).join('')}</div>`;
  }

  return `
    <div style="background:rgba(15,23,42,0.9);border:1px solid rgba(34,211,238,0.35);border-radius:14px;padding:12px;margin-bottom:12px;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;">
        <div style="font-size:12.5px;font-weight:800;color:#fff;">Aktif Oda Tasarımı</div>
        <button type="button" class="btn-secondary" style="padding:5px 9px;font-size:10.5px;" onclick="window.openResetRoomDesignsConfirm('${roomId}')">↺ Varsayılana Dön</button>
      </div>
      <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;">
        <button type="button" style="${tabBtnStyle(mineTab === 'bg', '#fde68a')}" onclick="window.setRdsMineTab('bg','${roomId}')">
          <span style="font-weight:800;color:${mineTab === 'bg' ? '#fde68a' : '#cbd5e1'};">🖼️ Arka Plan</span>
          <b style="color:#fff;font-size:10px;width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${window.esc(activeBg ? activeBg.name : 'Varsayılan')}</b>
        </button>
        <button type="button" style="${tabBtnStyle(mineTab === 'seat', '#67e8f9')}" onclick="window.setRdsMineTab('seat','${roomId}')">
          <span style="font-weight:800;color:${mineTab === 'seat' ? '#67e8f9' : '#cbd5e1'};">💺 Koltuk</span>
          <b style="color:#fff;font-size:10px;width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${window.esc(activeSeat ? activeSeat.name : 'Klasik')}</b>
        </button>
        <button type="button" style="${tabBtnStyle(mineTab === 'minichat', '#c084fc')}" onclick="window.setRdsMineTab('minichat','${roomId}')">
          <span style="font-weight:800;color:${mineTab === 'minichat' ? '#c084fc' : '#cbd5e1'};">💬 Mini Chat</span>
          <b style="color:#fff;font-size:10px;width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${window.esc(activeMc ? activeMc.name : 'Varsayılan')}</b>
        </button>
      </div>
    </div>
    ${listHtml}
  `;
}

function buildActiveScrollContent(roomId, room) {
  const section = window.ui.rdsSection || 'backgrounds';
  if (section === 'mine') return buildMineSectionHtml(roomId, room);
  const { kind, items } = getSectionItems(section);
  const limit = Number(window.ui.rdsPageLimit) || window.RDS_PAGE_SIZE;
  const visible = items.slice(0, limit);
  if (!items.length) {
    return `<div style="text-align:center;color:var(--text-secondary);font-size:12px;padding:28px 0;">Bu kategoride henüz tasarım yok.</div>`;
  }
  const hasMore = items.length > visible.length;
  return `
    <div id="room-bg-grid" class="rds-grid">
      ${visible.map(item => renderFixedCardHtml(roomId, room, kind, item)).join('')}
    </div>
    ${hasMore ? `
      <div class="rds-load-more-wrap">
        <span style="font-size:10.5px;color:#94a3b8;">${visible.length} / ${items.length} tasarım gösteriliyor</span>
        <button type="button" class="btn-secondary" style="padding:8px 18px;font-size:11.5px;font-weight:800;" onclick="window.loadMoreRoomDesigns('${roomId}')">Daha Fazla Yükle (${items.length - visible.length})</button>
      </div>` : `<div style="text-align:center;font-size:10.5px;color:#64748b;padding:4px 0 18px;">Toplam ${items.length} tasarım listelendi</div>`}
  `;
}

window.onRdsScroll = function(el, roomId) {
  if (!el) return;
  const section = window.ui.rdsSection || 'backgrounds';
  if (section === 'mine') return;
  if (el.scrollTop + el.clientHeight >= el.scrollHeight - 140) {
    const { items } = getSectionItems(section);
    const limit = Number(window.ui.rdsPageLimit) || window.RDS_PAGE_SIZE;
    if (items.length > limit) {
      window.loadMoreRoomDesigns(roomId, true);
    }
  }
};

window.loadMoreRoomDesigns = function(roomId, preserveScroll) {
  window.ui.rdsPageLimit = (Number(window.ui.rdsPageLimit) || window.RDS_PAGE_SIZE) + window.RDS_PAGE_SIZE;
  window.refreshRoomDesignStore(roomId, preserveScroll);
};

window.setRdsSection = function(section, roomId) {
  window.ui.rdsSection = section;
  window.ui.rdsPageLimit = window.RDS_PAGE_SIZE;
  const tabs = document.getElementById('rds-section-tabs');
  if (tabs) {
    tabs.querySelectorAll('button[data-sec]').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-sec') === section);
    });
  }
  const catTabs = document.getElementById('room-bg-tabs');
  if (catTabs) catTabs.style.display = section === 'backgrounds' ? 'flex' : 'none';
  window.refreshRoomDesignStore(roomId, false);
};

window.setRoomBgFilter = function(col) {
  window.ui.roomBgFilter = col;
  window.ui.rdsPageLimit = window.RDS_PAGE_SIZE;
  const roomId = window.ui.modal && window.ui.modal.payload;
  const tabsEl = document.getElementById('room-bg-tabs');
  if (tabsEl) {
    tabsEl.querySelectorAll('button[data-col]').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-col') === col);
    });
  }
  window.refreshRoomDesignStore(roomId, false);
};

window.refreshRoomDesignStore = function(roomId, preserveScroll = true) {
  const room = (window.state.rooms || []).find(r => r.id === roomId);
  const balEl = document.getElementById('room-bg-store-balance');
  if (balEl) {
    balEl.innerHTML = `${window.VEXONA_ICONS.orb(13)} ${window.getGoldBalance().toLocaleString('tr-TR')} Gold`;
  }
  const scrollArea = document.getElementById('rds-scroll-area');
  if (scrollArea) {
    const prevTop = preserveScroll ? scrollArea.scrollTop : 0;
    scrollArea.innerHTML = buildActiveScrollContent(roomId, room);
    scrollArea.scrollTop = prevTop;
  }
};

window.syncRoomBgStoreUI = function(roomId) {
  window.refreshRoomDesignStore(roomId, true);
};

window.renderRoomBgStoreBody = function(roomId) {
  window.ensureGoldState();
  const room = (window.state.rooms || []).find(r => r.id === roomId);
  if (!window.ui.rdsSection || window.ui.rdsSection === 'effects') window.ui.rdsSection = 'backgrounds';
  if (!window.ui.roomBgFilter) window.ui.roomBgFilter = 'all';
  if (!window.ui.rdsPageLimit) window.ui.rdsPageLimit = window.RDS_PAGE_SIZE;
  const section = window.ui.rdsSection;
  const filter = window.ui.roomBgFilter;
  const closeFn = (typeof window.returnToRoomAdmin === 'function' && room)
    ? `window.returnToRoomAdmin('${roomId}')`
    : 'window.closeModal()';
  return `
    <div class="sheet-header" style="flex-shrink:0;">
      <div class="sheet-title">🎨 Oda Tasarım Mağazası</div>
      <div style="display:flex;align-items:center;gap:6px;">
        <span id="room-bg-store-balance" class="badge-pill amber">${window.VEXONA_ICONS.orb(13)} ${window.getGoldBalance().toLocaleString('tr-TR')} Gold</span>
        <button type="button" class="icon-btn" aria-label="Kapat" onclick="${closeFn}">${window.VEXONA_ICONS.close}</button>
      </div>
    </div>
    <div id="rds-section-tabs" class="rds-section-tabs">
      ${window.ROOM_DESIGN_SECTIONS.map(s => `<button type="button" data-sec="${s.id}" class="rds-section-btn${section === s.id ? ' active' : ''}" onclick="window.setRdsSection('${s.id}','${roomId}')">${s.icon} ${s.label}</button>`).join('')}
    </div>
    <div id="room-bg-tabs" class="rds-cat-tabs" style="display:${section === 'backgrounds' ? 'flex' : 'none'};">
      ${window.ROOM_BG_COLLECTIONS.map(c => `<button type="button" data-col="${c.id}" class="pill-tab ${filter === c.id ? 'active' : ''}" style="white-space:nowrap;flex:0 0 auto;" onclick="window.setRoomBgFilter('${c.id}')">${c.label}</button>`).join('')}
    </div>
    <div id="rds-scroll-area" class="rds-scroll-area" onscroll="window.onRdsScroll(this,'${roomId}')">
      ${buildActiveScrollContent(roomId, room)}
    </div>
  `;
};

/* ── Sub-Overlays: Detail, Free Demo Preview, Confirm, VIP Gate ──────────── */
window.closeRdsSubOverlay = function(id) {
  const el = document.getElementById(id);
  if (el) el.remove();
};

window.openDesignDetailOverlay = function(kind, itemId, roomId) {
  window.closeRdsSubOverlay('rds-detail-overlay');
  const room = (window.state.rooms || []).find(r => r.id === roomId);
  const item = window.getRoomDesignItem(kind, itemId);
  if (!item) return;
  const isOwned = window.isDesignOwned(kind, item);
  const isActive = window.isDesignActiveInRoom(room, kind, item.id);
  const price = Number(item.priceGold) || 0;
  const div = document.createElement('div');
  div.id = 'rds-detail-overlay';
  div.className = 'rds-sub-overlay';
  div.onclick = (e) => { if (e.target === div) window.closeRdsSubOverlay('rds-detail-overlay'); };
  div.innerHTML = `
    <div class="rds-detail-card">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
        <div style="font-size:15px;font-weight:800;color:#fff;">${window.esc(item.name)}</div>
        <button type="button" class="icon-btn" onclick="window.closeRdsSubOverlay('rds-detail-overlay')">✕</button>
      </div>
      <div class="rds-detail-hero">
        ${renderDesignMediaHtml(kind, item)}
        <span class="rds-badge-cat">${window.esc(item.categoryLabel || 'Tasarım')}</span>
        ${item.vipRequired ? '<span class="rds-badge-vip">VIP ÖZEL</span>' : ''}
      </div>
      ${item.desc ? `<div style="font-size:12px;color:#cbd5e1;line-height:1.4;">${window.esc(item.desc)}</div>` : ''}
      <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 10px;border-radius:10px;background:rgba(30,41,59,0.75);font-size:12px;">
        <span style="color:#94a3b8;">Fiyat:</span>
        <b style="color:${isOwned ? '#34d399' : '#fbbf24'};">${isOwned ? 'Satın Alındı' : (price === 0 ? 'Ücretsiz' : `${price} Gold`)}</b>
      </div>
      ${item.vipRequired ? `<div style="font-size:11px;color:#fde68a;background:rgba(245,158,11,0.14);border:1px solid rgba(251,191,36,0.4);border-radius:10px;padding:7px 10px;">👑 VIP Özel Tasarım — Orta (VIP Gold) veya Üst (VIP Royal) üyelik gerektirir.</div>` : ''}
      <div style="display:flex;gap:8px;">
        <button type="button" class="btn-secondary" style="flex:1;padding:11px;font-weight:800;" onclick="window.openDesignPreviewOverlay('${kind}','${window.esc(item.id)}','${roomId}')">👁️ Ön İzleme</button>
        ${isOwned
          ? `<button type="button" class="${isActive ? 'btn-secondary' : 'btn-primary'}" style="flex:1;padding:11px;font-weight:800;" onclick="window.applyRoomDesign('${roomId}','${kind}','${window.esc(item.id)}');window.closeRdsSubOverlay('rds-detail-overlay');">${isActive ? 'Kullanılıyor' : 'Odaya Uygula'}</button>`
          : `<button type="button" class="btn-gold" style="flex:1;padding:11px;font-weight:800;" onclick="window.requestBuyRoomDesign('${kind}','${window.esc(item.id)}','${roomId}')">Satın Al</button>`}
      </div>
    </div>`;
  document.body.appendChild(div);
};

window.openDesignPreviewOverlay = function(kind, itemId, roomId) {
  window.closeRdsSubOverlay('rds-preview-overlay');
  const room = (window.state.rooms || []).find(r => r.id === roomId) || { name: 'Örnek Oda', rules: 'Saygılı sohbet edelim.', seatThemeId: 'classic', miniChatThemeId: 'default', effect: 'none', cover: '' };
  const item = window.getRoomDesignItem(kind, itemId);
  if (!item) return;

  const bgCover = kind === 'bg' ? item.img : (room.customBg ? room.cover : '');
  const seatCls = kind === 'seat' ? (item.cls || '') : ((window.ROOM_SEAT_THEMES || []).find(x => x.id === (room.seatThemeId || 'classic'))?.cls || '');
  const mcCls = kind === 'minichat' ? (item.cls || '') : ((window.ROOM_MINICHAT_THEMES || []).find(x => x.id === (room.miniChatThemeId || 'default'))?.cls || '');
  const fxId = kind === 'effect' ? item.id : (room.effect || 'none');

  const div = document.createElement('div');
  div.id = 'rds-preview-overlay';
  div.className = 'rds-preview-overlay';
  div.innerHTML = `
    <div class="rds-preview-banner">
      <span>👁️ Ücretsiz Ön İzleme — Gerçek oda değiştirilmedi</span>
      <button type="button" class="btn-danger" style="padding:5px 10px;font-size:11px;" onclick="window.closeRdsSubOverlay('rds-preview-overlay')">Kapat</button>
    </div>
    <div class="voice-room-overlay room-fx-${window.esc(fxId)} ${seatCls} ${mcCls}" style="position:relative;flex:1;inset:auto;">
      <div class="voice-room-bg${bgCover ? ' has-custom-bg' : ''}">${bgCover ? `<img src="${window.esc(bgCover)}" alt="" />` : ''}</div>
      <div class="room-fx-layer" aria-hidden="true"></div>
      <header class="voice-room-header">
        <div style="font-family:var(--font-display);font-size:15px;font-weight:700;color:#fff;">${window.esc(room.name)} <span style="font-size:11px;color:#fde68a;">• ${window.esc(item.name)}</span></div>
      </header>
      <div class="seats-stage" style="--seat-rows:2;flex:0 0 auto;padding:18px 14px;">
        ${['Oda Sahibi', 'Misafir 1', 'Misafir 2', 'Boş'].map((lbl, i) => `
          <div class="seat-slot">
            <div class="seat-circle${i < 3 ? ' occupied' : ''}" style="width:58px;height:58px;font-size:20px;">${i < 3 ? '👤' : '+'}</div>
            <div class="seat-label">${lbl}</div>
          </div>`).join('')}
      </div>
      <div class="room-chat-frame" style="margin-top:auto;">
        <div class="room-chat-area" style="max-height:150px;">
          <div class="chat-bubble system">Bu bir demo oda ön izlemesidir.</div>
          <div class="chat-bubble"><span class="chat-author">Deniz</span>Bu tasarım harika görünüyor! ✨</div>
          <div class="chat-bubble"><span class="chat-author">Emre</span>${kind === 'minichat' ? window.esc(item.sample || 'Mesaj stili çok net!') : 'Hemen kullanalım.'}</div>
        </div>
      </div>
    </div>`;
  document.body.appendChild(div);
};

window.openDesignConfirmOverlay = function(kind, itemId, roomId) {
  window.closeRdsSubOverlay('rds-confirm-overlay');
  const item = window.getRoomDesignItem(kind, itemId);
  if (!item) return;
  const div = document.createElement('div');
  div.id = 'rds-confirm-overlay';
  div.className = 'rds-sub-overlay';
  div.innerHTML = `
    <div class="rds-confirm-card">
      <div style="font-size:15px;font-weight:800;color:#fff;line-height:1.4;">Bu oda tasarımını satın almak istediğinize emin misiniz?</div>
      <div style="font-size:12.5px;color:#fbbf24;font-weight:700;">${window.esc(item.name)} • ${Number(item.priceGold) || 0} Gold</div>
      <div style="display:flex;gap:10px;">
        <button type="button" class="rds-btn-yes" onclick="window.executeBuyRoomDesign('${kind}','${window.esc(item.id)}','${roomId}')">EVET</button>
        <button type="button" class="rds-btn-no" onclick="window.closeRdsSubOverlay('rds-confirm-overlay')">HAYIR</button>
      </div>
    </div>`;
  document.body.appendChild(div);
};

window.openResetRoomDesignsConfirm = function(roomId) {
  window.closeRdsSubOverlay('rds-reset-confirm-overlay');
  const div = document.createElement('div');
  div.id = 'rds-reset-confirm-overlay';
  div.className = 'rds-sub-overlay';
  div.onclick = (e) => { if (e.target === div) window.closeRdsSubOverlay('rds-reset-confirm-overlay'); };
  div.innerHTML = `
    <div class="rds-confirm-card">
      <div style="font-size:15px;font-weight:800;color:#fff;line-height:1.4;">Varsayılana dönmek istediğine emin misin?</div>
      <div style="display:flex;gap:10px;">
        <button type="button" class="btn-secondary" style="flex:1;padding:11px;font-size:12.5px;font-weight:800;" onclick="window.closeRdsSubOverlay('rds-reset-confirm-overlay')">Vazgeçtim</button>
        <button type="button" class="rds-btn-no" style="flex:1;padding:11px;font-size:12.5px;" onclick="window.closeRdsSubOverlay('rds-reset-confirm-overlay');window.resetAllRoomDesigns('${roomId}');">Varsayılana Dön</button>
      </div>
    </div>`;
  document.body.appendChild(div);
};

window.openVipRequiredOverlay = function() {
  window.closeRdsSubOverlay('rds-vip-overlay');
  const div = document.createElement('div');
  div.id = 'rds-vip-overlay';
  div.className = 'rds-sub-overlay';
  div.onclick = (e) => { if (e.target === div) window.closeRdsSubOverlay('rds-vip-overlay'); };
  div.innerHTML = `
    <div class="rds-confirm-card">
      <div style="font-size:28px;">👑</div>
      <div style="font-size:13.5px;font-weight:700;color:#fde68a;line-height:1.45;">Bu özel oda tasarımı VIP üyelerimize özeldir. Bu tasarımı kullanabilmek için gerekli VIP üyeliğe sahip olmalısınız.</div>
      <div style="display:flex;gap:10px;">
        <button type="button" class="btn-gold" style="flex:1;padding:11px;font-weight:900;" onclick="window.closeRdsSubOverlay('rds-vip-overlay');window.closeRdsSubOverlay('rds-detail-overlay');window.closeModal();if(window.state){window.state.storeTab='vip';}if(typeof window.leaveVoiceRoom==='function'){window.leaveVoiceRoom(true);}if(typeof window.setTab==='function'){window.setTab('store');}">VIP SATIN AL</button>
        <button type="button" class="btn-secondary" style="padding:11px 14px;font-weight:800;" onclick="window.closeRdsSubOverlay('rds-vip-overlay')">Kapat</button>
      </div>
    </div>`;
  document.body.appendChild(div);
};
