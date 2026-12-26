/* Seed Data & Persistent State Store for VEXONA MVP */

window.VEXONA_CATEGORIES = [
  { id: 'battle_arena', name: 'Battle Arena', sub: 'Rekabetçi Battle Royale', emoji: '⚔️', img: 'assets/battle_arena.jpg', activeRooms: 142, layout: 'span-2', color: '#8b5cf6' },
  { id: 'moba_universe', name: 'MOBA Universe', sub: 'Strateji & Takım Savaşları', emoji: '🌌', img: 'assets/moba_universe.jpg', activeRooms: 98, layout: 'tall', color: '#3b82f6' },
  { id: 'tactical_zone', name: 'Tactical Zone', sub: 'Taktiksel Operasyon', emoji: '🎯', img: 'assets/tactical_zone.jpg', activeRooms: 76, layout: '', color: '#06b6d4' },
  { id: 'fantasy_kingdom', name: 'Fantasy Kingdom', sub: 'Fantastik & Rol Yapma', emoji: '👑', img: 'assets/fantasy_kingdom.jpg', activeRooms: 64, layout: '', color: '#a855f7' },
  { id: 'survival_world', name: 'Survival World', sub: 'Hayatta Kalma & Macera', emoji: '🏕️', img: 'assets/survival_world.jpg', activeRooms: 53, layout: '', color: '#10b981' },
  { id: 'racing_club', name: 'Racing Club', sub: 'Hız & Gece Sürüşü', emoji: '🏎️', img: 'assets/racing_club.jpg', activeRooms: 41, layout: '', color: '#f59e0b' },
  { id: 'music_chill', name: 'Music & Chill', sub: 'Lo-Fi & Rahat Sohbet', emoji: '🎧', img: 'assets/music_chill.jpg', activeRooms: 118, layout: 'span-2', color: '#ec4899' },
  { id: 'casual_lounge', name: 'Casual Lounge', sub: 'Günlük Eğlence', emoji: '☕', img: 'assets/casual_lounge.jpg', activeRooms: 89, layout: '', color: '#22d3ee' },
  { id: 'mystery_club', name: 'Mystery Club', sub: 'Gizem & Keşif', emoji: '🔮', img: 'assets/mystery_club.jpg', activeRooms: 34, layout: '', color: '#6366f1' },
  { id: 'creator_arena', name: 'Creator Arena', sub: 'İçerik Üreticileri', emoji: '🎙️', img: 'assets/creator_arena.jpg', activeRooms: 47, layout: 'span-2', color: '#f43f5e' }
];

window.VEXONA_ORB_PACKS = [
  { id: 'pack_start', name: 'Başlangıç Paketi', orbs: 500, bonus: '+50 Bonus', price: '₺49,99', tag: '' },
  { id: 'pack_popular', name: 'Popüler Paket', orbs: 1200, bonus: '+200 Bonus', price: '₺99,99', tag: 'En Popüler' },
  { id: 'pack_premium', name: 'Premium Paket', orbs: 3000, bonus: '+650 Bonus', price: '₺229,99', tag: 'Avantajlı' },
  { id: 'pack_vip', name: 'VIP Paket', orbs: 7500, bonus: '+2000 Bonus', price: '₺499,99', tag: 'VIP' },
  { id: 'pack_event', name: 'Özel Etkinlik', orbs: 15000, bonus: '+5000 Bonus', price: '₺899,99', tag: 'Sınırlı' }
];

window.VEXONA_GIFTS = [
  { id: 'g_spark', name: 'Neon Kıvılcım', icon: '✨', cost: 50, popularity: 120, protection: 30, desc: 'Odaya mavi-mor ışık saçar' },
  { id: 'g_comet', name: 'Yıldız Kuyruğu', icon: '☄️', cost: 150, popularity: 380, protection: 90, desc: 'Kayan yıldız efekti başlatır' },
  { id: 'g_phoenix', name: 'Aether Anka', icon: '🔥', cost: 400, popularity: 1100, protection: 300, desc: 'Altın alev patlaması' },
  { id: 'g_crown', name: 'Kristal Taç', icon: '👑', cost: 800, popularity: 2400, protection: 650, desc: 'Kraliyet kutlama animasyonu' },
  { id: 'g_galaxy', name: 'Vexona Galaksisi', icon: '🪐', cost: 1500, popularity: 5000, protection: 1500, desc: 'Efsanevi galaksi geçişi' },
  { id: 'g_aurora', name: 'Kutup Işıkları', icon: '🌌', cost: 250, popularity: 620, protection: 180, desc: 'Sezonluk aurora dalgası' }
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
  { id: 'b_founder', label: '🏆 Kurucu Üye', desc: 'İlk nesil VEXONA üyesi' },
  { id: 'b_voice', label: '🎙️ Ses Yıldızı', desc: 'Sesli odalarda aktif konuşmacı' },
  { id: 'b_streak7', label: '⚡ 7 Gün Seri', desc: '7 gün üst üste giriş serisi' },
  { id: 'b_wheel', label: '🎡 Şanslı Oyuncu', desc: 'Günlük şans çarkını çevir' },
  { id: 'b_social', label: '💬 Sosyal Kelebek', desc: 'Gönderilere tepki veya anket oyu ver' },
  { id: 'b_style', label: '🎨 Stil İkonu', desc: 'Avatarını atölyede özelleştir' }
];

