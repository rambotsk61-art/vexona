/**
 * LOBIYOGO — Category-Isolated Chat Room, Owner Authority, Moderation, Design Store & Gold Service
 *
 * Enforces ALL core rules on the backend:
 * 1. 6 completely isolated categories (no cross-category listing/matching/join).
 * 2. Globally unique internal room_id + collision-free shareable public_room_code.
 * 3. Max 4 active/empty rooms per owner across ALL categories (atomic under concurrency).
 * 4. No global cap on total rooms across the platform (indexed & paginated).
 * 5. Unused or completely empty rooms auto-close after 24h (server clock) via scheduled job.
 * 6. Owner-only authority (kick, independent voice mute, text mute, mini chat block, seat lock, resize 4..12).
 * 7. Atomic Gold Economy: 10 Gold room creation fee (non-refundable), 30-item Background Store & inventory.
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
import {
  ROOM_CREATION_FEE_GOLD,
  ROOM_BACKGROUNDS,
} from './backgrounds.js';

function httpError(status, code, message) {
  const err = new Error(message || code);
  err.status = status;
  err.code = code;
  return err;
}

export class RoomService {
  constructor(ledger = null) {
    this.ledger = ledger;
    this.roomsById = new Map();            // room_id -> room object
    this.roomsByCode = new Map();          // public_room_code -> room_id
    this.categoryIndex = new Map();        // category_id -> Set<room_id> (active/empty only)
    this.ownerIndex = new Map();           // owner_user_id -> Set<room_id> (active/empty only)
    this.participants = new Map();         // room_id -> Set<user_id>
    this.moderation = new Map();           // room_id -> { voiceMuted, textMuted, miniChatBlocked, lockedSeats }
    this.messages = new Map();             // room_id -> [{ id, userId, channel, text, created_at }]
    this.goldBalances = new Map();         // user_id -> integer gold (when standalone)
    this.goldTransactions = [];            // immutable transaction ledger
    this.createIdempotency = new Map();    // `${userId}:${key}` -> serialized room
    this.buyIdempotency = new Map();       // `${userId}:${key}` -> purchase result
    this.ownedBackgrounds = new Map();     // user_id -> Set<bg_id>
    this.bgCatalog = new Map(ROOM_BACKGROUNDS.map(b => [b.id, { ...b }]));
    this.events = [];                      // append-only audit trail

    for (const c of ROOM_CATEGORIES) {
      this.categoryIndex.set(c.id, new Set());
    }
  }

  /* ---- Unified Single Currency: Lobby Gold (atomic, server-validated, non-negative) ---- */

  getGoldBalance(userId) {
    if (!userId) return 0;
    if (this.ledger) {
      return this.ledger.getBalance(`user:${userId}`);
    }
    return this.goldBalances.get(userId) || 0;
  }

  getLobbyGoldBalance(userId) {
    return this.getGoldBalance(userId);
  }

  migrateLegacyGoldToLobbyGold(userId, nowMs = Date.now()) {
    if (!userId || !this.ledger) return { ok: true, migratedAmount: 0, lobbyGoldBalance: this.getGoldBalance(userId) };
    const legacyBal = this.ledger.getBalance(`gold:${userId}`);
    if (legacyBal <= 0) return { ok: true, migratedAmount: 0, lobbyGoldBalance: this.getGoldBalance(userId) };
    this.ledger.postEntry({
      debitAccount: `gold:${userId}`,
      creditAccount: `user:${userId}`,
      amount: legacyBal,
      kind: 'currency_migration_lobby_gold',
      refId: `migrate:${userId}`,
    });
    const next = this.ledger.getBalance(`user:${userId}`);
    this.goldTransactions.unshift({
      id: crypto.randomUUID(),
      user_id: userId,
      tx_type: 'currency_migration_lobby_gold',
      currency: 'Lobby Gold',
      amount: legacyBal,
      prev_balance: next - legacyBal,
      new_balance: next,
      ref_id: `migrate:${userId}`,
      created_at: new Date(nowMs).toISOString(),
    });
    return { ok: true, migratedAmount: legacyBal, lobbyGoldBalance: next };
  }

  creditGold(userId, amount, refId = 'grant', txType = 'lobby_gold_credit', nowMs = Date.now()) {
    const amt = Number(amount);
    if (!userId || !Number.isInteger(amt) || amt <= 0) {
      throw httpError(400, 'invalid_lobby_gold_amount', 'Geçersiz Lobby Gold miktarı.');
    }
    const prev = this.getGoldBalance(userId);
    let next;
    if (this.ledger) {
      this.ledger.postEntry({
        debitAccount: 'platform:lobby_gold_treasury',
        creditAccount: `user:${userId}`,
        amount: amt,
        kind: txType,
        refId: String(refId),
      });
      next = this.ledger.getBalance(`user:${userId}`);
    } else {
      next = prev + amt;
      this.goldBalances.set(userId, next);
    }
    const tx = {
      id: crypto.randomUUID(),
      user_id: userId,
      tx_type: txType,
      currency: 'Lobby Gold',
      amount: amt,
      prev_balance: prev,
      new_balance: next,
      ref_id: String(refId),
      created_at: new Date(nowMs).toISOString(),
    };
    this.goldTransactions.unshift(tx);
    return tx;
  }

  _debitGoldAtomic(userId, amount, refId, txType, nowMs = Date.now()) {
    const amt = Number(amount);
    const prev = this.getGoldBalance(userId);
    if (!Number.isInteger(amt) || amt <= 0) {
      throw httpError(400, 'invalid_lobby_gold_amount', 'Geçersiz Lobby Gold miktarı.');
    }
    if (prev < amt) {
      throw httpError(402, 'insufficient_lobby_gold', `Yeterli Lobby Gold yok. Gerekli: ${amt} Lobby Gold, mevcut: ${prev} Lobby Gold.`);
    }
    let next;
    if (this.ledger) {
      this.ledger.postEntry({
        debitAccount: `user:${userId}`,
        creditAccount: 'platform:lobby_gold_revenue',
        amount: amt,
        kind: txType,
        refId: String(refId),
      });
      next = this.ledger.getBalance(`user:${userId}`);
    } else {
      next = prev - amt;
      this.goldBalances.set(userId, next);
    }
    const tx = {
      id: crypto.randomUUID(),
      user_id: userId,
      tx_type: txType,
      currency: 'Lobby Gold',
      amount: -amt,
      prev_balance: prev,
      new_balance: next,
      ref_id: String(refId),
      created_at: new Date(nowMs).toISOString(),
    };
    this.goldTransactions.unshift(tx);
    return tx;
  }

  listGoldTransactions(userId, limit = 50) {
    return this.goldTransactions.filter(t => t.user_id === userId).slice(0, limit);
  }

  /* ---- Background Design Store & Inventory ---- */

  listBackgrounds(userId = null) {
    const owned = userId ? (this.ownedBackgrounds.get(userId) || new Set()) : new Set();
    return [...this.bgCatalog.values()].map(b => ({
      ...b,
      owned: owned.has(b.id),
    }));
  }

  getUserBackgrounds(userId) {
    const owned = this.ownedBackgrounds.get(userId) || new Set();
    return [...owned].map(id => this.bgCatalog.get(id)).filter(Boolean);
  }

  adminUpdateBackgroundPrice(backgroundId, priceGold) {
    const bg = this.bgCatalog.get(backgroundId);
    if (!bg) throw httpError(404, 'background_not_found', 'Arka plan bulunamadı.');
    const p = Number(priceGold);
    if (!Number.isInteger(p) || p < 0 || p > 100000) {
      throw httpError(400, 'invalid_price', 'Geçersiz fiyat.');
    }
    bg.priceGold = p;
    return { ...bg };
  }

  buyBackground({ userId, backgroundId, idempotencyKey = null, nowMs = Date.now() }) {
    if (!userId) throw httpError(401, 'auth_required', 'Giriş yapmanız gerekiyor.');
    const bg = this.bgCatalog.get(String(backgroundId || ''));
    if (!bg) throw httpError(404, 'background_not_found', 'Arka plan bulunamadı.');

    if (idempotencyKey) {
      const ck = `${userId}:${idempotencyKey}`;
      if (this.buyIdempotency.has(ck)) return { ...this.buyIdempotency.get(ck), replayed: true };
    }

    const owned = this.ownedBackgrounds.get(userId) || new Set();
    if (owned.has(bg.id)) {
      throw httpError(409, 'already_owned', 'Bu arka plana zaten sahipsiniz.');
    }

    const tx = this._debitGoldAtomic(userId, bg.priceGold, bg.id, 'background_purchase', nowMs);
    owned.add(bg.id);
    this.ownedBackgrounds.set(userId, owned);

    const res = {
      ok: true,
      background: { ...bg, owned: true },
      goldBalance: this.getGoldBalance(userId),
      transaction: tx,
    };
    if (idempotencyKey) this.buyIdempotency.set(`${userId}:${idempotencyKey}`, res);
    return res;
  }

  setRoomBackground({ ownerUserId, roomId, backgroundId }) {
    const room = this._requireRoomOwner(ownerUserId, roomId);
    const bgId = String(backgroundId || '');
    const bg = this.bgCatalog.get(bgId);
    if (!bg) throw httpError(404, 'background_not_found', 'Arka plan bulunamadı.');

    const owned = this.ownedBackgrounds.get(ownerUserId) || new Set();
    if (!owned.has(bg.id)) {
      throw httpError(403, 'background_not_owned', 'Bu arka planı kullanmak için önce satın almalısınız.');
    }

    room.background_id = bg.id;
    room.cover = bg.image;
    this._recordEvent(room.room_id, 'background_changed', ownerUserId, { background_id: bg.id });
    return { ok: true, room: this._serialize(room), background: { ...bg, owned: true } };
  }

  /* ---- Internal Helpers ---- */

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

  _ensureMod(roomId) {
    let m = this.moderation.get(roomId);
    if (!m) {
      m = {
        voiceMuted: new Set(),
        textMuted: new Set(),
        miniChatBlocked: new Set(),
        lockedSeats: new Set(),
      };
      this.moderation.set(roomId, m);
    }
    return m;
  }

  _requireRoomOwner(userId, roomId) {
    if (!userId) throw httpError(401, 'auth_required', 'Giriş yapmanız gerekiyor.');
    const room = this.roomsById.get(roomId);
    if (!room) throw httpError(404, 'room_not_found', 'Oda bulunamadı.');
    if (room.room_status === 'closed' || room.room_status === 'deleted') {
      throw httpError(410, 'room_inactive', 'Oda artık aktif değil.');
    }
    if (room.owner_user_id !== userId) {
      throw httpError(403, 'forbidden', 'Bu işlem için oda sahibi yetkisi gerekiyor.');
    }
    return room;
  }

  _isRoomExpired(room, nowMs) {
    if (!room) return false;
    if (room.room_status === 'closed' || room.room_status === 'deleted') return true;
    if (room.empty_since) {
      const elapsed = nowMs - Date.parse(room.empty_since);
      if (elapsed >= EMPTY_ROOM_TTL_MS) return true;
    }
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
    const extra = crypto.randomBytes(6).toString('hex').toUpperCase();
    return `${prefix}-${extra}`;
  }

  _serialize(room) {
    const pSet = this.participants.get(room.room_id);
    const liveCount = pSet ? pSet.size : room.participant_count;
    const mod = this._ensureMod(room.room_id);
    return {
      room_id: room.room_id,
      public_room_code: room.public_room_code,
      category_id: room.category_id,
      owner_user_id: room.owner_user_id,
      room_name: room.room_name,
      description: room.description,
      room_status: room.room_status,
      participant_count: liveCount,
      participants: pSet ? [...pSet] : [],
      max_users: room.max_users,
      auto_match: room.auto_match,
      is_private: room.is_private,
      rules: room.rules,
      background_id: room.background_id || null,
      cover: room.cover || null,
      locked_seats: [...mod.lockedSeats],
      voice_muted_users: [...mod.voiceMuted],
      text_muted_users: [...mod.textMuted],
      mini_chat_blocked_users: [...mod.miniChatBlocked],
      created_at: room.created_at,
      last_activity_at: room.last_activity_at,
      empty_since: room.empty_since,
      closed_at: room.closed_at,
    };
  }

  /* ---- Core Room Operations ---- */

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
    chargeFee = false,
    idempotencyKey = null,
    nowMs = Date.now(),
  }) {
    if (!ownerUserId) throw httpError(401, 'auth_required', 'Giriş yapmanız gerekiyor.');
    if (!isValidCategoryId(categoryId)) throw httpError(400, 'invalid_category', 'Geçersiz kategori seçildi.');

    const cleanName = String(roomName || '').trim().slice(0, 64);
    if (!cleanName) throw httpError(400, 'invalid_room_name', 'Oda adı gerekli.');

    // Idempotency guard: duplicate create request never charges twice or opens 2 rooms
    if (idempotencyKey) {
      const ck = `${ownerUserId}:${idempotencyKey}`;
      if (this.createIdempotency.has(ck)) return this.createIdempotency.get(ck);
    }

    // Free any expired rooms belonging to this owner before checking quota
    this.runCleanupForOwner(ownerUserId, nowMs);

    // Check 4-room cap BEFORE charging any fee so capped users never lose gold
    const ownSet = this.ownerIndex.get(ownerUserId) || new Set();
    if (ownSet.size >= MAX_ROOMS_PER_USER) {
      throw httpError(
        409,
        'max_rooms_reached',
        `Her kullanıcı tüm kategoriler toplamında en fazla ${MAX_ROOMS_PER_USER} aktif oda oluşturabilir.`
      );
    }

    // Pre-check gold balance before creating room
    if (chargeFee && this.getGoldBalance(ownerUserId) < ROOM_CREATION_FEE_GOLD) {
      throw httpError(
        402,
        'insufficient_gold',
        `Oda açmak için ${ROOM_CREATION_FEE_GOLD} Altın gerekli. Mevcut bakiyeniz: ${this.getGoldBalance(ownerUserId)} Altın.`
      );
    }

    const cappedMax = Math.min(12, Math.max(2, parseInt(maxUsers, 10) || MAX_SEATS_PER_ROOM));
    const roomId = crypto.randomUUID();
    const publicRoomCode = this._generateUniqueCode(categoryId);
    const nowIso = new Date(nowMs).toISOString();

    // Atomic fee debit (non-refundable service fee)
    if (chargeFee) {
      this._debitGoldAtomic(ownerUserId, ROOM_CREATION_FEE_GOLD, roomId, 'room_creation_fee', nowMs);
    }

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
      background_id: null,
      cover: null,
      ever_used: false,
      created_at: nowIso,
      last_activity_at: nowIso,
      empty_since: startEmpty ? nowIso : null,
      closed_at: null,
    };

    this.roomsById.set(roomId, room);
    this.roomsByCode.set(publicRoomCode, roomId);
    this.participants.set(roomId, pSet);
    this._ensureMod(roomId);
    this.messages.set(roomId, []);
    this.categoryIndex.get(categoryId).add(roomId);
    ownSet.add(roomId);
    this.ownerIndex.set(ownerUserId, ownSet);

    this._recordEvent(roomId, 'created', ownerUserId, { category_id: categoryId, public_room_code: publicRoomCode, feeGold: chargeFee ? ROOM_CREATION_FEE_GOLD : 0 }, nowMs);
    const serialized = this._serialize(room);
    if (idempotencyKey) this.createIdempotency.set(`${ownerUserId}:${idempotencyKey}`, serialized);
    return serialized;
  }

  /* ---- Owner-Only Moderation & Seat Controls ---- */

  moderateUser({ ownerUserId, roomId, targetUserId, action, nowMs = Date.now() }) {
    const room = this._requireRoomOwner(ownerUserId, roomId);
    const target = String(targetUserId || '');
    if (!target) throw httpError(400, 'invalid_target', 'Hedef kullanıcı belirtilmedi.');
    const mod = this._ensureMod(roomId);

    switch (action) {
      case 'kick': {
        if (target === ownerUserId) {
          throw httpError(400, 'cannot_kick_owner', 'Oda sahibi kendi hesabını odadan çıkaramaz.');
        }
        const pSet = this.participants.get(roomId);
        if (pSet && pSet.has(target)) {
          pSet.delete(target);
          room.participant_count = pSet.size;
          room.last_activity_at = new Date(nowMs).toISOString();
          if (room.participant_count === 0) {
            room.room_status = 'empty';
            room.empty_since = new Date(nowMs).toISOString();
          }
        }
        this._recordEvent(roomId, 'user_kicked', ownerUserId, { targetUserId: target }, nowMs);
        break;
      }
      case 'voice_mute':
        mod.voiceMuted.add(target);
        this._recordEvent(roomId, 'voice_muted', ownerUserId, { targetUserId: target }, nowMs);
        break;
      case 'voice_unmute':
        mod.voiceMuted.delete(target);
        this._recordEvent(roomId, 'voice_unmuted', ownerUserId, { targetUserId: target }, nowMs);
        break;
      case 'text_mute':
        mod.textMuted.add(target);
        this._recordEvent(roomId, 'text_muted', ownerUserId, { targetUserId: target }, nowMs);
        break;
      case 'text_unmute':
        mod.textMuted.delete(target);
        this._recordEvent(roomId, 'text_unmuted', ownerUserId, { targetUserId: target }, nowMs);
        break;
      case 'mini_chat_block':
        mod.miniChatBlocked.add(target);
        this._recordEvent(roomId, 'mini_chat_blocked', ownerUserId, { targetUserId: target }, nowMs);
        break;
      case 'mini_chat_unblock':
        mod.miniChatBlocked.delete(target);
        this._recordEvent(roomId, 'mini_chat_unblocked', ownerUserId, { targetUserId: target }, nowMs);
        break;
      default:
        throw httpError(400, 'invalid_action', 'Geçersiz moderasyon işlemi.');
    }

    return { ok: true, action, targetUserId: target, room: this._serialize(room) };
  }

  isVoiceMuted(roomId, userId) {
    const mod = this.moderation.get(roomId);
    return Boolean(mod && mod.voiceMuted.has(userId));
  }

  postRoomMessage({ userId, roomId, channel = 'chat', text, nowMs = Date.now() }) {
    if (!userId) throw httpError(401, 'auth_required', 'Giriş yapmanız gerekiyor.');
    const room = this.roomsById.get(roomId);
    if (!room) throw httpError(404, 'room_not_found', 'Oda bulunamadı.');
    if (room.room_status === 'closed' || room.room_status === 'deleted') {
      throw httpError(410, 'room_inactive', 'Oda artık aktif değil.');
    }

    const cleanText = String(text || '').trim().slice(0, 500);
    if (!cleanText) throw httpError(400, 'empty_message', 'Mesaj boş olamaz.');
    if (channel !== 'chat' && channel !== 'mini_chat') {
      throw httpError(400, 'invalid_channel', 'Geçersiz sohbet kanalı.');
    }

    const mod = this._ensureMod(roomId);
    if (channel === 'chat' && mod.textMuted.has(userId)) {
      throw httpError(403, 'text_muted', 'Bu odada yazılı sohbetiniz oda sahibi tarafından susturuldu.');
    }
    if (channel === 'mini_chat' && mod.miniChatBlocked.has(userId)) {
      throw httpError(403, 'mini_chat_blocked', 'Bu odada mini chat mesajı göndermeniz engellendi.');
    }

    const msg = {
      id: crypto.randomUUID(),
      user_id: userId,
      channel,
      text: cleanText,
      created_at: new Date(nowMs).toISOString(),
    };
    const list = this.messages.get(roomId) || [];
    list.push(msg);
    if (list.length > 200) list.shift();
    this.messages.set(roomId, list);
    room.last_activity_at = msg.created_at;
    room.ever_used = true;
    return { ok: true, message: msg };
  }

  toggleSeatLock({ ownerUserId, roomId, seatIndex }) {
    const room = this._requireRoomOwner(ownerUserId, roomId);
    const idx = parseInt(seatIndex, 10);
    if (!Number.isInteger(idx) || idx < 0 || idx >= room.max_users) {
      throw httpError(400, 'invalid_seat_index', 'Geçersiz koltuk numarası.');
    }
    const mod = this._ensureMod(roomId);
    let locked;
    if (mod.lockedSeats.has(idx)) {
      mod.lockedSeats.delete(idx);
      locked = false;
    } else {
      mod.lockedSeats.add(idx);
      locked = true;
    }
    this._recordEvent(roomId, locked ? 'seat_locked' : 'seat_unlocked', ownerUserId, { seatIndex: idx });
    return { ok: true, seatIndex: idx, locked, room: this._serialize(room) };
  }

  resizeSeats({ ownerUserId, roomId, newMaxUsers }) {
    const room = this._requireRoomOwner(ownerUserId, roomId);
    const next = parseInt(newMaxUsers, 10);
    if (!Number.isInteger(next) || next < 2 || next > 12) {
      throw httpError(400, 'invalid_seat_count', 'Koltuk sayısı 2 ile 12 arasında olmalıdır.');
    }
    const pSet = this.participants.get(roomId) || new Set();
    if (next < pSet.size) {
      throw httpError(
        409,
        'seats_occupied_below_target',
        `Dolu koltuk sayısı (${pSet.size}) hedef koltuk sayısından (${next}) fazla. Önce oyuncular ayrılmalıdır.`
      );
    }
    room.max_users = next;
    const mod = this._ensureMod(roomId);
    for (const idx of [...mod.lockedSeats]) {
      if (idx >= next) mod.lockedSeats.delete(idx);
    }
    this._recordEvent(roomId, 'seats_resized', ownerUserId, { max_users: next });
    return { ok: true, room: this._serialize(room) };
  }

  /* ---- Listing, Matchmaking, Join, Leave, Delete ---- */

  listRooms({ categoryId, page = 1, pageSize = 20, nowMs = Date.now() }) {
    if (!isValidCategoryId(categoryId)) throw httpError(400, 'invalid_category', 'Geçersiz kategori seçildi.');
    const safePage = Math.max(1, parseInt(page, 10) || 1);
    const safeSize = Math.min(100, Math.max(1, parseInt(pageSize, 10) || 20));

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
    if (!room) throw httpError(404, 'room_not_found', 'Oda bulunamadı.');
    if (!isValidCategoryId(categoryId) || room.category_id !== categoryId) {
      throw httpError(403, 'category_mismatch', 'Bu oda farklı bir kategoriye ait.');
    }
    if (room.room_status === 'closed' || room.room_status === 'deleted') {
      throw httpError(410, 'room_inactive', 'Oda artık aktif değil.');
    }
    if (this._isRoomExpired(room, nowMs)) {
      this._closeRoomInternal(room, 'auto_expired_24h', null, nowMs);
      throw httpError(410, 'room_inactive', 'Oda artık aktif değil.');
    }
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
    room.empty_since = null;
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
    // Non-refundable 10 Gold room creation fee is intentionally NOT refunded here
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
      roomCreationFeeGold: ROOM_CREATION_FEE_GOLD,
      emptyRoomTtlMs: EMPTY_ROOM_TTL_MS,
      byCategory,
    };
  }
}
