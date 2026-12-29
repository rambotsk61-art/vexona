/* Seed Data & Persistent State Store for VEXONA MVP */

window.VEXONA_CATEGORIES = [
  { id: 'battle_royale', name: 'Battle Royale', sub: 'Hayatta Kal & Kazan', emoji: '🪂', img: 'assets/cat_battle_royale.jpg', activeRooms: 142, layout: '', color: '#06b6d4', empty: false },
  { id: 'moba_arena', name: 'MOBA Arena', sub: '5v5 Strateji & Takım', emoji: '⚔️', img: 'assets/cat_moba_arena.jpg', activeRooms: 98, layout: '', color: '#a855f7', empty: false },
  { id: 'goose_deduction', name: 'İhanet', sub: 'Köylü Vampir', emoji: '🧛', img: 'assets/cat_goose_deduction.jpg', activeRooms: 76, layout: '', color: '#f59e0b', empty: false },
  { id: 'chess', name: 'Futbol', sub: 'Maç & Taraftar Sohbeti', emoji: '⚽', img: 'assets/cat_futbol.jpg', activeRooms: 64, layout: '', color: '#22d3ee', empty: false },
  { id: 'brawl_5v5', name: '5vs5 Arena', sub: 'Takım Savaşı & Eğlence', emoji: '💥', img: 'assets/cat_brawl_5v5.jpg', activeRooms: 58, layout: '', color: '#3b82f6', empty: false },
  { id: 'okey', name: 'Okey', sub: 'Masa Kur, Çay & Sohbet', emoji: '🀄', img: 'assets/cat_okey.jpg', activeRooms: 84, layout: '', color: '#f59e0b', empty: false },
  { id: 'fan_club', name: 'Fan Club', sub: 'Fan Grupları & Fan Odaları', emoji: '💜', img: 'assets/cat_fan_club.jpg', activeRooms: 0, layout: '', color: '#a855f7', empty: false },
  { id: 'kitap_kurdu', name: 'Kitap ve Kitaplar', sub: 'Kurgusal Karakterler & Unutulmaz Hikayeler', emoji: '📚', img: 'assets/cat_kitap_kurdu.jpg', activeRooms: 0, layout: '', color: '#f59e0b', empty: false }
];

window.VEXONA_ORB_PACKS = [
  { id: 'pack_start', name: 'Başlangıç Paketi', orbs: 500, bonus: '+50 Bonus', price: '₺49,99', tag: '' },
  { id: 'pack_popular', name: 'Popüler Paket', orbs: 1200, bonus: '+200 Bonus', price: '₺99,99', tag: 'En Popüler' },
  { id: 'pack_premium', name: 'Premium Paket', orbs: 3000, bonus: '+650 Bonus', price: '₺229,99', tag: 'Avantajlı' },
  { id: 'pack_vip', name: 'VIP Paket', orbs: 7500, bonus: '+2000 Bonus', price: '₺499,99', tag: 'VIP' },
  { id: 'pack_event', name: 'Özel Etkinlik', orbs: 15000, bonus: '+5000 Bonus', price: '₺899,99', tag: 'Sınırlı' }
];

window.VEXONA_GIFT_CATS = [
  { id: 'all', name: 'Tümü', icon: '🎁' },
  { id: 'klasik', name: 'Klasik', icon: '💖' },
  { id: 'eglence', name: 'Eğlence', icon: '🎉' },
  { id: 'oyun', name: 'Oyun', icon: '🎮' },
  { id: 'luks', name: 'Lüks', icon: '👑' },
  { id: 'efsanevi', name: 'Efsanevi', icon: '🪐' }
];

