/**
 * LOBIYOGO — Report, Moderation, Assignment & Sanction Catalog
 */

export const USER_REPORT_REASONS = Object.freeze([
  { id: 'profanity', label: 'Küfür ve ağır argo', priority: false },
  { id: 'insult', label: 'Hakaret ve aşağılama', priority: false },
  { id: 'threat_intimidation', label: 'Tehdit ve korkutma', priority: true },
  { id: 'sexual_harassment', label: 'Cinsel taciz', priority: true },
  { id: 'obscene_content', label: 'Müstehcen içerik', priority: true },
  { id: 'inappropriate_avatar', label: 'Uygunsuz profil fotoğrafı', priority: false },
  { id: 'fraud', label: 'Dolandırıcılık', priority: true },
  { id: 'spam', label: 'Spam ve rahatsız etme', priority: false },
  { id: 'hate_speech', label: 'Irkçı veya ayrımcı söylem', priority: false },
  { id: 'impersonation', label: 'Sahte hesap veya kimliğe bürünme', priority: false },
  { id: 'systematic_harassment', label: 'Sistematik taciz', priority: true },
  { id: 'safety_danger', label: 'Güvenliği tehlikeye sokan davranışlar', priority: true },
  { id: 'other', label: 'Diğer', priority: false },
]);

export const AUTO_PRIORITY_REASON_IDS = Object.freeze(
  new Set(USER_REPORT_REASONS.filter(r => r.priority).map(r => r.id))
);

export const APP_ISSUE_CATEGORIES = Object.freeze([
  { id: 'freeze', label: 'Uygulama donuyor' },
  { id: 'crash', label: 'Uygulama çöküyor' },
  { id: 'chat_broken', label: 'Sohbet çalışmıyor' },
  { id: 'audio_mic', label: 'Mikrofon veya ses sorunu' },
  { id: 'room_create', label: 'Oda oluşturma sorunu' },
  { id: 'room_join', label: 'Odaya katılma sorunu' },
  { id: 'gold_balance', label: 'Altın bakiyesi sorunu' },
  { id: 'purchase', label: 'Satın alma sorunu' },
  { id: 'profile', label: 'Profil sorunu' },
  { id: 'ui_bug', label: 'Tasarım hatası' },
  { id: 'navigation', label: 'Geri tuşu ve navigasyon sorunu' },
  { id: 'notifications', label: 'Bildirim sorunu' },
  { id: 'other', label: 'Diğer' },
]);

export const SUGGESTION_CATEGORIES = Object.freeze([
  { id: 'new_game_cat', label: 'Yeni oyun kategorisi' },
  { id: 'chat_features', label: 'Sohbet özellikleri' },
  { id: 'room_features', label: 'Oda özellikleri' },
  { id: 'new_backgrounds', label: 'Yeni arka planlar' },
  { id: 'profile_features', label: 'Profil özellikleri' },
  { id: 'events', label: 'Etkinlikler' },
  { id: 'ranking', label: 'Sıralama sistemi' },
  { id: 'new_games', label: 'Yeni oyunlar' },
  { id: 'design', label: 'Tasarım' },
  { id: 'other', label: 'Diğer' },
]);

export const PRIORITY_LEVELS = Object.freeze(['low', 'normal', 'high', 'critical']);
export const REPORT_STATUSES = Object.freeze(['received', 'in_review', 'pending_admin', 'action_taken', 'resolved', 'rejected']);
export const ASSIGNMENT_STATUSES = Object.freeze([
  'unassigned', 'assigned', 'accepted', 'in_review',
  'awaiting_info', 'awaiting_admin', 'completed', 'reassigned',
]);
export const SUGGESTION_STATUSES = Object.freeze(['new', 'evaluating', 'accepted', 'developing', 'rejected', 'completed']);
export const SANCTION_TYPES = Object.freeze([
  'none', 'warning', 'temp_text_mute', 'temp_voice_mute', 'temp_ban', 'perm_ban', 'unban',
]);

export const TEMP_BAN_DURATIONS = Object.freeze({
  '1h': 3600,
  '6h': 21600,
  '24h': 86400,
  '3d': 259200,
  '7d': 604800,
  '30d': 2592000,
});

export const DEFAULT_MOD_PERMISSIONS = Object.freeze({
  canReview: true,
  canWarn: true,
  canTempTextMute: true,
  canTempVoiceMute: true,
  canTempBan: false,
  canPermBan: false, // NEVER granted by default
  canHandlePriority: false,
  canViewOthersReports: false,
});

export function getModCatalog() {
  return {
    userReportReasons: USER_REPORT_REASONS,
    appIssueCategories: APP_ISSUE_CATEGORIES,
    suggestionCategories: SUGGESTION_CATEGORIES,
    priorityLevels: PRIORITY_LEVELS,
    reportStatuses: REPORT_STATUSES,
    assignmentStatuses: ASSIGNMENT_STATUSES,
    suggestionStatuses: SUGGESTION_STATUSES,
    sanctionTypes: SANCTION_TYPES,
    tempBanDurations: Object.keys(TEMP_BAN_DURATIONS),
  };
}
