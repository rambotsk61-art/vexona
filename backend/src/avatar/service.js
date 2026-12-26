/**
 * LOBIYOGO — Avatar Studio, Unique Public ID, Inventory, Combinations, Photo Switch & XP Rewards Service
 */

import crypto from 'node:crypto';
import {
  AVATAR_PRODUCTS,
  AVATAR_CATEGORIES,
  ACCESS_TYPES,
  RARITY_LEVELS,
  levelFromXp,
  xpRequiredForLevel,
} from './catalog.js';

function httpError(status, code, message) {
  const err = new Error(message || code);
  err.status = status;
  err.code = code;
  return err;
}

const PUBLIC_ID_ALPHA = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

export class AvatarProfileService {
  constructor(roomSvc = null) {
    this.roomSvc = roomSvc;
    this.products = new Map(AVATAR_PRODUCTS.map(p => [p.product_id, { ...p, is_active: true }]));
    this.publicIdByUser = new Map();       // user_id -> #XXXXXXXX
    this.userByPublicId = new Map();       // #XXXXXXXX -> user_id
    this.profiles = new Map();             // user_id -> { level, xp, active_profile_type, profile_photo_url, username }
    this.avatars = new Map();              // user_id -> avatar config object
    this.inventory = new Map();            // user_id -> Map<product_id, { acquisition_type, acquired_at }>
    this.combinations = new Map();         // user_id -> [{ combination_id, name, config, created_at, updated_at }]
    this.buyIdempotency = new Map();       // `${userId}:${key}` -> result
    this.xpNotifications = new Map();      // user_id -> [{ id, level, unlockedProducts, created_at }]
  }

  _ensureProfile(userId, username = '') {
    let p = this.profiles.get(userId);
    if (!p) {
      const publicId = this.getOrCreatePublicId(userId);
      p = {
        user_id: userId,
        unique_public_id: publicId,
        username: username || '',
        level: 1,
        xp: 0,
        active_profile_type: 'avatar',
        profile_photo_url: null,
        updated_at: new Date().toISOString(),
      };
      this.profiles.set(userId, p);
    }
    if (!this.inventory.has(userId)) {
      const inv = new Map();
      const nowIso = new Date().toISOString();
      for (const prod of this.products.values()) {
        if (prod.access_type === 'free') {
          inv.set(prod.product_id, { acquisition_type: 'free', acquired_at: nowIso });
        }
      }
      this.inventory.set(userId, inv);
    }
    if (!this.avatars.has(userId)) {
      this.avatars.set(userId, {
        face_id: 'face_oval',
        eyes_id: 'eyes_almond',
        eyebrows_id: 'brow_natural',
        nose_id: 'nose_small',
        mouth_id: 'mouth_smile',
        hair_id: 'hair_short',
        facial_hair_id: 'beard_none',
        hat_id: 'hat_none',
        top_id: 'top_tshirt',
        pants_id: 'pants_jeans',
        shoes_id: 'shoes_sneaker',
        accessory_id: 'acc_none',
        frame_id: 'frame_classic',
        background_id: 'bg_studio_dark',
      });
    }
    return p;
  }

  getOrCreatePublicId(userId) {
    if (this.publicIdByUser.has(userId)) return this.publicIdByUser.get(userId);
    for (let attempt = 0; attempt < 30; attempt++) {
      const bytes = crypto.randomBytes(8);
      let raw = '';
      for (let i = 0; i < 8; i++) raw += PUBLIC_ID_ALPHA[bytes[i] % PUBLIC_ID_ALPHA.length];
      const pid = `#${raw}`;
      if (!this.userByPublicId.has(pid)) {
        this.publicIdByUser.set(userId, pid);
        this.userByPublicId.set(pid, userId);
        return pid;
      }
    }
    const fallback = `#${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    this.publicIdByUser.set(userId, fallback);
    this.userByPublicId.set(fallback, userId);
    return fallback;
  }

  searchByPublicId(rawQuery) {
    const clean = String(rawQuery || '').trim().toUpperCase();
    if (!clean) throw httpError(400, 'id_required', 'Kullanıcı ID gerekli.');
    const normalized = clean.startsWith('#') ? clean : `#${clean}`;
    const uid = this.userByPublicId.get(normalized);
    if (!uid) throw httpError(404, 'user_not_found', 'Bu ID ile eşleşen kullanıcı bulunamadı.');
    const p = this._ensureProfile(uid);
    return {
      user_id: uid,
      unique_public_id: p.unique_public_id,
      username: p.username,
      level: p.level,
      active_profile_type: p.active_profile_type,
      profile_photo_url: p.profile_photo_url,
    };
  }