window.renderGiftIcon = function(gift, size = 36) {
  if (!gift) return '🎁';
  const sz = Math.max(16, Math.min(120, Number(size) || 36));
  const safeAlt = typeof window.esc === 'function' ? window.esc(gift.name || 'Hediye') : String(gift.name || 'Hediye').replace(/[<>"'&]/g, '');
  if (gift.img && /^assets\/gifts\/[a-z0-9_]+\.webp$/.test(gift.img)) {
    return `<img src="${gift.img}" alt="${safeAlt}" class="gift-sprite-img" style="width:${sz}px;height:${sz}px;object-fit:contain;display:inline-block;vertical-align:middle;" loading="eager" />`;
  }
  return gift.icon || '🎁';
};

window.VEXONA_GIFTS = [
  /* Klasik (10 - 120 Loby Gold) */
  { id: 'g_rose', cat: 'klasik', tier: 'Klasik', name: 'Kırmızı Gül', icon: '🌹', img: 'assets/gifts/rose.webp', cost: 10, popularity: 25, protection: 6, desc: 'Zarif kırmızı gül gönderir' },
  { id: 'g_clover', cat: 'klasik', tier: 'Klasik', name: 'Şans Yoncası', icon: '🍀', img: 'assets/gifts/clover.webp', cost: 15, popularity: 38, protection: 10, desc: 'Şans getiren dört yapraklı yonca' },
  { id: 'g_paw', cat: 'klasik', tier: 'Klasik', name: 'Tatlı Pati', icon: '🐾', img: 'assets/gifts/paw.webp', cost: 20, popularity: 50, protection: 12, desc: 'Sevimli mor pati izi' },
  { id: 'g_drink', cat: 'klasik', tier: 'Klasik', name: 'Soğuk İçecek', icon: '🥤', img: 'assets/gifts/drink.webp', cost: 25, popularity: 62, protection: 15, desc: 'Sohbete ferah bir mola' },
  { id: 'g_popcorn', cat: 'klasik', tier: 'Klasik', name: 'Patlamış Mısır', icon: '🍿', img: 'assets/gifts/popcorn.webp', cost: 30, popularity: 75, protection: 18, desc: 'Keyifli sohbet atıştırmalığı' },
  { id: 'g_broken_heart', cat: 'klasik', tier: 'Klasik', name: 'Kırık Kalp', icon: '💔', img: 'assets/gifts/broken_heart.webp', cost: 35, popularity: 85, protection: 20, desc: 'Duygusal kırık kalp gönderir' },
  { id: 'g_crystal_heart', cat: 'klasik', tier: 'Klasik', name: 'Kristal Kalp', icon: '💖', img: 'assets/gifts/crystal_heart.webp', cost: 50, popularity: 120, protection: 30, desc: 'Parlak pembe kristal kalp' },
  { id: 'g_star', cat: 'klasik', tier: 'Klasik', name: 'Altın Yıldız', icon: '⭐', img: 'assets/gifts/star.webp', cost: 80, popularity: 200, protection: 50, desc: 'Parlak altın yıldız enerjisi' },
  { id: 'g_love_letter', cat: 'klasik', tier: 'Klasik', name: 'Aşk Mektubu', icon: '💌', img: 'assets/gifts/love_letter.webp', cost: 100, popularity: 250, protection: 62, desc: 'Kanatlı romantik mektup' },
  { id: 'g_moon_star', cat: 'klasik', tier: 'Klasik', name: 'Ay & Yıldız', icon: '🌙', img: 'assets/gifts/moon_star.webp', cost: 120, popularity: 300, protection: 75, desc: 'Gece parlayan altın hilal' },

  /* Eğlence (140 - 380 Loby Gold) */
  { id: 'g_clapper', cat: 'eglence', tier: 'Eğlence', name: 'Klaket', icon: '🎬', img: 'assets/gifts/clapper.webp', cost: 140, popularity: 350, protection: 85, desc: 'Sahne senin, ışıklar açık!' },
  { id: 'g_megaphone', cat: 'eglence', tier: 'Eğlence', name: 'Megafon', icon: '📣', img: 'assets/gifts/megaphone.webp', cost: 160, popularity: 400, protection: 95, desc: 'Sesini tüm odaya duyur' },
  { id: 'g_headphones', cat: 'eglence', tier: 'Eğlence', name: 'Neon Kulaklık', icon: '🎧', img: 'assets/gifts/headphones.webp', cost: 180, popularity: 450, protection: 110, desc: 'Ritim & müzik enerjisi' },
  { id: 'g_panda', cat: 'eglence', tier: 'Eğlence', name: 'Kalpli Panda', icon: '🐼', img: 'assets/gifts/panda.webp', cost: 200, popularity: 520, protection: 130, desc: 'Sevimli mor kalpli panda' },
  { id: 'g_cute_cat', cat: 'eglence', tier: 'Eğlence', name: 'Tatlı Kedi', icon: '🐱', img: 'assets/gifts/cute_cat.webp', cost: 220, popularity: 560, protection: 140, desc: 'Kalp tutan şirin kedi' },
  { id: 'g_penguin', cat: 'eglence', tier: 'Eğlence', name: 'Yıldızlı Penguen', icon: '🐧', img: 'assets/gifts/penguin.webp', cost: 250, popularity: 620, protection: 160, desc: 'Altın yıldız tutan penguen' },
  { id: 'g_gift_box', cat: 'eglence', tier: 'Eğlence', name: 'Sürpriz Kutu', icon: '🎁', img: 'assets/gifts/gift_box.webp', cost: 280, popularity: 700, protection: 185, desc: 'Işıltılı mor hediye kutusu' },
  { id: 'g_cake', cat: 'eglence', tier: 'Eğlence', name: 'Kutlama Pastası', icon: '🎂', img: 'assets/gifts/cake.webp', cost: 300, popularity: 780, protection: 210, desc: 'Özel gün kutlama pastası' },
  { id: 'g_champagne', cat: 'eglence', tier: 'Eğlence', name: 'Kutlama Kadehi', icon: '🥂', img: 'assets/gifts/champagne.webp', cost: 350, popularity: 920, protection: 250, desc: 'Şerefe! Kutlama zamanı' },
  { id: 'g_bouquet', cat: 'eglence', tier: 'Eğlence', name: 'Gül Buketi', icon: '💐', img: 'assets/gifts/bouquet.webp', cost: 380, popularity: 980, protection: 265, desc: 'Kırmızı güllerden zarif buket' },

  /* Oyun (200 - 700 Loby Gold) */
  { id: 'g_gamepad', cat: 'oyun', tier: 'Oyun', name: 'Pro Kontrolcü', icon: '🎮', img: 'assets/gifts/gamepad.webp', cost: 200, popularity: 520, protection: 130, desc: 'Oyuncu ruhuna selam' },
  { id: 'g_lightning', cat: 'oyun', tier: 'Oyun', name: 'Altın Şimşek', icon: '⚡', img: 'assets/gifts/lightning.webp', cost: 260, popularity: 640, protection: 180, desc: 'Yüksek enerji yıldırım gücü' },
  { id: 'g_shield', cat: 'oyun', tier: 'Oyun', name: 'Yıldız Kalkanı', icon: '🛡️', img: 'assets/gifts/shield.webp', cost: 320, popularity: 720, protection: 420, desc: 'Ekstra koruma puanı bonusu' },
  { id: 'g_fire', cat: 'oyun', tier: 'Oyun', name: 'Ateş Alevi', icon: '🔥', img: 'assets/gifts/fire.webp', cost: 400, popularity: 1100, protection: 300, desc: 'Ortamı ısıtan güçlü alev' },
  { id: 'g_cool_cat', cat: 'oyun', tier: 'Oyun', name: 'Havalı Kedi', icon: '😎', img: 'assets/gifts/cool_cat.webp', cost: 500, popularity: 1350, protection: 360, desc: 'Gözlüklü patron kedi' },
  { id: 'g_hourglass', cat: 'oyun', tier: 'Oyun', name: 'Zaman Kum Saati', icon: '⏳', img: 'assets/gifts/hourglass.webp', cost: 600, popularity: 1680, protection: 450, desc: 'Değerli altın kum saati' },
  { id: 'g_coin_bag', cat: 'oyun', tier: 'Oyun', name: 'Altın Kesesi', icon: '💰', img: 'assets/gifts/coin_bag.webp', cost: 700, popularity: 2050, protection: 540, desc: 'Büyük ödül altın kesesi' },

  /* Lüks (800 - 1500 Loby Gold) */
  { id: 'g_mic', cat: 'luks', tier: 'Lüks', name: 'Taçlı Mikrofon', icon: '🎤', img: 'assets/gifts/mic.webp', cost: 800, popularity: 2300, protection: 600, desc: 'Sahnelerin yıldız mikrofonu' },
  { id: 'g_winged_heart', cat: 'luks', tier: 'Lüks', name: 'Kanatlı Kalp', icon: '💘', img: 'assets/gifts/winged_heart.webp', cost: 900, popularity: 2600, protection: 700, desc: 'Uçan parlak aşk kalbi' },
  { id: 'g_lock_heart', cat: 'luks', tier: 'Lüks', name: 'Kilitli Kalp', icon: '🔐', img: 'assets/gifts/lock_heart.webp', cost: 1000, popularity: 3000, protection: 800, desc: 'Taçlı kilitli aşk kalbi' },
  { id: 'g_wand', cat: 'luks', tier: 'Lüks', name: 'Sihirli Asa', icon: '🪄', img: 'assets/gifts/wand.webp', cost: 1100, popularity: 3400, protection: 900, desc: 'Işıltılı dilek asası' },
  { id: 'g_tiara', cat: 'luks', tier: 'Lüks', name: 'Prenses Tacı', icon: '👸', img: 'assets/gifts/tiara.webp', cost: 1200, popularity: 3800, protection: 1050, desc: 'Zarif mücevherli tiara' },
  { id: 'g_crown', cat: 'luks', tier: 'Lüks', name: 'Kraliyet Tacı', icon: '👑', img: 'assets/gifts/crown.webp', cost: 1500, popularity: 4800, protection: 1400, desc: 'Altın kraliyet kutlama tacı' },

  /* Efsanevi (1800 - 5000 Loby Gold) */
  { id: 'g_potion', cat: 'efsanevi', tier: 'Efsanevi', name: 'Yıldız İksiri', icon: '🧪', img: 'assets/gifts/potion.webp', cost: 1800, popularity: 5800, protection: 1750, desc: 'Büyülü galaksi yıldız iksiri' },
  { id: 'g_unicorn', cat: 'efsanevi', tier: 'Efsanevi', name: 'Tek Boynuzlu At', icon: '🦄', img: 'assets/gifts/unicorn.webp', cost: 2500, popularity: 8200, protection: 2500, desc: 'Nadir gökkuşağı unicorn' },
  { id: 'g_diamond', cat: 'efsanevi', tier: 'Efsanevi', name: 'Mor Elmas', icon: '💎', img: 'assets/gifts/diamond.webp', cost: 3500, popularity: 12000, protection: 3600, desc: 'Saf parıltılı efsane elmas' },
  { id: 'g_rocket', cat: 'efsanevi', tier: 'Efsanevi', name: 'Kuantum Roket', icon: '🚀', img: 'assets/gifts/rocket.webp', cost: 5000, popularity: 18000, protection: 5500, desc: 'Uzaya fırlatma efekti' }
];

window.VEXONA_STORE_ITEMS = [
  { id: 'it_hair_long', slot: 'hairStyle', value: 'long', name: 'Siber Uzun Saç', category: 'Saç', cost: 250, icon: '💇' },
  { id: 'it_hair_curl', slot: 'hairStyle', value: 'curl', name: 'Galaksi Bukle', category: 'Saç', cost: 200, icon: '🌀' },
  { id: 'it_hair_pony', slot: 'hairStyle', value: 'ponytail', name: 'Yüksek At Kuyruğu', category: 'Saç', cost: 280, icon: '🎀' },
  { id: 'it_hair_mohawk', slot: 'hairStyle', value: 'mohawk', name: 'Siber Mohawk', category: 'Saç', cost: 340, icon: '⚡' },
  { id: 'it_hair_wave', slot: 'hairStyle', value: 'wave', name: 'Okyanus Dalga', category: 'Saç', cost: 300, icon: '🌊' },
  { id: 'it_hat_crown', slot: 'hat', value: 'crown', name: 'Altın Taç', category: 'Şapka', cost: 600, icon: '👑' },
  { id: 'it_hat_cap', slot: 'hat', value: 'cap', name: 'Neon Kep', category: 'Şapka', cost: 180, icon: '🧢' },
  { id: 'it_hat_halo', slot: 'hat', value: 'halo', name: 'Astral Hale', category: 'Şapka', cost: 520, icon: '😇' },
  { id: 'it_acc_visor', slot: 'accessory', value: 'visor', name: 'Holo Vizör', category: 'Aksesuar', cost: 350, icon: '🥽' },
  { id: 'it_acc_headset', slot: 'accessory', value: 'headset', name: 'Pro Kulaklık', category: 'Aksesuar', cost: 320, icon: '🎧' },
  { id: 'it_wing_cyber', slot: 'wings', value: 'cyber', name: 'Siber Kanat', category: 'Kanat', cost: 900, icon: '🪽' },
  { id: 'it_wing_astral', slot: 'wings', value: 'astral', name: 'Astral Kanat', category: 'Kanat', cost: 1200, icon: '🦋' },
  { id: 'it_aura_neon', slot: 'aura', value: 'neon', name: 'Neon Halka Efekti', category: 'Efekt', cost: 500, icon: '💠' },
  { id: 'it_aura_solar', slot: 'aura', value: 'solar', name: 'Güneş Aurası', category: 'Efekt', cost: 750, icon: '☀️' },
  { id: 'it_frame_gold', slot: 'frame', value: 'gold', name: 'Altın Profil Çerçevesi', category: 'Çerçeve', cost: 450, icon: '🟡' },
  { id: 'it_frame_rose', slot: 'frame', value: 'rose', name: 'Plazma Çerçeve', category: 'Çerçeve', cost: 400, icon: '🌸' },
  { id: 'it_frame_cyber', slot: 'frame', value: 'cyber', name: 'Siber Çerçeve', category: 'Çerçeve', cost: 480, icon: '🔷' },
  { id: 'it_frame_aurora', slot: 'frame', value: 'aurora', name: 'Aurora Çerçeve', category: 'Çerçeve', cost: 620, icon: '🌌' },
  { id: 'it_frame_diamond', slot: 'frame', value: 'diamond', name: 'Elmas Çerçeve', category: 'Çerçeve', cost: 950, icon: '💎' }
];

window.VEXONA_BADGES = [
  { id: 'b_vip', label: 'VIP Rozeti', customIcon: 'vip', desc: 'VIP üyelere özel VIP rozeti' },
  { id: 'b_founder', label: '🏆 Kurucu Üye', desc: 'İlk nesil LOBIYOGO üyesi' },
  { id: 'b_voice', label: '🎙️ Ses Yıldızı', desc: 'Sesli odalarda aktif konuşmacı' },
  { id: 'b_streak7', label: '⚡ 7 Gün Seri', desc: '7 gün üst üste giriş serisi' },
  { id: 'b_wheel', label: '🎡 Şanslı Oyuncu', desc: 'Günlük şans çarkını çevir' },
  { id: 'b_social', label: '💬 Sosyal Kelebek', desc: 'Gönderilere tepki veya anket oyu ver' },
  { id: 'b_style', label: '🎨 Stil İkonu', desc: 'Avatarını atölyede özelleştir' },
  { id: 'b_promised', label: 'Sözlü Rozeti', customIcon: 'promised', desc: 'Karşılıklı 4.000 Aura sonrası söz teklifinin kabulüyle kazanılır' },
  { id: 'b_engaged', label: 'Nişanlı Rozeti', customIcon: 'engaged', desc: 'İki tarafın da nişan aşamasını onaylamasıyla kazanılır' },
  { id: 'b_married', label: 'Evli Rozeti', customIcon: 'married', desc: 'Karşılıklı 5.000 Aura ve yüzük ile evlilik kabulüyle kazanılır' }
];

window.VEXONA_PROFILE_TRACKS = [
  { id: 'lofi_night', name: 'Gece Lo-Fi Beats', artist: 'LOBIYOGO Radio', icon: '🌙' },
  { id: 'cyber_wave', name: 'Neon Synthwave', artist: 'Aether FM', icon: '🌌' },
  { id: 'chill_rain', name: 'Yağmurlu Çatı', artist: 'Soft Pulse', icon: '🌧️' },
  { id: 'hype_arena', name: 'Arena Rise', artist: 'Bass Core', icon: '🔥' }
];

window.VEXONA_ROOM_EFFECTS = [
  { id: 'none', name: 'Yok', icon: '⚪' },
  { id: 'neon', name: 'Neon', icon: '💜' },
  { id: 'aurora', name: 'Aurora', icon: '🌌' },
  { id: 'party', name: 'Parti', icon: '🎉' },
  { id: 'galaxy', name: 'Galaksi', icon: '🪐' }
];

window.VEXONA_WHEEL_PRIZES = [
  { label: '+50 Loby Gold', orbs: 50, color: '#6366f1' },
  { label: '+150 Loby Gold', orbs: 150, color: '#06b6d4' },
  { label: '+100 Loby Gold', orbs: 100, color: '#a855f7' },
  { label: '+500 Loby Gold', orbs: 500, color: '#f59e0b' },
  { label: '+75 Loby Gold', orbs: 75, color: '#ec4899' },
  { label: '+250 Loby Gold', orbs: 250, color: '#10b981' },
  { label: '+120 Loby Gold', orbs: 120, color: '#3b82f6' },
  { label: '+300 Loby Gold', orbs: 300, color: '#f43f5e' }
];

window.VEXONA_STREAK_REWARDS = [100, 125, 150, 175, 225, 300, 500];

window.VEXONA_INITIAL_STATE = {
  authenticated: true,
  activeTab: 'discover',
  discoverFilter: 'daily', // daily | weekly | gifted
  storeTab: 'gifts', // orbs | gifts | avatar | vip
  profileSubTab: 'overview', // overview | avatar | gifts | badges | wallet
  adminTab: 'overview',
  dailyClaimedDate: null,
  luckyWheelLastDate: null,
  loginStreak: 3,
  currentUserId: 'u_me',
  muted: false,
  blockedUsers: [],
  auditLogs: [
    { id: 'al1', time: '22:02', text: 'Sistem hazır. Gerçek zamanlı oda senkronizasyonu aktif.' },
    { id: 'al2', time: '21:48', text: 'Oda #rm_1 — Moderatör @ZeynepK atandı.' }
  ],
  reports: [
    { id: 'rep1', target: '@KaanX', reason: 'Spam mesaj', status: 'İnceleniyor', date: 'Bugün 20:15' }
  ],
  transactions: [
    { id: 'tx1', title: 'Hoş Geldin Bonusu', amount: +2500, time: 'Bugün 18:00', type: 'reward' },
    { id: 'tx2', title: 'Neon Kıvılcım Hediyesi', amount: -50, time: 'Bugün 20:30', type: 'spend' }
  ],
  users: [
    {
      id: 'u_me', profileId: 'VX-100101', name: 'KuzeyNova', username: '@kuzeynova', role: 'user', gender: 'male',
      bio: 'Strateji, gece sohbetleri ve sesli turnuvalar 🚀',
      profileTrack: 'lofi_night',
      level: 14, popularity: 12450, protection: 3200, giftsReceived: 48,
      orbs: 2450, vip: false, followers: 1280, following: 194,
      online: true, frame: 'neon',
      photoUrl: '',
      blogPosts: [
        {
          id: 'bl_seed1',
          text: 'LOBIYOGO günlüğümü açtım! Buradan favori anlarımı ve fotoğraflarımı tarihleriyle paylaşacağım ✨',
          photoUrl: '',
          date: '26 Aralık 2026 • 04:50'
        }
      ],
      avatarConfig: {
        skin: '#f1c29b', hairColor: '#6d28d9', hairStyle: 'spiky',
        eyeColor: '#22d3ee', topColor: '#4f46e5', bottomColor: '#1e293b',
        shoeColor: '#22d3ee', accessory: 'headset', hat: 'none', wings: 'none', aura: 'neon', pose: 'wave', outfitStyle: 'cyber'
      },
      inventory: ['it_acc_headset', 'it_aura_neon', 'it_hat_cap'],
      badges: ['🏆 Kurucu Üye', '🎙️ Ses Yıldızı', '⚡ 7 Gün Seri'],
      giftCollection: { g_rose: 18, g_crystal_heart: 9, g_star: 4, g_crown: 2 },
      followingIds: ['u_zeynep', 'u_emir']
    },
    {
      id: 'u_zeynep', profileId: 'VX-100102', name: 'ZeynepK', username: '@zeynepk', role: 'mod', gender: 'female',
      bio: 'Music & Chill ev sahibi | Lo-Fi küratörü 🎧',
      profileTrack: 'chill_rain',
      level: 28, popularity: 48920, protection: 14500, giftsReceived: 312,
      online: true, frame: 'gold',
      avatarConfig: {
        skin: '#f6d2b6', hairColor: '#ec4899', hairStyle: 'long',
        eyeColor: '#a855f7', topColor: '#be185d', bottomColor: '#1e1b4b',
        shoeColor: '#f472b6', accessory: 'glasses', hat: 'none', wings: 'astral', aura: 'solar', pose: 'idle', outfitStyle: 'royal'
      }
    },
    {
      id: 'u_emir', profileId: 'VX-100103', name: 'EmirPulse', username: '@emirpulse', role: 'user', gender: 'male',
      bio: 'Battle Arena kaptanı • Her akşam 22:00 turnuva',
      profileTrack: 'hype_arena',
      level: 24, popularity: 39100, protection: 9800, giftsReceived: 244,
      online: true, frame: 'violet',
      avatarConfig: {
        skin: '#e5b288', hairColor: '#0ea5e9', hairStyle: 'spiky',
        eyeColor: '#fbbf24', topColor: '#0f172a', bottomColor: '#334155',
        shoeColor: '#22d3ee', accessory: 'visor', hat: 'cap', wings: 'cyber', aura: 'neon', pose: 'hero', outfitStyle: 'sport'
      }
    },
    {
      id: 'u_mira', profileId: 'VX-100104', name: 'MiraLux', username: '@miralux', role: 'user', gender: 'female',
      bio: 'Fantasy Kingdom RP & hikâye anlatıcısı ✨',
      profileTrack: 'cyber_wave',
      level: 31, popularity: 54200, protection: 18900, giftsReceived: 405,
      online: true, frame: 'rose',
      avatarConfig: {
        skin: '#fae0cb', hairColor: '#f59e0b', hairStyle: 'curl',
        eyeColor: '#10b981', topColor: '#7c3aed', bottomColor: '#312e81',
        shoeColor: '#fbbf24', accessory: 'none', hat: 'crown', wings: 'astral', aura: 'solar', pose: 'wave', outfitStyle: 'royal'
      }
    },
    {
      id: 'u_arden', profileId: 'VX-100105', name: 'ArdenZero', username: '@ardenzero', role: 'user', gender: 'male',
      bio: 'Tactical Zone stratejisti • Takım arıyorum',
      level: 19, popularity: 21340, protection: 5100, giftsReceived: 98,
      online: false, frame: 'neon',
      avatarConfig: {
        skin: '#d9a074', hairColor: '#1e293b', hairStyle: 'spiky',
        eyeColor: '#38bdf8', topColor: '#0f766e', bottomColor: '#0f172a',
        shoeColor: '#2dd4bf', accessory: 'visor', hat: 'none', wings: 'none', aura: 'void', pose: 'hero', outfitStyle: 'cyber'
      }
    },
    {
      id: 'u_selin', profileId: 'VX-100106', name: 'SelinEcho', username: '@selinecho', role: 'user', gender: 'female',
      bio: 'Creator Arena içerik üreticisi & yayıncı',
      level: 22, popularity: 33400, protection: 8600, giftsReceived: 189,
      online: true, frame: 'violet',
      avatarConfig: {
        skin: '#f2c7a5', hairColor: '#8b5cf6', hairStyle: 'bob',
        eyeColor: '#ec4899', topColor: '#4338ca', bottomColor: '#1e1b4b',
        shoeColor: '#a855f7', accessory: 'headset', hat: 'beanie', wings: 'none', aura: 'neon', pose: 'idle', outfitStyle: 'solid'
      }
    }
  ],
  rooms: [
    {
      id: 'rm_1', roomCode: 'BR-8K29X5', name: 'Battle Royale Squad Odası', desc: 'Duo/Squad kur, son hayatta kalan takım ol!',
      categoryId: 'battle_royale', cover: 'assets/cat_battle_royale.jpg',
      ownerId: 'u_emir', modIds: ['u_selin'], maxUsers: 10, isPrivate: false,
      password: '', autoMatch: true, locked: false, isNew: false,
      lockedSeats: [9], effect: 'neon', audienceIds: ['u_zeynep', 'u_mira'],
      rules: 'Saygılı iletişim, spam yasak, mikrofona sıra ile katıl.',
      seats: [
        { userId: 'u_emir', micOn: true, speaking: true, muted: false },
        { userId: 'u_selin', micOn: true, speaking: false, muted: false },
        { userId: 'u_arden', micOn: false, speaking: false, muted: false },
        null, null, null, null, null, null, null
      ],
      messages: [
        { id: 'm1', type: 'system', text: 'Odaya hoş geldin! Boş bir koltuğa tıklayarak katılabilirsin.' },
        { id: 'm2', author: 'EmirPulse', text: 'Paraşüt atlayışına hazır mısınız? Duo/Squad arayan gelsin!' },
        { id: 'm3', author: 'SelinEcho', text: 'Birazdan yeni turnuva duyurusu yapacağım!' }
      ]
    },
    {
      id: 'rm_2', roomCode: 'MO-4P72N9', name: 'MOBA Arena 5v5 Dereceli', desc: 'Koridor stratejisi ve takım savaşı odası.',
      categoryId: 'moba_arena', cover: 'assets/cat_moba_arena.jpg',
      ownerId: 'u_mira', modIds: [], maxUsers: 10, isPrivate: false,
      password: '', autoMatch: true, locked: false, isNew: true,
      rules: 'Yalnızca +18 takım oyunu, mikrofon zorunlu değil.',
      seats: [
        { userId: 'u_mira', micOn: true, speaking: true, muted: false },
        { userId: 'u_zeynep', micOn: true, speaking: false, muted: false },
        null, null, null, null, null, null, null, null
      ],
      messages: [
        { id: 'm4', type: 'system', text: 'Otomatik eşleşme açık — 8 boş koltuk var.' },
        { id: 'm5', author: 'MiraLux', text: 'Orta koridor ve destek oyuncusu arıyoruz ⚔️' }
      ]
    },
    {
      id: 'rm_3', roomCode: 'IH-6R31M4', name: 'Köylü Vampir Gecesi', desc: 'Kim hain, kim masum? Sesli tartışma ve oylama!',
      categoryId: 'goose_deduction', cover: 'assets/cat_goose_deduction.jpg',
      ownerId: 'u_zeynep', modIds: [], maxUsers: 10, isPrivate: false,
      password: '', autoMatch: true, locked: false, isNew: true,
      rules: 'Tartışma sırasında söz kesmeyin, eğlence amaçlı oynayın.',
      seats: [
        { userId: 'u_zeynep', micOn: true, speaking: true, muted: false },
        null, null, null, null, null, null, null, null, null
      ],
      messages: [
        { id: 'm6', type: 'system', text: 'Yeni el başlıyor! Herkes görevlerine dağılsın.' }
      ]
    },
    {
      id: 'rm_4', roomCode: 'FT-9T54W2', name: 'Gece Futbol Sohbeti', desc: 'Maç analizleri, transfer söylentileri ve taraftar muhabbeti.',
      categoryId: 'chess', cover: 'assets/cat_futbol.jpg',
      ownerId: 'u_arden', modIds: [], maxUsers: 10, isPrivate: false,
      password: '', autoMatch: false, locked: false, isNew: false,
      rules: 'Saygılı taraftar sohbeti, küfür ve hakaret yasaktır.',
      seats: [
        { userId: 'u_arden', micOn: true, speaking: false, muted: false },
        { userId: 'u_emir', micOn: false, speaking: false, muted: false },
        null, null, null, null, null, null, null, null
      ],
      messages: [
        { id: 'm7', type: 'system', text: 'Futbol Sohbeti odasına hoş geldiniz!' }
      ]
    },
    {
      id: 'rm_5', roomCode: 'AR-7D83V6', name: '5vs5 Arena Kapışma Odası', desc: 'Takımını kur, 5v5 eğlenceli arena maçına katıl!',
      categoryId: 'brawl_5v5', cover: 'assets/cat_brawl_5v5.jpg',
      ownerId: 'u_selin', modIds: [], maxUsers: 10, isPrivate: false,
      password: '', autoMatch: true, locked: false, isNew: true,
      rules: 'Saygılı iletişim, takım oyununa uy.',
      seats: [
        { userId: 'u_selin', micOn: true, speaking: true, muted: false },
        { userId: 'u_emir', micOn: true, speaking: false, muted: false },
        null, null, null, null, null, null, null, null
      ],
      messages: [
        { id: 'm8', type: 'system', text: '5vs5 Arena odasına hoş geldiniz! Takım arkadaşı arayanlar katılsın.' }
      ]
    },
    {
      id: 'rm_6', roomCode: 'OK-5C61Q8', name: 'Okey Muhabbet Masası', desc: 'Çayını kap gel, keyifli okey sohbetine katıl!',
      categoryId: 'okey', cover: 'assets/cat_okey.jpg',
      ownerId: 'u_emir', modIds: [], maxUsers: 10, isPrivate: false,
      password: '', autoMatch: true, locked: false, isNew: true,
      rules: 'Saygılı iletişim, keyifli muhabbet.',
      seats: [
        { userId: 'u_emir', micOn: true, speaking: true, muted: false },
        { userId: 'u_selin', micOn: true, speaking: false, muted: false },
        null, null, null, null, null, null, null, null
      ],
      messages: [
        { id: 'm9', type: 'system', text: 'Okey Muhabbet Masası odasına hoş geldiniz! Taşlar dizildi, çaylar hazır.' }
      ]
    }
  ],
  posts: [
    {
      id: 'p1', userId: 'u_emir', time: '14 dk önce',
      text: 'Yeni sezon turnuvasında ilk 3’e giren kadromuzla akşam 22:00’de Battle Arena odasındayız. Katılmak isteyenler yoruma yazsın!',
      img: 'assets/battle_arena.jpg',
      likes: 184, liked: false, saved: false,
      reactions: { '🔥': 24, '👏': 12, '💜': 9 }, myReactions: [],
      comments: [
        { author: 'ArdenZero', text: 'Yedek kadro için hazırım!' }
      ]
    },
    {
      id: 'p_poll', userId: 'u_selin', time: '32 dk önce',
      text: 'Bu cuma akşamı hangi topluluk etkinliğini yapalım? Oy ver 👇',
      img: '',
      likes: 92, liked: false, saved: false,
      reactions: { '🔥': 14, '😂': 5, '💜': 18 }, myReactions: [],
      poll: {
        question: 'Cuma gecesi etkinliği',
        options: [
          { label: '🎧 Gece Lo-Fi & Sohbet', votes: 38 },
          { label: '⚔️ Battle Arena Turnuva', votes: 54 },
          { label: '👑 Astral Krallık RP', votes: 21 }
        ],
        myVote: null
      },
      comments: [
        { author: 'MiraLux', text: 'RP gecesi harika olur!' }
      ]
    },
    {
      id: 'p2', userId: 'u_zeynep', time: '1 saat önce',
      text: 'Lo-Fi çatı katı temalı odamızda yeni Aurora hediye animasyonu inanılmaz görünüyor 🌌',
      img: 'assets/music_chill.jpg',
      likes: 342, liked: true, saved: true,
      reactions: { '💜': 41, '🔥': 19, '😮': 7 }, myReactions: ['💜'],
      comments: [
        { author: 'MiraLux', text: 'Atmosfer şahane, az sonra geliyorum!' }
      ]
    },
    {
      id: 'p3', userId: 'u_mira', time: '3 saat önce',
      text: 'Bu haftaki Fantasy Kingdom rol yapma etkinliğinde en iyi karakter tasarımına 1.000 Loby Gold ödül var.',
      img: 'assets/fantasy_kingdom.jpg',
      likes: 276, liked: false, saved: false,
      reactions: { '👏': 16, '🔥': 11 }, myReactions: [],
      comments: []
    }
  ],
  conversations: [
    {
      id: 'c_zeynep', userId: 'u_zeynep', unread: 2, request: false,
      messages: [
        { id: 'dm1', from: 'them', text: 'Selam! Bu akşamki Music & Chill odasına bekleriz 🎧', time: '21:10' },
        { id: 'dm2', from: 'me', text: 'Kesinlikle uğrayacağım, harika görünüyor!', time: '21:12' },
        { id: 'dm3', from: 'them', type: 'voice', duration: '0:07', text: 'Sesli mesaj (0:07)', time: '21:13' },
        { id: 'dm4', from: 'them', text: 'Moderatör yetkisi de verebilirim istersen ✨', time: '21:14', read: true }
      ]
    },
    {
      id: 'c_emir', userId: 'u_emir', unread: 1, request: false,
      messages: [
        { from: 'them', text: 'Squad tamamlanmak üzere, 1 kişi eksiğiz!', time: '20:45' }
      ]
    },
    {
      id: 'c_arden', userId: 'u_arden', unread: 1, request: true,
      messages: [
        { from: 'them', text: 'Merhaba, Tactical Zone turnuvası için takımına katılabilir miyim?', time: '19:30' }
      ]
    }
  ],
  quests: [
    { id: 'q1', title: 'Günlük Giriş Yap', reward: 150, progress: 1, target: 1, claimed: false, icon: '📅' },
    { id: 'q2', title: 'Bir Sesli Odaya Katıl', reward: 200, progress: 0, target: 1, claimed: false, icon: '🎙️' },
    { id: 'q3', title: 'Arkadaşına Hediye Gönder', reward: 250, progress: 0, target: 1, claimed: false, icon: '🎁' },
    { id: 'q4', title: 'Avatarını Kişiselleştir', reward: 180, progress: 0, target: 1, claimed: false, icon: '🧑‍🎤' },
    { id: 'q5', title: 'Sosyal Akışta Gönderi Paylaş', reward: 220, progress: 0, target: 1, claimed: false, icon: '✍️' }
  ],
  exchangeListings: [
    {
      id: 'ex1', title: 'Battle Royale — Sezon 4 Dolu Hesap',
      gameId: 'battle_royale', category: 'Battle Royale', sellerId: 'u_emir',
      img: 'assets/cat_battle_royale.jpg',
      images: ['assets/cat_battle_royale.jpg', 'assets/battle_arena.jpg', 'assets/tactical_zone.jpg', 'assets/survival_world.jpg'],
      hashtags: ['battleroyale', 'hesapsatilik', 'sezon4', 'nadirskinler'],
      packageId: 'pkg_7d', durationHours: 168, featured: true, views: 42,
      status: 'active', fav: false,
      publishedAtMs: Date.now() - 2 * 60 * 60 * 1000,
      expiresAtMs: Date.now() + 166 * 60 * 60 * 1000,
      desc: 'Sezon 4 koleksiyonluk kostümler, nadir silah kaplamaları ve yüksek seviye profil. İlgilenenler DM üzerinden iletişime geçebilir.'
    },
    {
      id: 'ex2', title: '5vs5 Arena — Yüksek Lig Hesap',
      gameId: '5vs5', category: '5vs5', sellerId: 'u_mira',
      img: 'assets/cat_moba_arena.jpg',
      images: ['assets/cat_moba_arena.jpg', 'assets/moba_universe.jpg'],
      hashtags: ['5vs5', 'yukseklig', 'koleksiyon'],
      packageId: 'pkg_48h', durationHours: 48, featured: false, views: 19,
      status: 'active', fav: true,
      publishedAtMs: Date.now() - 5 * 60 * 60 * 1000,
      expiresAtMs: Date.now() + 43 * 60 * 60 * 1000,
      desc: 'Tüm kahramanların çoğu açık, özel kostüm setleri mevcut. Detaylar için DM’den ulaşabilirsiniz. LOBIYOGO yalnızca ilan panosu hizmeti sunar.'
    },
    {
      id: 'ex3', title: 'Futbol — Koleksiyonluk Kadro Hesabı',
      gameId: 'futbol', category: 'Futbol', sellerId: 'u_arden',
      img: 'assets/cat_futbol.jpg',
      images: ['assets/cat_futbol.jpg'],
      hashtags: ['futbol', 'koleksiyonluk', 'kadro'],
      packageId: 'pkg_24h', durationHours: 24, featured: false, views: 11,
      status: 'active', fav: false,
      publishedAtMs: Date.now() - 1 * 60 * 60 * 1000,
      expiresAtMs: Date.now() + 23 * 60 * 60 * 1000,
      desc: 'Koleksiyonluk oyuncu kartları ve özel formalar bulunan hesap. Bilgi almak için satıcıya DM gönderebilirsiniz.'
    }
  ]
};