window.VEXONA_PROFILE_TRACKS = [
  { id: 'lofi_night', name: 'Gece Lo-Fi Beats', artist: 'VEXONA Radio', icon: '🌙' },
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
  { label: '+50 Orb', orbs: 50, color: '#6366f1' },
  { label: '+150 Orb', orbs: 150, color: '#06b6d4' },
  { label: '+100 Orb', orbs: 100, color: '#a855f7' },
  { label: '+500 Orb', orbs: 500, color: '#f59e0b' },
  { label: '+75 Orb', orbs: 75, color: '#ec4899' },
  { label: '+250 Orb', orbs: 250, color: '#10b981' },
  { label: '+120 Orb', orbs: 120, color: '#3b82f6' },
  { label: '+300 Orb', orbs: 300, color: '#f43f5e' }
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
  stories: [
    { id: 'st1', userId: 'u_zeynep', text: 'Gece Lo-Fi odası başladı, kulaklıkları takın! 🎧', color: '#7c3aed', time: '12 dk önce', seen: false },
    { id: 'st2', userId: 'u_emir', text: 'Squad turnuvasına 2 kişi kaldı ⚔️', color: '#0ea5e9', time: '34 dk önce', seen: false },
    { id: 'st3', userId: 'u_mira', text: 'Yeni Aurora hediyesi çok iyi görünüyor ✨', color: '#ec4899', time: '1 sa önce', seen: false },
    { id: 'st4', userId: 'u_selin', text: 'Birazdan sürpriz çekiliş yayını var! 🎁', color: '#10b981', time: '2 sa önce', seen: true }
  ],
  users: [
    {
      id: 'u_me', name: 'KuzeyNova', username: '@kuzeynova', role: 'user',
      bio: 'Strateji, gece sohbetleri ve sesli turnuvalar 🚀',
      statusQuote: 'Bu akşam yeni oda açıyoruz ✨',
      profileTrack: 'lofi_night',
      level: 14, popularity: 12450, protection: 3200, giftsReceived: 48,
      orbs: 2450, vip: false, followers: 1280, following: 194,
      online: true, frame: 'neon',
      avatarConfig: {
        skin: '#f1c29b', hairColor: '#6d28d9', hairStyle: 'spiky',
        eyeColor: '#22d3ee', topColor: '#4f46e5', bottomColor: '#1e293b',
        shoeColor: '#22d3ee', accessory: 'headset', hat: 'none', wings: 'none', aura: 'neon', pose: 'wave', outfitStyle: 'cyber'
      },
      inventory: ['it_acc_headset', 'it_aura_neon', 'it_hat_cap'],
      badges: ['🏆 Kurucu Üye', '🎙️ Ses Yıldızı', '⚡ 7 Gün Seri'],
      giftCollection: { g_spark: 18, g_comet: 9, g_aurora: 4, g_phoenix: 2 },
      followingIds: ['u_zeynep', 'u_emir']
    },
    {
      id: 'u_zeynep', name: 'ZeynepK', username: '@zeynepk', role: 'mod',
      bio: 'Music & Chill ev sahibi | Lo-Fi küratörü 🎧',
      statusQuote: 'Gece yayındayım 🌙',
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
      id: 'u_emir', name: 'EmirPulse', username: '@emirpulse', role: 'user',
      bio: 'Battle Arena kaptanı • Her akşam 22:00 turnuva',
      statusQuote: 'Turnuva kadrosu toplanıyor 🔥',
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
      id: 'u_mira', name: 'MiraLux', username: '@miralux', role: 'user',
      bio: 'Fantasy Kingdom RP & hikâye anlatıcısı ✨',
      statusQuote: 'Kutup kulesi bölümü başladı 👑',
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
      id: 'u_arden', name: 'ArdenZero', username: '@ardenzero', role: 'user',
      bio: 'Tactical Zone stratejisti • Takım arıyorum',
      statusQuote: 'Antrenmandayım 🎯',
      level: 19, popularity: 21340, protection: 5100, giftsReceived: 98,
      online: false, frame: 'neon',
      avatarConfig: {
        skin: '#d9a074', hairColor: '#1e293b', hairStyle: 'spiky',
        eyeColor: '#38bdf8', topColor: '#0f766e', bottomColor: '#0f172a',
        shoeColor: '#2dd4bf', accessory: 'visor', hat: 'none', wings: 'none', aura: 'void', pose: 'hero', outfitStyle: 'cyber'
      }
    },
    {
      id: 'u_selin', name: 'SelinEcho', username: '@selinecho', role: 'user',
      bio: 'Creator Arena içerik üreticisi & yayıncı',
      statusQuote: 'Yeni içerik yolda 🎙️',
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
      id: 'rm_1', name: 'Gece Lo-Fi & Sohbet', desc: 'Kulaklığını tak, günün yorgunluğunu at.',
      categoryId: 'music_chill', cover: 'assets/music_chill.jpg',
      ownerId: 'u_zeynep', modIds: ['u_selin'], maxUsers: 8, isPrivate: false,
      password: '', autoMatch: true, locked: false, isNew: false,
      lockedSeats: [7], effect: 'aurora', musicPlaying: true, musicTrack: 'lofi_night', musicVolume: 65,
      rules: 'Saygılı iletişim, spam yasak, mikrofona sıra ile katıl.',
      seats: [
        { userId: 'u_zeynep', micOn: true, speaking: true, muted: false },
        { userId: 'u_selin', micOn: true, speaking: false, muted: false },
        { userId: 'u_mira', micOn: false, speaking: false, muted: false },
        null, null, null, null, null
      ],
      messages: [
        { id: 'm1', type: 'system', text: 'Odaya hoş geldin! Boş bir koltuğa tıklayarak katılabilirsin.' },
        { id: 'm2', author: 'ZeynepK', text: 'Bu geceki playlist çok iyi akıyor, herkes hoş geldi 🎧' },
        { id: 'm3', author: 'SelinEcho', text: 'Birazdan yeni yayın duyurusu yapacağım!' }
      ]
    },
    {
      id: 'rm_2', name: 'Arena Şampiyonları Turnuva', desc: 'Dereceli takım arkadaşı ve strateji odası.',
      categoryId: 'battle_arena', cover: 'assets/battle_arena.jpg',
      ownerId: 'u_emir', modIds: [], maxUsers: 8, isPrivate: false,
      password: '', autoMatch: true, locked: false, isNew: true,
      rules: 'Yalnızca +18 takım oyunu, mikrofon zorunlu değil.',
      seats: [
        { userId: 'u_emir', micOn: true, speaking: true, muted: false },
        { userId: 'u_arden', micOn: true, speaking: false, muted: false },
        null, null, null, null, null, null
      ],
      messages: [
        { id: 'm4', type: 'system', text: 'Otomatik eşleşme açık — 6 boş koltuk var.' },
        { id: 'm5', author: 'EmirPulse', text: 'Duo/Squad arayanlar boş koltuğa geçebilir ⚔️' }
      ]
    },
    {
      id: 'rm_3', name: 'Astral Krallık RP Meclisi', desc: 'Fantastik hikâye ve karakter buluşması.',
      categoryId: 'fantasy_kingdom', cover: 'assets/fantasy_kingdom.jpg',
      ownerId: 'u_mira', modIds: [], maxUsers: 8, isPrivate: false,
      password: '', autoMatch: true, locked: false, isNew: true,
      rules: 'Karakter dışı tartışmalar için mini sohbeti kullanın.',
      seats: [
        { userId: 'u_mira', micOn: true, speaking: true, muted: false },
        null, null, null, null, null, null, null
      ],
      messages: [
        { id: 'm6', type: 'system', text: 'Yeni bölüm başlıyor: Kutup Kulesinin Sırrı.' }
      ]
    },
    {
      id: 'rm_4', name: 'Gece Otoyolu Drift Kulübü', desc: 'Yeni pist rekorları ve modifiye sohbeti.',
      categoryId: 'racing_club', cover: 'assets/racing_club.jpg',
      ownerId: 'u_arden', modIds: [], maxUsers: 8, isPrivate: false,
      password: '', autoMatch: false, locked: false, isNew: false,
      rules: 'Adil yarış ve dostane rekabet.',
      seats: [
        { userId: 'u_arden', micOn: true, speaking: false, muted: false },
        { userId: 'u_emir', micOn: false, speaking: false, muted: false },
        null, null, null, null, null, null
      ],
      messages: [
        { id: 'm7', type: 'system', text: 'Racing Club odasına hoş geldiniz!' }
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
      text: 'Bu haftaki Fantasy Kingdom rol yapma etkinliğinde en iyi karakter tasarımına 1.000 Orb ödül var.',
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
      id: 'ex1', title: 'Sezon 4 Koleksiyon Paketi — Devredilebilir Skin Seti',
      category: 'Battle Arena', price: '₺1.450', sellerId: 'u_emir',
      img: 'assets/battle_arena.jpg', status: 'Onaylı', fav: false,
      desc: 'Platform koşullarına uygun, yalnızca resmi devir destekli kozmetik paket ilanı.'
    },
    {
      id: 'ex2', title: 'Astral Krallık Özel Lonca & Sunucu Paketi',
      category: 'Fantasy Kingdom', price: '₺890', sellerId: 'u_mira',
      img: 'assets/fantasy_kingdom.jpg', status: 'Onaylı', fav: true,
      desc: 'Oyun içi topluluk yöneticiliği devri, escrow güvenli ödeme destekli.'
    },
    {
      id: 'ex3', title: 'Gece Otoyolu Turnuva Aracı Koleksiyonu',
      category: 'Racing Club', price: '₺640', sellerId: 'u_arden',
      img: 'assets/racing_club.jpg', status: 'Onay Bekliyor', fav: false,
      desc: 'Yalnızca devredilebilir dijital varlıklar; kimlik doğrulamalı satıcı.'
    }
  ]
};