  /* ---- Catalog & Ownership ---- */

  _hasAccess(userId, productId) {
    const prod = this.products.get(productId);
    if (!prod) return false;
    const inv = this.inventory.get(userId);
    if (inv && inv.has(productId)) return true; // Permanent ownership preserved even if admin changes access_type!
    if (prod.access_type === 'free') return true;
    const p = this._ensureProfile(userId);
    if (prod.access_type === 'level' && p.level >= prod.required_level) return true;
    return false;
  }

  getCatalog({ userId = null, category = '', accessType = '', rarity = '', search = '', ownedOnly = false } = {}) {
    const profile = userId ? this._ensureProfile(userId) : null;
    const q = String(search || '').trim().toLowerCase();
    let list = [...this.products.values()].filter(p => p.is_active);
    if (category) list = list.filter(p => p.category_id === category);
    if (accessType) list = list.filter(p => p.access_type === accessType);
    if (rarity) list = list.filter(p => p.rarity === rarity);
    if (q) list = list.filter(p => p.product_name.toLowerCase().includes(q));

    const mapped = list.map(prod => {
      const owned = userId ? this._hasAccess(userId, prod.product_id) : prod.access_type === 'free';
      return {
        ...prod,
        owned,
        locked: !owned,
        user_level: profile ? profile.level : 1,
      };
    });
    return {
      categories: AVATAR_CATEGORIES,
      products: ownedOnly ? mapped.filter(p => p.owned) : mapped,
    };
  }

  purchaseProduct({ userId, productId, idempotencyKey = null, nowMs = Date.now() }) {
    if (!userId) throw httpError(401, 'auth_required', 'Giriş yapmanız gerekiyor.');
    this._ensureProfile(userId);
    const prod = this.products.get(String(productId || ''));
    if (!prod || !prod.is_active) throw httpError(404, 'product_not_found', 'Ürün bulunamadı.');

    if (idempotencyKey) {
      const ck = `${userId}:${idempotencyKey}`;
      if (this.buyIdempotency.has(ck)) return { ...this.buyIdempotency.get(ck), replayed: true };
    }

    const inv = this.inventory.get(userId);
    if (inv.has(prod.product_id)) {
      throw httpError(409, 'already_owned', 'Bu ürüne zaten sahipsiniz.');
    }
    if (prod.access_type === 'free') {
      inv.set(prod.product_id, { acquisition_type: 'free', acquired_at: new Date(nowMs).toISOString() });
      return { ok: true, product: prod, goldBalance: this.roomSvc ? this.roomSvc.getGoldBalance(userId) : 0 };
    }
    if (prod.access_type === 'level') {
      const p = this._ensureProfile(userId);
      if (p.level < prod.required_level) {
        throw httpError(403, 'level_locked', `Bu ürün için Seviye ${prod.required_level} gereklidir.`);
      }
      inv.set(prod.product_id, { acquisition_type: 'level_reward', acquired_at: new Date(nowMs).toISOString() });
      return { ok: true, product: prod, goldBalance: this.roomSvc ? this.roomSvc.getGoldBalance(userId) : 0 };
    }

    // Gold purchase: ALWAYS use server-side price, atomic debit via RoomService gold ledger
    if (!this.roomSvc) throw httpError(500, 'ledger_unavailable', 'Altın sistemi kullanılamıyor.');
    const tx = this.roomSvc._debitGoldAtomic(userId, prod.price, prod.product_id, 'avatar_purchase', nowMs);
    inv.set(prod.product_id, { acquisition_type: 'gold_purchase', acquired_at: new Date(nowMs).toISOString() });

    const out = {
      ok: true,
      product: { ...prod, owned: true },
      goldBalance: this.roomSvc.getGoldBalance(userId),
      transaction: tx,
    };
    if (idempotencyKey) this.buyIdempotency.set(`${userId}:${idempotencyKey}`, out);
    return out;
  }

