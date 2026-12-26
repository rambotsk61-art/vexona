/**
 * LOBIYOGO — Independent 6-Category Room Catalog & Constants
 */

export const MAX_ROOMS_PER_USER = 4;
export const MAX_SEATS_PER_ROOM = 10;
export const EMPTY_ROOM_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours (server clock)
export const ROOM_CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // No ambiguous 0/O/1/I
export const ROOM_CODE_LENGTH = 6;

export const ROOM_CATEGORIES = Object.freeze([
  Object.freeze({ id: 'battle_royale', name: 'Battle Royale', prefix: 'BR' }),
  Object.freeze({ id: 'moba_arena', name: 'MOBA Arena', prefix: 'MO' }),
  Object.freeze({ id: 'goose_deduction', name: 'İhanet', prefix: 'IH' }),
  Object.freeze({ id: 'chess', name: 'Satranç', prefix: 'SA' }),
  Object.freeze({ id: 'brawl_5v5', name: '5vs5 Arena', prefix: 'AR' }),
  Object.freeze({ id: 'okey', name: 'Okey', prefix: 'OK' }),
]);

export const ROOM_CATEGORY_MAP = Object.freeze(
  Object.fromEntries(ROOM_CATEGORIES.map(c => [c.id, c]))
);

export function isValidCategoryId(categoryId) {
  return typeof categoryId === 'string' && Object.prototype.hasOwnProperty.call(ROOM_CATEGORY_MAP, categoryId);
}

export function normalizeRoomCode(code) {
  return String(code || '').trim().toUpperCase().replace(/\s+/g, '');
}
