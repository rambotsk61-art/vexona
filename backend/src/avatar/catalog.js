/**
 * LOBIYOGO — Layered Avatar Catalog, 3-Tier Access System & XP/Level Rewards
 */

export const AVATAR_CATEGORIES = Object.freeze([
  { id: 'face', label: 'Yüz' },
  { id: 'eyes', label: 'Gözler' },
  { id: 'eyebrows', label: 'Kaşlar' },
  { id: 'nose', label: 'Burun' },
  { id: 'mouth', label: 'Ağız' },
  { id: 'hair', label: 'Saç' },
  { id: 'facial_hair', label: 'Sakal' },
  { id: 'hat', label: 'Şapka' },
  { id: 'top', label: 'Üst Kıyafet' },
  { id: 'pants', label: 'Pantolon' },
  { id: 'shoes', label: 'Ayakkabı' },
  { id: 'accessory', label: 'Aksesuar' },
  { id: 'frame', label: 'Çerçeve' },
  { id: 'background', label: 'Arka Plan' },
]);

export const RARITY_LEVELS = Object.freeze(['standard', 'rare', 'special', 'epic', 'legendary', 'vip']);
export const ACCESS_TYPES = Object.freeze(['free', 'gold', 'level']);

export function xpRequiredForLevel(level) {
  const lv = Math.max(1, parseInt(level, 10) || 1);
  return Math.floor(100 * lv * (lv - 1) * 0.5);
}

export function levelFromXp(xp) {
  const safeXp = Math.max(0, parseInt(xp, 10) || 0);
  let lv = 1;
  while (lv < 100 && safeXp >= xpRequiredForLevel(lv + 1)) lv++;
  return lv;
}

