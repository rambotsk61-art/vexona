/**
 * LOBI GIFT WORLD — Server-Side Authoritative Gift Catalog
 * - 16 Categories
 * - 1 to 100,000 LOBI Altın strictly enforced
 * - Includes A/B/C/D tiers + 10-Ring Romantic Collection
 */

export const GIFT_MIN_COINS = 1;
export const GIFT_MAX_COINS = 100000;

export const GIFT_CATEGORIES = [
  { id: 'hearts', name: 'Kalpler & Romantik', icon: '💖', accent: '#f472b6' },
  { id: 'flowers', name: 'Çiçekler & Doğa', icon: '🌹', accent: '#fb7185' },
  { id: 'animals', name: 'Hayvanlar & Sevimli', icon: '🧸', accent: '#fbbf24' },
  { id: 'food', name: 'Yiyecek & İçecek', icon: '☕', accent: '#f59e0b' },
  { id: 'fun', name: 'Eğlence & Komik', icon: '🎈', accent: '#38bdf8' },
  { id: 'gaming', name: 'Oyun & Gamer', icon: '🎮', accent: '#22d3ee' },
  { id: 'luxury', name: 'Lüks & VIP', icon: '👑', accent: '#eab308' },
  { id: 'vehicles', name: 'Otomobil & Ulaşım', icon: '🏎️', accent: '#60a5fa' },
  { id: 'lifestyle', name: 'Ev & Yaşam Tarzı', icon: '🏰', accent: '#a78bfa' },
  { id: 'gems', name: 'Mücevher & Değerli Taş', icon: '💎', accent: '#67e8f9' },
  { id: 'rings', name: 'Yüzük & Teklifler', icon: '💍', accent: '#f9a8d4' },
  { id: 'celebration', name: 'Özel Gün & Kutlama', icon: '🎂', accent: '#34d399' },
  { id: 'music_art', name: 'Müzik & Sanat', icon: '🎧', accent: '#c084fc' },
  { id: 'space_fantasy', name: 'Uzay & Fantastik', icon: '🚀', accent: '#818cf8' },
  { id: 'seasonal', name: 'Sezonluk & Etkinlik', icon: '🎆', accent: '#fb923c' },
  { id: 'mystery', name: 'Sürpriz & Koleksiyon', icon: '🎁', accent: '#2dd4bf' },
];

export function computeAnimTier(cost) {
  if (cost <= 100) return 1;
  if (cost <= 1000) return 2;
  if (cost <= 10000) return 3;
  if (cost <= 30000) return 4;
  if (cost <= 60000) return 5;
  return 6;
}

export const INITIAL_GIFTS = [
  // A. Ucuz ve günlük (1 - 120)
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

  // B. Orta seviye (150 - 1,500)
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

  // C. Değerli (2,000 - 10,000)
  { id: 'gw_gold_rose', cat: 'flowers', name: 'Altın Gül', icon: '🥀', cost: 2000 },
  { id: 'gw_diamond_necklace', cat: 'gems', name: 'Pırlanta Kolye', icon: '📿', cost: 2500 },
  { id: 'gw_gold_bracelet', cat: 'gems', name: 'Altın Bileklik', icon: '✨', cost: 3000 },
  { id: 'gw_crystal_heart', cat: 'hearts', name: 'Kristal Kalp', icon: '💎', cost: 3500 },
  { id: 'gw_luxury_choco', cat: 'food', name: 'Lüks Çikolata Kutusu', icon: '🎁', cost: 4000 },
  { id: 'gw_love_car', cat: 'vehicles', name: 'Aşk Arabası', icon: '🚗', cost: 4500 },
  { id: 'gw_diamond_crown', cat: 'luxury', name: 'Elmas Taç', icon: '👑', cost: 5000, popular: true },
  { id: 'gw_romantic_boat', cat: 'vehicles', name: 'Romantik Tekne', icon: '⛵', cost: 6000 },
  { id: 'gw_luxury_watch', cat: 'luxury', name: 'Lüks Saat', icon: '⌚', cost: 7000 },
  { id: 'gw_butterfly_garden', cat: 'flowers', name: 'Altın Kelebek Bahçesi', icon: '🌸', cost: 8000 },
  { id: 'gw_diamond_ring', cat: 'rings', name: 'Pırlanta Yüzük', icon: '💍', cost: 9000, isRing: true },
  { id: 'gw_royal_throne', cat: 'luxury', name: 'Kraliyet Tahtı', icon: '🪑', cost: 10000 },

  // D. Premium & VIP (12,000 - 100,000)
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

  // Special 10-Ring Romantic Collection (remaining 9 alongside gw_diamond_ring)
  { id: 'ring_silver', cat: 'rings', name: 'Gümüş Yüzük', icon: '💍', cost: 500, isRing: true },
  { id: 'ring_gold', cat: 'rings', name: 'Altın Yüzük', icon: '💍', cost: 1500, isRing: true },
  { id: 'ring_heart', cat: 'rings', name: 'Kalp Yüzük', icon: '💖', cost: 3500, isRing: true },
  { id: 'ring_sapphire', cat: 'rings', name: 'Safir Yüzük', icon: '🔷', cost: 15000, isRing: true },
  { id: 'ring_emerald', cat: 'rings', name: 'Zümrüt Yüzük', icon: '💚', cost: 22000, isRing: true },
  { id: 'ring_ruby', cat: 'rings', name: 'Yakut Yüzük', icon: '❤️‍🔥', cost: 32000, isRing: true },
  { id: 'ring_infinity', cat: 'rings', name: 'Sonsuzluk Yüzüğü', icon: '♾️', cost: 50000, isRing: true },
  { id: 'ring_royal', cat: 'rings', name: 'Kraliyet Yüzüğü', icon: '👑', cost: 75000, isRing: true },
  { id: 'ring_lobi_legend', cat: 'rings', name: 'LOBI Efsane Yüzüğü', icon: '🌠', cost: 100000, isRing: true },

  // Seasonal & Gaming Extras
  { id: 'gw_pro_gamepad', cat: 'gaming', name: 'Neon Kontrolcü', icon: '🎮', cost: 350, isNew: true },
  { id: 'gw_champ_cup', cat: 'gaming', name: 'Şampiyon Kupası', icon: '🏆', cost: 2200 },
  { id: 'gw_newyear_fire', cat: 'seasonal', name: 'Yılbaşı Havai Fişeği', icon: '🎆', cost: 1200, isLimited: true },
  { id: 'gw_mystery_chest', cat: 'mystery', name: 'Gizem Sandığı', icon: '🧰', cost: 850, isNew: true },
].map(g => ({ ...g, animTier: computeAnimTier(g.cost), active: true }));
