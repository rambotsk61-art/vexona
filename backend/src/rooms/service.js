/**
 * LOBIYOGO — Category-Isolated Chat Room & Matchmaking Service
 *
 * Enforces the 5 non-negotiable rules on the backend:
 * 1. 6 completely isolated categories (no cross-category listing/matching/join).
 * 2. Globally unique internal room_id + collision-free shareable public_room_code.
 * 3. Max 4 active/empty rooms per owner across ALL categories (atomic under concurrency).
 * 4. No global cap on total rooms across the platform (indexed & paginated).
 * 5. Unused or completely empty rooms auto-close after 24h (server clock) via scheduled job.
 */

import crypto from 'node:crypto';
import {
  MAX_ROOMS_PER_USER,
  MAX_SEATS_PER_ROOM,
  EMPTY_ROOM_TTL_MS,
  ROOM_CATEGORIES,
  ROOM_CATEGORY_MAP,
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH,
  isValidCategoryId,
  normalizeRoomCode,
} from './catalog.js';

function httpError(status, code, message) {
  const err = new Error(message || code);
  err.status = status;
  err.code = code;
  return err;
}

export class RoomService {
  constructor() {
    this.roomsById = new Map();          // room_id -> room object
    this.roomsByCode = new Map();        // public_room_code -> room_id
    this.categoryIndex = new Map();      // category_id -> Set<room_id> (active/empty only)
    this.ownerIndex = new Map();         // owner_user_id -> Set<room_id> (active/empty only)
    this.participants = new Map();       // room_id -> Set<user_id>
    this.events = [];                    // append-only audit trail (capped in memory)

    for (const c of ROOM_CATEGORIES) {
      this.categoryIndex.set(c.id, new Set());
    }
  }

  _recordEvent(roomId, type, actorId = null, meta = {}, nowMs = Date.now()) {
    this.events.push({
      id: crypto.randomUUID(),
      room_id: roomId,
      event_type: type,
      actor_id: actorId,
      meta,
      created_at: new Date(nowMs).toISOString(),
    });
    if (this.events.length > 5000) this.events.shift();
  }

  _isRoomExpired(room, nowMs) {
    if (!room) return false;
    if (room.room_status === 'closed' || room.room_status === 'deleted') return true;
    // Empty rooms close 24h after becoming empty
    if (room.empty_since) {
      const elapsed = nowMs - Date.parse(room.empty_since);
      if (elapsed >= EMPTY_ROOM_TTL_MS) return true;
    }
    // Unused rooms (never received a second join / activity beyond creation) close after 24h
    if (!room.ever_used) {
      const elapsed = nowMs - Date.parse(room.created_at);
      if (elapsed >= EMPTY_ROOM_TTL_MS) return true;
    }
    return false;
  }

  _closeRoomInternal(room, reason = 'auto_expired_24h', actorId = null, nowMs = Date.now()) {
    if (room.room_status === 'closed' || room.room_status === 'deleted') return false;
    room.room_status = reason === 'owner_deleted' ? 'deleted' : 'closed';
    room.closed_at = new Date(nowMs).toISOString();
    room.participant_count = 0;

    const pSet = this.participants.get(room.room_id);
    if (pSet) pSet.clear();

    const catSet = this.categoryIndex.get(room.category_id);
    if (catSet) catSet.delete(room.room_id);

    const ownSet = this.ownerIndex.get(room.owner_user_id);
    if (ownSet) {
      ownSet.delete(room.room_id);
      if (ownSet.size === 0) this.ownerIndex.delete(room.owner_user_id);
    }

    this._recordEvent(room.room_id, room.room_status, actorId, { reason }, nowMs);
    return true;
  }