export const AVATAR_PRODUCTS = Object.freeze([
  // Face (free + gold)
  { product_id: 'face_oval', product_name: 'Oval Yüz', category_id: 'face', access_type: 'free', price: 0, required_level: 1, rarity: 'standard' },
  { product_id: 'face_round', product_name: 'Yuvarlak Yüz', category_id: 'face', access_type: 'free', price: 0, required_level: 1, rarity: 'standard' },
  { product_id: 'face_square', product_name: 'Kare Yüz', category_id: 'face', access_type: 'free', price: 0, required_level: 1, rarity: 'standard' },
  { product_id: 'face_heart', product_name: 'Kalp Yüz', category_id: 'face', access_type: 'free', price: 0, required_level: 1, rarity: 'standard' },
  { product_id: 'face_long', product_name: 'Uzun Yüz', category_id: 'face', access_type: 'free', price: 0, required_level: 1, rarity: 'standard' },

  // Eyes
  { product_id: 'eyes_almond', product_name: 'Badem Göz', category_id: 'eyes', access_type: 'free', price: 0, required_level: 1, rarity: 'standard' },
  { product_id: 'eyes_round', product_name: 'Yuvarlak Göz', category_id: 'eyes', access_type: 'free', price: 0, required_level: 1, rarity: 'standard' },
  { product_id: 'eyes_big', product_name: 'Büyük Göz', category_id: 'eyes', access_type: 'free', price: 0, required_level: 1, rarity: 'standard' },
  { product_id: 'eyes_cyber_glow', product_name: 'Neon Göz', category_id: 'eyes', access_type: 'gold', price: 150, required_level: 1, rarity: 'rare' },

  // Eyebrows
  { product_id: 'brow_natural', product_name: 'Doğal Kaş', category_id: 'eyebrows', access_type: 'free', price: 0, required_level: 1, rarity: 'standard' },
  { product_id: 'brow_curved', product_name: 'Kavisli Kaş', category_id: 'eyebrows', access_type: 'free', price: 0, required_level: 1, rarity: 'standard' },
  { product_id: 'brow_thick', product_name: 'Kalın Kaş', category_id: 'eyebrows', access_type: 'free', price: 0, required_level: 1, rarity: 'standard' },

  // Nose
  { product_id: 'nose_small', product_name: 'Küçük Burun', category_id: 'nose', access_type: 'free', price: 0, required_level: 1, rarity: 'standard' },
  { product_id: 'nose_straight', product_name: 'Düz Burun', category_id: 'nose', access_type: 'free', price: 0, required_level: 1, rarity: 'standard' },

  // Mouth
  { product_id: 'mouth_smile', product_name: 'Gülümseyen', category_id: 'mouth', access_type: 'free', price: 0, required_level: 1, rarity: 'standard' },
  { product_id: 'mouth_neutral', product_name: 'Nötr', category_id: 'mouth', access_type: 'free', price: 0, required_level: 1, rarity: 'standard' },
  { product_id: 'mouth_full', product_name: 'Dolgun Dudak', category_id: 'mouth', access_type: 'free', price: 0, required_level: 1, rarity: 'standard' },

  // Hair (free + gold + level 5)
  { product_id: 'hair_short', product_name: 'Kısa Klasik', category_id: 'hair', access_type: 'free', price: 0, required_level: 1, rarity: 'standard' },
  { product_id: 'hair_long', product_name: 'Uzun Düz', category_id: 'hair', access_type: 'free', price: 0, required_level: 1, rarity: 'standard' },
  { product_id: 'hair_curly', product_name: 'Kıvırcık', category_id: 'hair', access_type: 'free', price: 0, required_level: 1, rarity: 'standard' },
  { product_id: 'hair_ponytail', product_name: 'At Kuyruğu', category_id: 'hair', access_type: 'free', price: 0, required_level: 1, rarity: 'standard' },
  { product_id: 'hair_cyber_wave', product_name: 'Siber Dalga Saç', category_id: 'hair', access_type: 'level', price: 0, required_level: 5, rarity: 'rare' },
  { product_id: 'hair_vip_braid', product_name: 'VIP Örgü Koleksiyon', category_id: 'hair', access_type: 'gold', price: 250, required_level: 1, rarity: 'vip' },

  // Facial hair
  { product_id: 'beard_none', product_name: 'Sakalsız', category_id: 'facial_hair', access_type: 'free', price: 0, required_level: 1, rarity: 'standard' },
  { product_id: 'beard_stubble', product_name: 'Kirli Sakal', category_id: 'facial_hair', access_type: 'free', price: 0, required_level: 1, rarity: 'standard' },
  { product_id: 'beard_short', product_name: 'Kısa Sakal', category_id: 'facial_hair', access_type: 'free', price: 0, required_level: 1, rarity: 'standard' },

  // Hats (free + gold + level 20)
  { product_id: 'hat_none', product_name: 'Şapkasız', category_id: 'hat', access_type: 'free', price: 0, required_level: 1, rarity: 'standard' },
  { product_id: 'hat_cap', product_name: 'Spor Şapka', category_id: 'hat', access_type: 'free', price: 0, required_level: 1, rarity: 'standard' },
  { product_id: 'hat_beanie', product_name: 'Bere', category_id: 'hat', access_type: 'free', price: 0, required_level: 1, rarity: 'standard' },
  { product_id: 'hat_crown', product_name: 'Altın Taç', category_id: 'hat', access_type: 'gold', price: 350, required_level: 1, rarity: 'vip' },
  { product_id: 'hat_dragon_helm', product_name: 'Ejderha Başlığı', category_id: 'hat', access_type: 'level', price: 0, required_level: 20, rarity: 'epic' },

  // Tops (free + gold + level 10 + level 40)
  { product_id: 'top_tshirt', product_name: 'Temel Tişört', category_id: 'top', access_type: 'free', price: 0, required_level: 1, rarity: 'standard' },
  { product_id: 'top_hoodie', product_name: 'Kapüşonlu', category_id: 'top', access_type: 'free', price: 0, required_level: 1, rarity: 'standard' },
  { product_id: 'top_shirt', product_name: 'Klasik Gömlek', category_id: 'top', access_type: 'free', price: 0, required_level: 1, rarity: 'standard' },
  { product_id: 'top_leather_jacket', product_name: 'Deri Ceket', category_id: 'top', access_type: 'gold', price: 250, required_level: 1, rarity: 'special' },
  { product_id: 'top_phantom_jacket', product_name: 'Hayalet Ceket', category_id: 'top', access_type: 'level', price: 0, required_level: 10, rarity: 'rare' },
  { product_id: 'top_royal_armor', product_name: 'Kraliyet Zırhı', category_id: 'top', access_type: 'level', price: 0, required_level: 40, rarity: 'epic' },

  // Pants (free + gold)
  { product_id: 'pants_jeans', product_name: 'Kot Pantolon', category_id: 'pants', access_type: 'free', price: 0, required_level: 1, rarity: 'standard' },
  { product_id: 'pants_jogger', product_name: 'Eşofman', category_id: 'pants', access_type: 'free', price: 0, required_level: 1, rarity: 'standard' },
  { product_id: 'pants_shorts', product_name: 'Şort', category_id: 'pants', access_type: 'free', price: 0, required_level: 1, rarity: 'standard' },
  { product_id: 'pants_cargo', product_name: 'Kargo Pantolon', category_id: 'pants', access_type: 'gold', price: 180, required_level: 1, rarity: 'special' },
  { product_id: 'pants_classic', product_name: 'Klasik Kumaş', category_id: 'pants', access_type: 'gold', price: 220, required_level: 1, rarity: 'rare' },

  // Shoes (free + gold + level 15)
  { product_id: 'shoes_sneaker', product_name: 'Spor Ayakkabı', category_id: 'shoes', access_type: 'free', price: 0, required_level: 1, rarity: 'standard' },
  { product_id: 'shoes_classic', product_name: 'Klasik Ayakkabı', category_id: 'shoes', access_type: 'free', price: 0, required_level: 1, rarity: 'standard' },
  { product_id: 'shoes_boots', product_name: 'Bot', category_id: 'shoes', access_type: 'gold', price: 200, required_level: 1, rarity: 'special' },
  { product_id: 'shoes_neon_boots', product_name: 'Neon Çizme', category_id: 'shoes', access_type: 'level', price: 0, required_level: 15, rarity: 'rare' },

  // Accessories (free + gold + level 25)
  { product_id: 'acc_none', product_name: 'Aksesuarsız', category_id: 'accessory', access_type: 'free', price: 0, required_level: 1, rarity: 'standard' },
  { product_id: 'acc_glasses', product_name: 'Gözlük', category_id: 'accessory', access_type: 'free', price: 0, required_level: 1, rarity: 'standard' },
  { product_id: 'acc_sunglasses', product_name: 'Güneş Gözlüğü', category_id: 'accessory', access_type: 'free', price: 0, required_level: 1, rarity: 'standard' },
  { product_id: 'acc_headset', product_name: 'Oyuncu Kulaklığı', category_id: 'accessory', access_type: 'gold', price: 160, required_level: 1, rarity: 'rare' },
  { product_id: 'acc_star_wings', product_name: 'Yıldız Kanatlar', category_id: 'accessory', access_type: 'level', price: 0, required_level: 25, rarity: 'epic' },

  // Frames (free + gold + level 30 + level 50)
  { product_id: 'frame_classic', product_name: 'Klasik Çerçeve', category_id: 'frame', access_type: 'free', price: 0, required_level: 1, rarity: 'standard' },
  { product_id: 'frame_neon', product_name: 'Neon Dalga', category_id: 'frame', access_type: 'gold', price: 150, required_level: 1, rarity: 'rare' },
  { product_id: 'frame_gold_vip', product_name: 'VIP Altın Hale', category_id: 'frame', access_type: 'gold', price: 400, required_level: 1, rarity: 'vip' },
  { product_id: 'frame_fire', product_name: 'Alev Çerçevesi', category_id: 'frame', access_type: 'gold', price: 300, required_level: 1, rarity: 'epic' },
  { product_id: 'frame_diamond_pulse', product_name: 'Elmas Nabız', category_id: 'frame', access_type: 'level', price: 0, required_level: 30, rarity: 'epic' },
  { product_id: 'frame_legend_galaxy', product_name: 'Galaksi Efsanesi', category_id: 'frame', access_type: 'level', price: 0, required_level: 50, rarity: 'legendary' },

  // Backgrounds
  { product_id: 'bg_studio_dark', product_name: 'Gece Stüdyo', category_id: 'background', access_type: 'free', price: 0, required_level: 1, rarity: 'standard' },
  { product_id: 'bg_studio_aurora', product_name: 'Aurora Işığı', category_id: 'background', access_type: 'gold', price: 120, required_level: 1, rarity: 'rare' },
]);