  /* ---- XP & Automatic Level Reward Unlocks ---- */

  awardXp({ userId, amount, source = 'quest', nowMs = Date.now() }) {
    const p = this._ensureProfile(userId);
    const amt = Math.max(0, Math.min(50000, parseInt(amount, 10) || 0));
    if (amt <= 0) throw httpError(400, 'invalid_xp', 'Geçersiz XP miktarı.');

    const oldLevel = p.level;
    p.xp += amt;
    const newLevel = levelFromXp(p.xp);
    p.level = newLevel;
    p.updated_at = new Date(nowMs).toISOString();

    const unlocked = [];
    if (newLevel > oldLevel) {
      const inv = this.inventory.get(userId);
      for (const prod of this.products.values()) {
        if (prod.access_type === 'level' && prod.required_level <= newLevel && !inv.has(prod.product_id)) {
          inv.set(prod.product_id, { acquisition_type: 'level_reward', acquired_at: p.updated_at });
          unlocked.push(prod);
        }
      }
      const list = this.xpNotifications.get(userId) || [];
      list.unshift({
        id: crypto.randomUUID(),
        oldLevel,
        newLevel,
        unlockedProducts: unlocked.map(u => ({ product_id: u.product_id, product_name: u.product_name })),
        created_at: p.updated_at,
      });
      this.xpNotifications.set(userId, list);
    }

    return {
      ok: true,
      source,
      xp: p.xp,
      level: p.level,
      nextLevelXp: xpRequiredForLevel(p.level + 1),
      leveledUp: newLevel > oldLevel,
      unlockedProducts: unlocked,
    };
  }

  /* ---- Avatar Save & Combinations ---- */

  _validateConfigOwnership(userId, config) {
    for (const [key, val] of Object.entries(config || {})) {
      if (!val || typeof val !== 'string') continue;
      if (this.products.has(val) && !this._hasAccess(userId, val)) {
        throw httpError(403, 'item_not_owned', `Sahip olmadığınız bir ürünü (${val}) kaydedemezsiniz.`);
      }
    }
  }

  saveAvatar({ userId, config }) {
    this._ensureProfile(userId);
    this._validateConfigOwnership(userId, config);
    const merged = { ...this.avatars.get(userId), ...config, updated_at: new Date().toISOString() };
    this.avatars.set(userId, merged);
    return { ok: true, avatar: merged };
  }

  saveCombination({ userId, name, config }) {
    this._ensureProfile(userId);
    const cleanName = String(name || '').trim().slice(0, 40);
    if (!cleanName) throw httpError(400, 'name_required', 'Kombinasyon adı zorunludur.');
    this._validateConfigOwnership(userId, config);
    const list = this.combinations.get(userId) || [];
    const nowIso = new Date().toISOString();
    const combo = {
      combination_id: crypto.randomUUID(),
      user_id: userId,
      combination_name: cleanName,
      avatar_configuration: { ...this.avatars.get(userId), ...config },
      created_at: nowIso,
      updated_at: nowIso,
    };
    list.unshift(combo);
    this.combinations.set(userId, list);
    return { ok: true, combination: combo };
  }

  applyCombination({ userId, combinationId }) {
    this._ensureProfile(userId);
    const list = this.combinations.get(userId) || [];
    const combo = list.find(c => c.combination_id === combinationId);
    if (!combo) throw httpError(404, 'combination_not_found', 'Kombinasyon bulunamadı.');
    this._validateConfigOwnership(userId, combo.avatar_configuration);
    this.avatars.set(userId, { ...combo.avatar_configuration, updated_at: new Date().toISOString() });
    return { ok: true, avatar: this.avatars.get(userId), combination: combo };
  }