  _generateUniqueCode(categoryId) {
    const prefix = ROOM_CATEGORY_MAP[categoryId].prefix;
    const alphaLen = ROOM_CODE_ALPHABET.length;
    for (let attempt = 0; attempt < 25; attempt++) {
      const bytes = crypto.randomBytes(ROOM_CODE_LENGTH);
      let suffix = '';
      for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
        suffix += ROOM_CODE_ALPHABET[bytes[i] % alphaLen];
      }
      const candidate = `${prefix}-${suffix}`;
      if (!this.roomsByCode.has(candidate)) return candidate;
    }
    // Fallback with longer suffix if ever saturated
    const extra = crypto.randomBytes(6).toString('hex').toUpperCase();
    return `${prefix}-${extra}`;
  }

  _serialize(room) {
    const pSet = this.participants.get(room.room_id);
    const liveCount = pSet ? pSet.size : room.participant_count;
    return {
      room_id: room.room_id,
      public_room_code: room.public_room_code,
      category_id: room.category_id,
      owner_user_id: room.owner_user_id,
      room_name: room.room_name,
      description: room.description,
      room_status: room.room_status,
      participant_count: liveCount,
      max_users: room.max_users,
      auto_match: room.auto_match,
      is_private: room.is_private,
      rules: room.rules,
      created_at: room.created_at,
      last_activity_at: room.last_activity_at,
      empty_since: room.empty_since,
      closed_at: room.closed_at,
    };
  }

  getCategories() {
    return ROOM_CATEGORIES.map(c => ({ id: c.id, name: c.name, prefix: c.prefix }));
  }

  getOwnerActiveRooms(ownerUserId, nowMs = Date.now()) {
    this.runCleanupForOwner(ownerUserId, nowMs);
    const ownSet = this.ownerIndex.get(ownerUserId);
    if (!ownSet) return [];
    return [...ownSet]
      .map(id => this.roomsById.get(id))
      .filter(Boolean)
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
      .map(r => this._serialize(r));
  }

  runCleanupForOwner(ownerUserId, nowMs = Date.now()) {
    const ownSet = this.ownerIndex.get(ownerUserId);
    if (!ownSet) return 0;
    let closed = 0;
    for (const id of [...ownSet]) {
      const room = this.roomsById.get(id);
      if (room && this._isRoomExpired(room, nowMs)) {
        if (this._closeRoomInternal(room, 'auto_expired_24h', null, nowMs)) closed++;
      }
    }
    return closed;
  }

  runCleanup(nowMs = Date.now()) {
    const closedRoomIds = [];
    for (const catSet of this.categoryIndex.values()) {
      for (const id of [...catSet]) {
        const room = this.roomsById.get(id);
        if (room && this._isRoomExpired(room, nowMs)) {
          if (this._closeRoomInternal(room, 'auto_expired_24h', null, nowMs)) {
            closedRoomIds.push(id);
          }
        }
      }
    }
    return { closedCount: closedRoomIds.length, closedRoomIds, ranAt: new Date(nowMs).toISOString() };
  }

  createRoom({
    ownerUserId,
    categoryId,
    roomName,
    description = '',
    maxUsers = MAX_SEATS_PER_ROOM,
    isPrivate = false,
    passwordHash = '',
    autoMatch = true,
    rules = 'Saygılı iletişim, spam yasak.',
    startEmpty = false,
    nowMs = Date.now(),
  }) {
    if (!ownerUserId) throw httpError(401, 'auth_required', 'Giriş yapmanız gerekiyor.');
    if (!isValidCategoryId(categoryId)) throw httpError(400, 'invalid_category', 'Geçersiz kategori seçildi.');

    const cleanName = String(roomName || '').trim().slice(0, 64);
    if (!cleanName) throw httpError(400, 'invalid_room_name', 'Oda adı gerekli.');

    // Free any expired rooms belonging to this owner before checking quota
    this.runCleanupForOwner(ownerUserId, nowMs);

    // Atomic synchronous check prevents concurrent bypass of the 4-room cap
    const ownSet = this.ownerIndex.get(ownerUserId) || new Set();
    if (ownSet.size >= MAX_ROOMS_PER_USER) {
      throw httpError(
        409,
        'max_rooms_reached',
        `Her kullanıcı tüm kategoriler toplamında en fazla ${MAX_ROOMS_PER_USER} aktif oda oluşturabilir.`
      );
    }

    const cappedMax = Math.min(MAX_SEATS_PER_ROOM, Math.max(2, parseInt(maxUsers, 10) || MAX_SEATS_PER_ROOM));
    const roomId = crypto.randomUUID();
    const publicRoomCode = this._generateUniqueCode(categoryId);
    const nowIso = new Date(nowMs).toISOString();
    const pSet = new Set();
    if (!startEmpty) pSet.add(ownerUserId);

    const room = {
      room_id: roomId,
      public_room_code: publicRoomCode,
      category_id: categoryId,
      owner_user_id: ownerUserId,
      room_name: cleanName,
      description: String(description || '').trim().slice(0, 200),
      room_status: startEmpty ? 'empty' : 'active',
      participant_count: pSet.size,
      max_users: cappedMax,
      auto_match: Boolean(autoMatch),
      is_private: Boolean(isPrivate),
      password_hash: String(passwordHash || ''),
      rules: String(rules || '').trim().slice(0, 240),
      ever_used: false, // Becomes true once someone actively joins/interacts
      created_at: nowIso,
      last_activity_at: nowIso,
      empty_since: startEmpty ? nowIso : null,
      closed_at: null,
    };

    this.roomsById.set(roomId, room);
    this.roomsByCode.set(publicRoomCode, roomId);
    this.participants.set(roomId, pSet);
    this.categoryIndex.get(categoryId).add(roomId);
    ownSet.add(roomId);
    this.ownerIndex.set(ownerUserId, ownSet);

    this._recordEvent(roomId, 'created', ownerUserId, { category_id: categoryId, public_room_code: publicRoomCode }, nowMs);
    return this._serialize(room);
  }

  listRooms({ categoryId, page = 1, pageSize = 20, nowMs = Date.now() }) {
    if (!isValidCategoryId(categoryId)) throw httpError(400, 'invalid_category', 'Geçersiz kategori seçildi.');
    const safePage = Math.max(1, parseInt(page, 10) || 1);
    const safeSize = Math.min(100, Math.max(1, parseInt(pageSize, 10) || 20));

    // Strictly read ONLY from this category's isolated index
    const catSet = this.categoryIndex.get(categoryId);
    const active = [];
    for (const id of [...catSet]) {
      const room = this.roomsById.get(id);
      if (!room) { catSet.delete(id); continue; }
      if (this._isRoomExpired(room, nowMs)) {
        this._closeRoomInternal(room, 'auto_expired_24h', null, nowMs);
        continue;
      }
      if (room.room_status === 'active' || room.room_status === 'empty') {
        active.push(room);
      }
    }

    active.sort((a, b) => Date.parse(b.last_activity_at) - Date.parse(a.last_activity_at));
    const total = active.length;
    const totalPages = Math.max(1, Math.ceil(total / safeSize));
    const start = (safePage - 1) * safeSize;
    const slice = active.slice(start, start + safeSize).map(r => this._serialize(r));

    return {
      category_id: categoryId,
      page: safePage,
      page_size: safeSize,
      total,
      total_pages: totalPages,
      rooms: slice,
    };
  }

  _validateJoinableRoom(room, { categoryId, userId, nowMs }) {
    // 1. Existence check
    if (!room) throw httpError(404, 'room_not_found', 'Oda bulunamadı.');

    // 2. Category isolation check (even knowing the exact ID cannot bypass this)
    if (!isValidCategoryId(categoryId) || room.category_id !== categoryId) {
      throw httpError(403, 'category_mismatch', 'Bu oda farklı bir kategoriye ait.');
    }

    // 3. Active / deleted / closed check + 4. Expiration check (server time)
    if (room.room_status === 'closed' || room.room_status === 'deleted') {
      throw httpError(410, 'room_inactive', 'Oda artık aktif değil.');
    }
    if (this._isRoomExpired(room, nowMs)) {
      this._closeRoomInternal(room, 'auto_expired_24h', null, nowMs);
      throw httpError(410, 'room_inactive', 'Oda artık aktif değil.');
    }

    // 5. Capacity check (skipped if user is already in this room — idempotent rejoin)
    const pSet = this.participants.get(room.room_id) || new Set();
    if (!pSet.has(userId) && pSet.size >= room.max_users) {
      throw httpError(409, 'room_full', 'Oda dolu.');
    }
  }

  joinRoom({ userId, categoryId, roomId = null, publicRoomCode = null, nowMs = Date.now() }) {
    if (!userId) throw httpError(401, 'auth_required', 'Giriş yapmanız gerekiyor.');
    if (!isValidCategoryId(categoryId)) throw httpError(400, 'invalid_category', 'Geçersiz kategori seçildi.');

    let resolvedId = roomId;
    if (!resolvedId && publicRoomCode) {
      resolvedId = this.roomsByCode.get(normalizeRoomCode(publicRoomCode)) || null;
    }
    const room = resolvedId ? this.roomsById.get(resolvedId) : null;

    this._validateJoinableRoom(room, { categoryId, userId, nowMs });

    const pSet = this.participants.get(room.room_id);
    const alreadyMember = pSet.has(userId);
    pSet.add(userId);
    room.participant_count = pSet.size;
    room.room_status = 'active';
    room.empty_since = null; // Reset 24h empty timer on join
    room.ever_used = true;
    room.last_activity_at = new Date(nowMs).toISOString();

    if (!alreadyMember) {
      this._recordEvent(room.room_id, 'joined', userId, { category_id: categoryId }, nowMs);
    }

    return { ok: true, alreadyMember, room: this._serialize(room) };
  }

  leaveRoom({ userId, roomId, nowMs = Date.now() }) {
    if (!userId) throw httpError(401, 'auth_required', 'Giriş yapmanız gerekiyor.');
    const room = this.roomsById.get(roomId);
    if (!room) throw httpError(404, 'room_not_found', 'Oda bulunamadı.');

    const pSet = this.participants.get(roomId);
    if (pSet && pSet.has(userId)) {
      pSet.delete(userId);
      room.participant_count = pSet.size;
      room.last_activity_at = new Date(nowMs).toISOString();
      if (room.participant_count === 0 && room.room_status !== 'closed' && room.room_status !== 'deleted') {
        room.room_status = 'empty';
        room.empty_since = new Date(nowMs).toISOString();
      }
      this._recordEvent(roomId, 'left', userId, { remaining: room.participant_count }, nowMs);
    }
    return { ok: true, room: this._serialize(room) };
  }

  matchmake({ userId, categoryId, nowMs = Date.now() }) {
    if (!userId) throw httpError(401, 'auth_required', 'Giriş yapmanız gerekiyor.');
    if (!isValidCategoryId(categoryId)) throw httpError(400, 'invalid_category', 'Geçersiz kategori seçildi.');

    const catSet = this.categoryIndex.get(categoryId);
    let candidate = null;
    for (const id of [...catSet]) {
      const room = this.roomsById.get(id);
      if (!room) continue;
      if (this._isRoomExpired(room, nowMs)) {
        this._closeRoomInternal(room, 'auto_expired_24h', null, nowMs);
        continue;
      }
      if (!room.auto_match || room.is_private) continue;
      if (room.room_status !== 'active' && room.room_status !== 'empty') continue;
      const pSet = this.participants.get(room.room_id);
      if (pSet.size < room.max_users) {
        candidate = room;
        break;
      }
    }
    if (!candidate) {
      throw httpError(404, 'no_match_found', 'Bu kategoride uygun eşleşme odası bulunamadı.');
    }
    return this.joinRoom({ userId, categoryId, roomId: candidate.room_id, nowMs });
  }

  deleteRoom({ userId, isAdmin = false, roomId, nowMs = Date.now() }) {
    if (!userId) throw httpError(401, 'auth_required', 'Giriş yapmanız gerekiyor.');
    const room = this.roomsById.get(roomId);
    if (!room) throw httpError(404, 'room_not_found', 'Oda bulunamadı.');
    if (room.owner_user_id !== userId && !isAdmin) {
      throw httpError(403, 'forbidden', 'Yalnızca oda sahibi bu odayı silebilir.');
    }
    this._closeRoomInternal(room, 'owner_deleted', userId, nowMs);
    return { ok: true, room: this._serialize(room) };
  }

  handleOwnerDeactivated(ownerUserId, nowMs = Date.now()) {
    const ownSet = this.ownerIndex.get(ownerUserId);
    if (!ownSet) return 0;
    let count = 0;
    for (const id of [...ownSet]) {
      const room = this.roomsById.get(id);
      if (room && this._closeRoomInternal(room, 'owner_deactivated', ownerUserId, nowMs)) {
        count++;
      }
    }
    return count;
  }

  getStats() {
    const byCategory = {};
    let totalActive = 0;
    for (const c of ROOM_CATEGORIES) {
      const count = this.categoryIndex.get(c.id).size;
      byCategory[c.id] = count;
      totalActive += count;
    }
    return {
      totalActiveRooms: totalActive,
      maxRoomsPerUser: MAX_ROOMS_PER_USER,
      maxSeatsPerRoom: MAX_SEATS_PER_ROOM,
      emptyRoomTtlMs: EMPTY_ROOM_TTL_MS,
      byCategory,
    };
  }
}
