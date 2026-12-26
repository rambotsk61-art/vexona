/**
 * LOBIYOGO – GLOBAL SOCIAL LEAGUE
 * - All 81 Turkish Provinces (official plate codes 01–81)
 * - 12 Time Windows
 * - 3 Independent Competition Leagues
 * - 10 Global League Tiers
 * - 15 Achievement Badges
 * - Original Fair Scoring Weights (gifts/money/VIP = 0% of general popularity)
 */

export const TR_PROVINCES = [
  'Adana','Adıyaman','Afyonkarahisar','Ağrı','Amasya','Ankara','Antalya','Artvin','Aydın','Balıkesir',
  'Bilecik','Bingöl','Bitlis','Bolu','Burdur','Bursa','Çanakkale','Çankırı','Çorum','Denizli',
  'Diyarbakır','Edirne','Elazığ','Erzincan','Erzurum','Eskişehir','Gaziantep','Giresun','Gümüşhane','Hakkâri',
  'Hatay','Isparta','Mersin','İstanbul','İzmir','Kars','Kastamonu','Kayseri','Kırklareli','Kırşehir',
  'Kocaeli','Konya','Kütahya','Malatya','Manisa','Kahramanmaraş','Mardin','Muğla','Muş','Nevşehir',
  'Niğde','Ordu','Rize','Sakarya','Samsun','Siirt','Sinop','Sivas','Tekirdağ','Tokat',
  'Trabzon','Tunceli','Şanlıurfa','Uşak','Van','Yozgat','Zonguldak','Aksaray','Bayburt','Karaman',
  'Kırıkkale','Batman','Şırnak','Bartın','Ardahan','Iğdır','Yalova','Karabük','Kilis','Osmaniye','Düzce',
];

export const LEAGUE_TIME_FILTERS = [
  'today', 'yesterday', 'last_7d', 'last_week', 'this_month', 'last_month',
  'last_30d', 'last_90d', 'last_180d', 'this_year', 'last_year', 'all_time',
];

export const LEAGUE_CATEGORIES = ['popularity', 'activity', 'rising'];

export const GEO_LEVELS = ['district', 'city', 'country', 'global'];

export const DEFAULT_SCORE_WEIGHTS = Object.freeze({
  qualityInteraction: 0.30,    // %30 Gerçek ve kaliteli sosyal etkileşim
  distinctMutual: 0.20,        // %20 Farklı kullanıcılarla karşılıklı iletişim
  consistentActivity: 0.15,    // %15 Düzenli aktiflik ve devamlılık
  communityContribution: 0.15, // %15 Topluluk katkısı
  organicFeedback: 0.10,       // %10 Organik olumlu kullanıcı değerlendirmesi
  eventParticipation: 0.10,    // %10 Etkinlik ve sosyal katılım
});

export const LEAGUE_TIERS = [
  { id: 'rookie', name: 'Çaylak Lig', min: 0, max: 499, icon: '🌱' },
  { id: 'bronze', name: 'Bronz Lig', min: 500, max: 1499, icon: '🥉' },
  { id: 'silver', name: 'Gümüş Lig', min: 1500, max: 2999, icon: '🥈' },
  { id: 'gold', name: 'Altın Lig', min: 3000, max: 4999, icon: '🥇' },
  { id: 'platinum', name: 'Platin Lig', min: 5000, max: 7999, icon: '🔷' },
  { id: 'diamond', name: 'Elmas Lig', min: 8000, max: 11999, icon: '💎' },
  { id: 'legend', name: 'Efsane Lig', min: 12000, max: 17999, icon: '🔥' },
  { id: 'champions', name: 'Şampiyonlar Ligi', min: 18000, max: 24999, icon: '🏆' },
  { id: 'global_stars', name: 'Global Yıldızlar Ligi', min: 25000, max: 39999, icon: '⭐' },
  { id: 'world_legends', name: 'Dünya Efsaneleri Ligi', min: 40000, max: Infinity, icon: '🌍' },
];

export const ACHIEVEMENT_BADGES = [
  { id: 'district_champ', name: 'İlçe Şampiyonu', icon: '🏅' },
  { id: 'city_champ', name: 'Şehir Şampiyonu', icon: '🏙️' },
  { id: 'country_champ', name: 'Ülke Şampiyonu', icon: '🇹🇷' },
  { id: 'global_champ', name: 'Global Şampiyon', icon: '🌍' },
  { id: 'star_day', name: 'Günün Yıldızı', icon: '✨' },
  { id: 'star_week', name: 'Haftanın Yıldızı', icon: '🌟' },
  { id: 'star_month', name: 'Ayın Yıldızı', icon: '🌙' },
  { id: 'star_year', name: 'Yılın Yıldızı', icon: '👑' },
  { id: 'chat_master', name: 'Sohbet Ustası', icon: '💬' },
  { id: 'social_butterfly', name: 'Sosyal Kelebek', icon: '🦋' },
  { id: 'loyal_friend', name: 'Sadık Dost', icon: '🤝' },
  { id: 'community_leader', name: 'Topluluk Lideri', icon: '🛡️' },
  { id: 'rising_star', name: 'Yükselen Yıldız', icon: '🚀' },
  { id: 'legend_user', name: 'Efsane Kullanıcı', icon: '🔥' },
  { id: 'world_ambassador', name: 'Dünya Elçisi', icon: '🌐' },
];

export const DEFAULT_EVENTS = [
  { id: 'ev_chat_marathon', title: 'Günün Sohbet Maratonu', category: 'activity', startsAt: '2026-12-26T00:00:00Z', endsAt: '2026-12-26T23:59:59Z', reward: 'Sohbet Ustası Rozeti' },
  { id: 'ev_social_star', title: 'Haftanın Sosyal Yıldızı', category: 'popularity', startsAt: '2026-12-21T00:00:00Z', endsAt: '2026-12-27T23:59:59Z', reward: 'Haftanın Yıldızı Rozeti' },
  { id: 'ev_rising_contest', title: 'Yükselen Yıldızlar Yarışması', category: 'rising', startsAt: '2026-12-01T00:00:00Z', endsAt: '2026-12-31T23:59:59Z', reward: 'Yükselen Yıldız Rozeti' },
  { id: 'ev_global_friendship', title: 'Global Arkadaşlık Haftası', category: 'popularity', startsAt: '2026-12-25T00:00:00Z', endsAt: '2027-01-01T23:59:59Z', reward: 'Dünya Elçisi Çerçevesi' },
];

export function resolveLeagueTier(score = 0) {
  const s = Math.max(0, Number(score) || 0);
  return LEAGUE_TIERS.find(t => s >= t.min && s <= t.max) || LEAGUE_TIERS[0];
}