  deleteCombination({ userId, combinationId }) {
    const list = this.combinations.get(userId) || [];
    const next = list.filter(c => c.combination_id !== combinationId);
    if (next.length === list.length) throw httpError(404, 'combination_not_found', 'Kombinasyon bulunamadı.');
    this.combinations.set(userId, next);
    return { ok: true };
  }

  /* ---- Real Profile Photo vs Avatar Switch (Independent Storage!) ---- */

  setProfilePhoto({ userId, photoUrl }) {
    const p = this._ensureProfile(userId);
    const clean = String(photoUrl || '').trim();
    if (!clean || (!clean.startsWith('https://') && !clean.startsWith('data:image/'))) {
      throw httpError(400, 'invalid_photo', 'Geçersiz görsel formatı.');
    }
    if (clean.length > 2_500_000) {
      throw httpError(413, 'photo_too_large', 'Fotoğraf boyutu sınırı aşıldı.');
    }
    p.profile_photo_url = clean;
    p.active_profile_type = 'photo';
    p.updated_at = new Date().toISOString();
    // Saved avatar configuration is NEVER erased!
    return { ok: true, profile: p, avatarPreserved: Boolean(this.avatars.get(userId)) };
  }

  setActiveProfileType({ userId, type }) {
    const p = this._ensureProfile(userId);
    if (type !== 'avatar' && type !== 'photo') throw httpError(400, 'invalid_type', 'Geçersiz profil görünüm türü.');
    if (type === 'photo' && !p.profile_photo_url) throw httpError(400, 'no_photo_uploaded', 'Önce bir profil fotoğrafı yüklemelisiniz.');
    p.active_profile_type = type;
    p.updated_at = new Date().toISOString();
    return { ok: true, profile: p };
  }

  removeProfilePhoto({ userId }) {
    const p = this._ensureProfile(userId);
    p.profile_photo_url = null;
    p.active_profile_type = 'avatar';
    p.updated_at = new Date().toISOString();
    return { ok: true, profile: p };
  }

  getMyState(userId) {
    const p = this._ensureProfile(userId);
    const inv = this.inventory.get(userId);
    return {
      profile: p,
      avatar: this.avatars.get(userId),
      inventory: [...inv.entries()].map(([product_id, meta]) => ({ product_id, ...meta })),
      combinations: this.combinations.get(userId) || [],
      levelNotifications: this.xpNotifications.get(userId) || [],
      nextLevelXp: xpRequiredForLevel(p.level + 1),
    };
  }

  /* ---- Admin Live Product Management (Preserves Existing Inventory Ownership!) ---- */

  adminUpsertProduct({ actorIsAdmin, product }) {
    if (!actorIsAdmin) throw httpError(403, 'forbidden', 'Yalnızca yönetici ürün ekleyebilir veya düzenleyebilir.');
    const id = String(product?.product_id || '').trim();
    const name = String(product?.product_name || '').trim().slice(0, 64);
    const cat = String(product?.category_id || '');
    const access = String(product?.access_type || 'free');
    const rarity = String(product?.rarity || 'standard');
    if (!id || !name) throw httpError(400, 'invalid_product', 'Ürün ID ve adı zorunludur.');
    if (!AVATAR_CATEGORIES.some(c => c.id === cat)) throw httpError(400, 'invalid_category', 'Geçersiz kategori.');
    if (!ACCESS_TYPES.includes(access)) throw httpError(400, 'invalid_access_type', 'Geçersiz erişim türü.');
    if (!RARITY_LEVELS.includes(rarity)) throw httpError(400, 'invalid_rarity', 'Geçersiz nadirlik.');

    const record = {
      product_id: id,
      product_name: name,
      category_id: cat,
      access_type: access,
      price: access === 'gold' ? Math.max(0, parseInt(product?.price, 10) || 0) : 0,
      required_level: access === 'level' ? Math.max(1, parseInt(product?.required_level, 10) || 1) : 1,
      rarity,
      is_active: product?.is_active !== undefined ? Boolean(product.is_active) : true,
    };
    this.products.set(id, record);
    return { ok: true, product: record };
  }
}
