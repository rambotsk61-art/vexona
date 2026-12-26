/**
 * LOBIYOGO — Room Design Store (30 Distinct Backgrounds) & Gold Economy Constants
 */

export const ROOM_CREATION_FEE_GOLD = 10;
export const DEFAULT_STARTER_GOLD = 500;
export const SEAT_COUNT_OPTIONS = Object.freeze([4, 6, 8, 10, 12]);

export const ROOM_BACKGROUNDS = Object.freeze([
  // A. Doğa ve manzara temaları (1-8)
  { id: 'bg_sunset', name: 'Gün Batımı', collection: 'nature', tier: 'standard', priceGold: 50, description: 'Turuncu ve pembe tonlarında romantik gün batımı.', image: 'assets/room_bgs/bg_sunset.jpg' },
  { id: 'bg_starry_night', name: 'Yıldızlı Gece', collection: 'nature', tier: 'standard', priceGold: 50, description: 'Derin lacivert gökyüzü ve yıldızlar.', image: 'assets/room_bgs/bg_starry_night.jpg' },
  { id: 'bg_tropical', name: 'Tropikal Cennet', collection: 'nature', tier: 'special', priceGold: 100, description: 'Palmiye ağaçları ve turkuaz deniz.', image: 'assets/room_bgs/bg_tropical.jpg' },
  { id: 'bg_sakura', name: 'Sakura Bahçesi', collection: 'nature', tier: 'premium', priceGold: 200, description: 'Pembe kiraz çiçekleri ve Japon bahçesi.', image: 'assets/room_bgs/bg_sakura.jpg' },
  { id: 'bg_waterfall', name: 'Şelale', collection: 'nature', tier: 'special', priceGold: 100, description: 'Doğal şelale ve yemyeşil orman.', image: 'assets/room_bgs/bg_waterfall.jpg' },
  { id: 'bg_aurora', name: 'Kuzey Işıkları', collection: 'nature', tier: 'premium', priceGold: 200, description: 'Renkli aurora ve kar manzarası.', image: 'assets/room_bgs/bg_aurora.jpg' },
  { id: 'bg_seascape', name: 'Deniz Manzarası', collection: 'nature', tier: 'standard', priceGold: 50, description: 'Sakin sahil ve ay ışığı.', image: 'assets/room_bgs/bg_seascape.jpg' },
  { id: 'bg_autumn', name: 'Sonbahar', collection: 'nature', tier: 'standard', priceGold: 50, description: 'Turuncu yapraklar ve romantik orman.', image: 'assets/room_bgs/bg_autumn.jpg' },

  // B. Lüks ve modern temalar (9-15)
  { id: 'bg_vip_gold', name: 'VIP Altın', collection: 'luxury', tier: 'vip', priceGold: 350, description: 'Siyah ve altın renkli lüks tasarım.', image: 'assets/room_bgs/bg_vip_gold.jpg' },
  { id: 'bg_diamond', name: 'Elmas', collection: 'luxury', tier: 'collection', priceGold: 500, description: 'Kristal ve elmas detayları.', image: 'assets/room_bgs/bg_diamond.jpg' },
  { id: 'bg_neon_city', name: 'Neon Şehir', collection: 'luxury', tier: 'premium', priceGold: 200, description: 'Renkli neon ışıklar ve modern şehir.', image: 'assets/room_bgs/bg_neon_city.jpg' },
  { id: 'bg_luxury_hotel', name: 'Lüks Otel', collection: 'luxury', tier: 'vip', priceGold: 350, description: 'Şık ve gösterişli iç mekân.', image: 'assets/room_bgs/bg_luxury_hotel.jpg' },
  { id: 'bg_black_marble', name: 'Siyah Mermer', collection: 'luxury', tier: 'premium', priceGold: 200, description: 'Siyah mermer ve altın çizgiler.', image: 'assets/room_bgs/bg_black_marble.jpg' },
  { id: 'bg_purple_galaxy', name: 'Mor Galaksi', collection: 'luxury', tier: 'vip', priceGold: 350, description: 'Mor ve mavi galaksi efektleri.', image: 'assets/room_bgs/bg_purple_galaxy.jpg' },
  { id: 'bg_modern_lounge', name: 'Modern Lounge', collection: 'luxury', tier: 'special', priceGold: 100, description: 'Şık, modern sohbet salonu.', image: 'assets/room_bgs/bg_modern_lounge.jpg' },

  // C. Fantastik ve oyun temaları (16-23)
  { id: 'bg_dragon_kingdom', name: 'Ejderha Krallığı', collection: 'fantasy', tier: 'collection', priceGold: 500, description: 'Fantastik kale ve ejderha atmosferi.', image: 'assets/room_bgs/bg_dragon_kingdom.jpg' },
  { id: 'bg_space_station', name: 'Uzay İstasyonu', collection: 'fantasy', tier: 'vip', priceGold: 350, description: 'Geleceğin uzay istasyonu.', image: 'assets/room_bgs/bg_space_station.jpg' },
  { id: 'bg_cyberpunk', name: 'Siberpunk', collection: 'fantasy', tier: 'premium', priceGold: 200, description: 'Fütüristik neon sokaklar.', image: 'assets/room_bgs/bg_cyberpunk.jpg' },
  { id: 'bg_ice_kingdom', name: 'Buz Krallığı', collection: 'fantasy', tier: 'premium', priceGold: 200, description: 'Buzdan saray ve karlı manzara.', image: 'assets/room_bgs/bg_ice_kingdom.jpg' },
  { id: 'bg_fire_kingdom', name: 'Ateş Krallığı', collection: 'fantasy', tier: 'vip', priceGold: 350, description: 'Kırmızı ve turuncu fantastik atmosfer.', image: 'assets/room_bgs/bg_fire_kingdom.jpg' },
  { id: 'bg_magic_forest', name: 'Büyülü Orman', collection: 'fantasy', tier: 'special', priceGold: 100, description: 'Işıltılı ağaçlar ve mistik ortam.', image: 'assets/room_bgs/bg_magic_forest.jpg' },
  { id: 'bg_dark_castle', name: 'Karanlık Kale', collection: 'fantasy', tier: 'premium', priceGold: 200, description: 'Gizemli ve gotik atmosfer.', image: 'assets/room_bgs/bg_dark_castle.jpg' },
  { id: 'bg_cyber_arena', name: 'Cyber Arena', collection: 'fantasy', tier: 'collection', priceGold: 500, description: 'Geleceğin oyun arenası.', image: 'assets/room_bgs/bg_cyber_arena.jpg' },

  // D. Romantik ve sosyal temalar (24-30)
  { id: 'bg_romantic_evening', name: 'Romantik Akşam', collection: 'romantic', tier: 'special', priceGold: 100, description: 'Mum ışıkları ve sıcak atmosfer.', image: 'assets/room_bgs/bg_romantic_evening.jpg' },
  { id: 'bg_heart_garden', name: 'Kalp Bahçesi', collection: 'romantic', tier: 'premium', priceGold: 200, description: 'Pembe ve kırmızı romantik tasarım.', image: 'assets/room_bgs/bg_heart_garden.jpg' },
  { id: 'bg_paris_night', name: 'Paris Gecesi', collection: 'romantic', tier: 'vip', priceGold: 350, description: 'Eyfel Kulesi ve şehir ışıkları.', image: 'assets/room_bgs/bg_paris_night.jpg' },
  { id: 'bg_moonlight', name: 'Ay Işığı', collection: 'romantic', tier: 'standard', priceGold: 50, description: 'Deniz üzerinde parlayan ay ışığı.', image: 'assets/room_bgs/bg_moonlight.jpg' },
  { id: 'bg_coffee_lounge', name: 'Kahve Salonu', collection: 'romantic', tier: 'standard', priceGold: 50, description: 'Sıcak ve samimi kafe ortamı.', image: 'assets/room_bgs/bg_coffee_lounge.jpg' },
  { id: 'bg_modern_party', name: 'Modern Parti', collection: 'romantic', tier: 'special', priceGold: 100, description: 'Renkli ışıklar ve eğlenceli atmosfer.', image: 'assets/room_bgs/bg_modern_party.jpg' },
  { id: 'bg_sunrise', name: 'Gün Doğumu', collection: 'romantic', tier: 'standard', priceGold: 50, description: 'Pastel tonlarda huzurlu manzara.', image: 'assets/room_bgs/bg_sunrise.jpg' },
]);

export const ROOM_BACKGROUND_MAP = Object.freeze(
  Object.fromEntries(ROOM_BACKGROUNDS.map(b => [b.id, b]))
);
