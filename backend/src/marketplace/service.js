import crypto from 'node:crypto';

function httpError(status, code, message) {
  const err = new Error(message || code);
  err.status = status;
  err.code = code;
  return err;
}

export const DEFAULT_LISTING_PACKAGES = [
  { id: 'pkg_24h', label: '24 Saat (1 Gün)', durationHours: 24, feeGold: 300, badge: 'Hızlı' },
  { id: 'pkg_48h', label: '48 Saat (2 Gün)', durationHours: 48, feeGold: 500, badge: 'Popüler' },
  { id: 'pkg_7d', label: '7 Gün (168 Saat)', durationHours: 168, feeGold: 1400, badge: 'En Uzun' },
];

export const MARKETPLACE_GAMES = [
  { id: 'pubg_mobile', name: 'PUBG Mobile', icon: '🪂', allowed: true, policyNote: '' },
  { id: 'valorant', name: 'Valorant', icon: '🎯', allowed: true, policyNote: '' },
  { id: 'mobile_legends', name: 'Mobile Legends', icon: '⚔️', allowed: true, policyNote: '' },
  { id: 'clash_of_clans', name: 'Clash of Clans', icon: '🏰', allowed: true, policyNote: '' },
  { id: 'brawl_stars', name: 'Brawl Stars', icon: '💥', allowed: true, policyNote: '' },
  { id: 'roblox', name: 'Roblox', icon: '🧱', allowed: true, policyNote: '' },
  { id: 'fortnite', name: 'Fortnite', icon: '🛡️', allowed: true, policyNote: '' },
  { id: 'other', name: 'Diğer', icon: '🎮', allowed: true, policyNote: '' },
];

export const LISTING_REPORT_REASONS = [
  'Dolandırıcılık şüphesi',
  'Sahte veya yanıltıcı ilan',
  'Çalıntı hesap şüphesi',
  'Yanlış oyun veya hesap bilgisi',
  'Uygunsuz fotoğraf',
  'Spam',
  'Oyun kurallarına aykırı hesap satışı',
  'Diğer',
];

const MAX_PHOTOS = 10;
const MAX_TITLE_LEN = 80;
const MAX_DESC_LEN = 5000;
const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
const BANNED_TAG_WORDS = new Set(['spam', 'scam', 'dolandirici', 'hile', 'hack', 'bedava']);

export class MarketplaceService {
  constructor({ ledger, socialSvc, pushNotification, audit } = {}) {
    this.ledger = ledger || null;
    this.socialSvc = socialSvc || null;
    this.pushNotification = pushNotification || (() => {});
    this.audit = audit || null;

    this.packages = new Map(DEFAULT_LISTING_PACKAGES.map(p => [p.id, { ...p }]));
    this.games = new Map(MARKETPLACE_GAMES.map(g => [g.id, { ...g }]));
    /** @type {Map<string, object>} */
    this.listings = new Map();
    /** @type {Map<string, object>} */
    this.drafts = new Map(); // draftId -> draft
    /** @type {Map<string, string>} */
    this.publishedDrafts = new Map(); // draftId -> listingId (prevents double-publish)
    /** @type {Map<string, object>} */
    this.idempotency = new Map(); // `${userId}:${key}` -> listing
    /** @type {Array<object>} */
    this.reports = [];
    /** @type {Array<object>} */
    this.txHistory = [];
    /** @type {Array<object>} */
    this.moderationLogs = [];
  }

  _isBlockedEitherWay(a, b) {
    if (!a || !b || !this.socialSvc) return false;
    if (typeof this.socialSvc.isBlockedEitherWay === 'function') {
      return Boolean(this.socialSvc.isBlockedEitherWay(a, b));
    }
    return false;
  }

  _isVideoRef(src) {
    const s = String(src || '').toLowerCase();
    return s.startsWith('data:video/') || /\.(mp4|mov|webm|mkv|avi|m4v)(\?|$)/.test(s);
  }

  _sanitizePhotos(photos = []) {
    if (!Array.isArray(photos)) return [];
    const out = [];
    const seenHashes = new Set();
    for (const raw of photos) {
      if (out.length >= MAX_PHOTOS) break;
      const src = String(raw || '').trim();
      if (!src) continue;
      if (this._isVideoRef(src)) {
        throw httpError(400, 'video_not_supported', 'İlanlara yalnızca fotoğraf eklenebilir.');
      }
      const h = crypto.createHash('sha256').update(src).digest('hex');
      if (seenHashes.has(h)) continue; // Deduplicate identical photos
      seenHashes.add(h);
      out.push(src);
    }
    return out;
  }

  _normalizeHashtags(hashtags = []) {
    const arr = Array.isArray(hashtags) ? hashtags : String(hashtags || '').split(/[\s,]+/);
    const set = new Set();
    for (const raw of arr) {
      const clean = String(raw || '').replace(/^#+/, '').trim().toLocaleLowerCase('tr-TR');
      if (clean.length < 2 || clean.length > 32) continue;
      if (BANNED_TAG_WORDS.has(clean)) continue;
      set.add(clean);
      if (set.size >= 15) break;
    }
    return [...set];
  }

  _debitLobyGold(userId, amount, refId, txType) {
    if (!this.ledger) return;
    const acct = `user:${userId}`;
    const bal = this.ledger.getBalance(acct);
    if (bal < amount) {
      throw httpError(402, 'insufficient_loby_gold', `Yetersiz Loby Gold! Gerekli: ${amount} Loby Gold, mevcut: ${bal} Loby Gold.`);
    }
    this.ledger.postEntry({
      debitAccount: acct,
      creditAccount: 'system:revenue',
      amount,
      kind: txType,
      refId: `mkt:${txType}:${userId}:${refId}`,
      meta: { refId, currency: 'Loby Gold', purpose: 'listing_publication_fee' },
    });
    this.txHistory.unshift({
      id: `ltx_${crypto.randomUUID()}`,
      userId,
      txType,
      amount: -amount,
      refId,
      currency: 'Loby Gold',
      createdAt: new Date().toISOString(),
    });
  }

  getCatalog() {
    return {
      packages: [...this.packages.values()],
      games: [...this.games.values()],
      reportReasons: LISTING_REPORT_REASONS,
      legalNoticeRequired: true,
      disclaimerText:
        'Bu platform, kullanıcıların oyun hesaplarına ilişkin ilanlarını yayınlamalarına ve birbirleriyle iletişim kurmalarına imkân sağlayan bir ilan hizmetidir. Platform, kullanıcılar arasındaki hesap alım satımına, ödeme işlemlerine veya hesap devrine taraf değildir. İlan sahipleri paylaştıkları içeriklerden ve verdikleri bilgilerin doğruluğundan sorumludur. Kullanıcılar işlem yapmadan önce ilgili oyunun kullanım koşullarını ve hesap devri kurallarını kontrol etmelidir.',
      legalReviewNotice: 'Bu metinler yayına alınmadan önce Türkiye\'de dijital platformlar ve elektronik ticaret alanında uzman hukukçu tarafından incelenmelidir.',
    };
  }

  /* ---- Create Listing (Atomic Loby Gold Charge, NO Price Field!) ---- */

  createListing(userId, payload = {}, nowMs = Date.now()) {
    if (!userId) throw httpError(401, 'auth_required', 'Giriş yapmanız gerekiyor.');

    const idemKey = payload.idempotencyKey ? `${userId}:${String(payload.idempotencyKey).slice(0, 96)}` : null;
    if (idemKey && this.idempotency.has(idemKey)) {
      return { listing: this.idempotency.get(idemKey), idempotentReplay: true };
    }

    if (!payload.termsAccepted) {
      throw httpError(400, 'terms_not_accepted', 'İlan yayınlamadan önce bilgilendirme metnini okuyup onaylamalısınız.');
    }

    const title = String(payload.title || '').trim().slice(0, MAX_TITLE_LEN);
    if (title.length < 3) throw httpError(400, 'invalid_title', 'İlan başlığı en az 3 karakter olmalıdır.');

    const gameId = String(payload.gameId || '').trim().toLowerCase();
    const game = this.games.get(gameId);
    if (!game) throw httpError(400, 'invalid_game', 'Geçerli bir oyun seçiniz.');
    if (!game.allowed) {
      throw httpError(403, 'game_policy_restricted', `${game.name} için ilan yayınlama oyun kuralları politikası nedeniyle kapalıdır.`);
    }
    const customGameName = gameId === 'other' ? String(payload.customGameName || '').trim().slice(0, 50) : '';
    if (gameId === 'other' && customGameName.length < 2) {
      throw httpError(400, 'custom_game_required', 'Diğer seçeneği için oyun adını giriniz.');
    }

    const description = String(payload.description || '').trim().slice(0, MAX_DESC_LEN);
    if (description.length < 10) {
      throw httpError(400, 'invalid_description', 'İlan açıklaması en az 10 karakter olmalıdır.');
    }

    const pkg = this.packages.get(String(payload.packageId || ''));
    if (!pkg) throw httpError(400, 'invalid_package', 'Geçerli bir ilan yayınlama paketi seçiniz.');

    const photos = this._sanitizePhotos(payload.photos || []);
    const coverIndex = Math.max(0, Math.min(Math.max(0, photos.length - 1), Number(payload.coverIndex) || 0));
    const hashtags = this._normalizeHashtags(payload.hashtags || []);

    // Atomic fee check & debit BEFORE persisting listing; zero debit on any validation error above
    const listingId = `lst_${crypto.randomUUID()}`;
    this._debitLobyGold(userId, pkg.feeGold, listingId, 'listing_publish_fee');

    const expiresAtMs = nowMs + pkg.durationHours * 60 * 60 * 1000;
    const listing = {
      id: listingId,
      sellerId: userId,
      title,
      gameId: game.id,
      gameName: game.id === 'other' ? customGameName : game.name,
      gameIcon: game.icon,
      description,
      hashtags,
      photos,
      coverIndex,
      // Explicitly NO price field anywhere!
      packageId: pkg.id,
      durationHours: pkg.durationHours,
      feeGoldPaid: pkg.feeGold,
      status: 'active', // active | expired | unpublished | hidden | removed
      featured: Boolean(payload.featured || pkg.durationHours >= 168),
      views: 0,
      reportCount: 0,
      expiringSoonNotified: false,
      expiredNotified: false,
      publishedAtMs: nowMs,
      expiresAtMs,
      publishedAt: new Date(nowMs).toISOString(),
      expiresAt: new Date(expiresAtMs).toISOString(),
      updatedAt: new Date(nowMs).toISOString(),
    };

    this.listings.set(listingId, listing);
    if (idemKey) this.idempotency.set(idemKey, listing);
    this.audit?.log({ eventType: 'MARKETPLACE_LISTING_CREATED', severity: 'INFO', actorId: userId, targetId: listingId, meta: { gameId, packageId: pkg.id, feeGold: pkg.feeGold } });
    return { listing, idempotentReplay: false };
  }

  /* ---- Update / Unpublish / Delete / Republish ---- */

  updateListing(userId, listingId, patch = {}, nowMs = Date.now()) {
    const lst = this.listings.get(listingId);
    if (!lst) throw httpError(404, 'listing_not_found', 'İlan bulunamadı.');
    if (lst.sellerId !== userId) throw httpError(403, 'forbidden', 'Yalnızca kendi ilanınızı düzenleyebilirsiniz.');

    if (patch.title !== undefined) {
      const t = String(patch.title || '').trim().slice(0, MAX_TITLE_LEN);
      if (t.length < 3) throw httpError(400, 'invalid_title', 'Başlık en az 3 karakter olmalıdır.');
      lst.title = t;
    }
    if (patch.description !== undefined) {
      const desc = String(patch.description || '').trim().slice(0, MAX_DESC_LEN);
      if (desc.length < 10) throw httpError(400, 'invalid_description', 'Açıklama en az 10 karakter olmalıdır.');
      lst.description = desc;
    }
    if (patch.hashtags !== undefined) {
      lst.hashtags = this._normalizeHashtags(patch.hashtags);
    }
    if (patch.photos !== undefined) {
      lst.photos = this._sanitizePhotos(patch.photos);
      lst.coverIndex = Math.max(0, Math.min(Math.max(0, lst.photos.length - 1), Number(patch.coverIndex ?? lst.coverIndex) || 0));
    } else if (patch.coverIndex !== undefined) {
      lst.coverIndex = Math.max(0, Math.min(Math.max(0, lst.photos.length - 1), Number(patch.coverIndex) || 0));
    }
    lst.updatedAt = new Date(nowMs).toISOString();
    return lst;
  }

  unpublishListing(userId, listingId, nowMs = Date.now()) {
    const lst = this.listings.get(listingId);
    if (!lst) throw httpError(404, 'listing_not_found', 'İlan bulunamadı.');
    if (lst.sellerId !== userId) throw httpError(403, 'forbidden', 'Yetkiniz yok.');
    lst.status = 'unpublished';
    lst.updatedAt = new Date(nowMs).toISOString();
    return lst;
  }

  deleteListing(userId, listingId) {
    const lst = this.listings.get(listingId);
    if (!lst) throw httpError(404, 'listing_not_found', 'İlan bulunamadı.');
    if (lst.sellerId !== userId) throw httpError(403, 'forbidden', 'Yetkiniz yok.');
    this.listings.delete(listingId);
    return { ok: true };
  }

  republishListing(userId, listingId, { packageId, idempotencyKey = null } = {}, nowMs = Date.now()) {
    const lst = this.listings.get(listingId);
    if (!lst) throw httpError(404, 'listing_not_found', 'İlan bulunamadı.');
    if (lst.sellerId !== userId) throw httpError(403, 'forbidden', 'Yalnızca kendi ilanınızı yeniden yayınlayabilirsiniz.');
    if (lst.status === 'removed' || lst.status === 'hidden') {
      throw httpError(403, 'listing_moderated', 'Moderasyon tarafından kaldırılan ilan yeniden yayınlanamaz.');
    }
    const game = this.games.get(lst.gameId);
    if (game && !game.allowed) {
      throw httpError(403, 'game_policy_restricted', `${game.name} ilan politikası nedeniyle yayınlanamıyor.`);
    }
    const pkg = this.packages.get(String(packageId || ''));
    if (!pkg) throw httpError(400, 'invalid_package', 'Geçerli bir paket seçiniz.');

    const idemKey = idempotencyKey ? `${userId}:repub:${String(idempotencyKey).slice(0, 96)}` : null;
    if (idemKey && this.idempotency.has(idemKey)) {
      return { listing: this.idempotency.get(idemKey), idempotentReplay: true };
    }

    this._debitLobyGold(userId, pkg.feeGold, `${listingId}:${nowMs}`, 'listing_republish_fee');

    lst.packageId = pkg.id;
    lst.durationHours = pkg.durationHours;
    lst.feeGoldPaid = pkg.feeGold;
    lst.status = 'active';
    lst.featured = pkg.durationHours >= 168;
    lst.expiringSoonNotified = false;
    lst.expiredNotified = false;
    lst.publishedAtMs = nowMs;
    lst.expiresAtMs = nowMs + pkg.durationHours * 60 * 60 * 1000;
    lst.publishedAt = new Date(nowMs).toISOString();
    lst.expiresAt = new Date(lst.expiresAtMs).toISOString();
    lst.updatedAt = new Date(nowMs).toISOString();

    if (idemKey) this.idempotency.set(idemKey, lst);
    return { listing: lst, idempotentReplay: false };
  }

  /* ---- Background Server-Side Expiry Sweep (runs even when apps are closed!) ---- */

  runExpirySweep(nowMs = Date.now()) {
    let expiredCount = 0;
    let warnedCount = 0;
    for (const lst of this.listings.values()) {
      if (lst.status !== 'active') continue;
      const remaining = lst.expiresAtMs - nowMs;
      if (remaining <= 0) {
        lst.status = 'expired';
        lst.updatedAt = new Date(nowMs).toISOString();
        expiredCount++;
        if (!lst.expiredNotified) {
          lst.expiredNotified = true;
          this.pushNotification(lst.sellerId, 'LISTING_EXPIRED', `"${lst.title}" ilanınızın yayın süresi doldu.`);
        }
      } else if (remaining <= SIX_HOURS_MS && !lst.expiringSoonNotified) {
        lst.expiringSoonNotified = true;
        warnedCount++;
        this.pushNotification(lst.sellerId, 'LISTING_EXPIRING_SOON', `"${lst.title}" ilanınızın bitmesine 6 saatten az kaldı.`);
      }
    }
    return { expiredCount, warnedCount };
  }

  /* ---- Queries (NO price filter, strictly excludes expired & blocked!) ---- */

  listListings(viewerId, { q = '', gameId = '', hashtag = '', sort = 'newest', page = 1, limit = 20, nowMs = Date.now() } = {}) {
    this.runExpirySweep(nowMs);
    const query = String(q || '').trim().toLocaleLowerCase('tr-TR');
    const tagFilter = String(hashtag || '').replace(/^#+/, '').trim().toLocaleLowerCase('tr-TR');
    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.max(1, Math.min(50, Number(limit) || 20));

    let items = [];
    for (const lst of this.listings.values()) {
      if (lst.status !== 'active') continue;
      if (viewerId && this._isBlockedEitherWay(viewerId, lst.sellerId)) continue;
      if (gameId && lst.gameId !== gameId) continue;
      if (tagFilter && !lst.hashtags.includes(tagFilter)) continue;
      if (query) {
        const hay = `${lst.title} ${lst.gameName} ${lst.description} ${lst.hashtags.join(' ')}`.toLocaleLowerCase('tr-TR');
        if (!hay.includes(query)) continue;
      }
      items.push(this._serializePublic(lst, nowMs));
    }

    if (sort === 'most_viewed') items.sort((a, b) => b.views - a.views);
    else if (sort === 'featured') items.sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || b.publishedAtMs - a.publishedAtMs);
    else items.sort((a, b) => b.publishedAtMs - a.publishedAtMs);

    const total = items.length;
    const start = (safePage - 1) * safeLimit;
    return { page: safePage, limit: safeLimit, total, items: items.slice(start, start + safeLimit) };
  }

  getMyListings(userId, nowMs = Date.now()) {
    this.runExpirySweep(nowMs);
    const active = [];
    const expired = [];
    const unpublished = [];
    for (const lst of this.listings.values()) {
      if (lst.sellerId !== userId) continue;
      const pub = this._serializePublic(lst, nowMs);
      if (lst.status === 'active') active.push(pub);
      else if (lst.status === 'expired') expired.push(pub);
      else unpublished.push(pub);
    }
    return { active, expired, unpublished };
  }

  getListingDetail(viewerId, listingId, nowMs = Date.now()) {
    this.runExpirySweep(nowMs);
    const lst = this.listings.get(listingId);
    if (!lst) throw httpError(404, 'listing_not_found', 'İlan bulunamadı.');
    if (viewerId && this._isBlockedEitherWay(viewerId, lst.sellerId)) {
      throw httpError(403, 'blocked', 'Bu ilana erişiminiz yok.');
    }
    if (lst.status !== 'active' && lst.sellerId !== viewerId) {
      throw httpError(410, 'listing_inactive', 'Bu ilan artık aktif değil.');
    }
    if (viewerId && viewerId !== lst.sellerId) lst.views++;
    return this._serializePublic(lst, nowMs);
  }

  _serializePublic(lst, nowMs) {
    const remainingMs = Math.max(0, lst.expiresAtMs - nowMs);
    return {
      id: lst.id,
      sellerId: lst.sellerId,
      title: lst.title,
      gameId: lst.gameId,
      gameName: lst.gameName,
      gameIcon: lst.gameIcon,
      description: lst.description,
      hashtags: lst.hashtags,
      photos: lst.photos,
      coverIndex: lst.coverIndex,
      status: lst.status,
      featured: lst.featured,
      views: lst.views,
      publishedAt: lst.publishedAt,
      publishedAtMs: lst.publishedAtMs,
      expiresAt: lst.expiresAt,
      expiresAtMs: lst.expiresAtMs,
      remainingMs,
      remainingHours: Math.ceil(remainingMs / (60 * 60 * 1000)),
      // Deliberately NO price field!
    };
  }

  /* ---- Reporting & Admin Moderation ---- */

  reportListing(reporterId, listingId, { reason, details = '' } = {}) {
    const lst = this.listings.get(listingId);
    if (!lst) throw httpError(404, 'listing_not_found', 'İlan bulunamadı.');
    const cleanReason = LISTING_REPORT_REASONS.includes(reason) ? reason : 'Diğer';
    const rep = {
      id: `lrep_${crypto.randomUUID()}`,
      listingId,
      reporterId,
      sellerId: lst.sellerId,
      reason: cleanReason,
      details: String(details || '').trim().slice(0, 600),
      status: 'open',
      createdAt: new Date().toISOString(),
    };
    this.reports.unshift(rep);
    lst.reportCount++;
    return rep;
  }

  adminModerateListing(adminId, listingId, { action, note = '' } = {}) {
    const lst = this.listings.get(listingId);
    if (!lst) throw httpError(404, 'listing_not_found', 'İlan bulunamadı.');
    if (action === 'hide') lst.status = 'hidden';
    else if (action === 'remove') lst.status = 'removed';
    else if (action === 'restore') lst.status = 'active';
    else if (action !== 'warn') throw httpError(400, 'invalid_action', 'Geçersiz moderasyon işlemi.');

    this.moderationLogs.unshift({
      id: `mlog_${crypto.randomUUID()}`,
      adminId,
      listingId,
      action,
      note: String(note || '').slice(0, 400),
      createdAt: new Date().toISOString(),
    });
    this.pushNotification(lst.sellerId, 'LISTING_MODERATED', `"${lst.title}" ilanınız hakkında işlem yapıldı: ${action}.`);
    return { ok: true, listing: lst };
  }

  adminUpdatePackage(packageId, { feeGold, durationHours } = {}) {
    const pkg = this.packages.get(packageId);
    if (!pkg) throw httpError(404, 'invalid_package', 'Paket bulunamadı.');
    if (feeGold !== undefined) {
      const f = Number(feeGold);
      if (!Number.isInteger(f) || f < 0 || f > 1_000_000) throw httpError(400, 'invalid_fee', 'Geçersiz Loby Gold ücreti.');
      pkg.feeGold = f;
    }
    if (durationHours !== undefined) {
      const h = Number(durationHours);
      if (!Number.isInteger(h) || h < 1 || h > 720) throw httpError(400, 'invalid_duration', 'Geçersiz süre (1–720 saat).');
      pkg.durationHours = h;
    }
    // Never modifies already-published listings!
    return pkg;
  }

  adminSetGamePolicy(gameId, { allowed, policyNote = '' } = {}) {
    const g = this.games.get(gameId);
    if (!g) throw httpError(404, 'invalid_game', 'Oyun bulunamadı.');
    g.allowed = Boolean(allowed);
    g.policyNote = String(policyNote || '').slice(0, 240);
    return g;
  }

  getAdminStats(nowMs = Date.now()) {
    this.runExpirySweep(nowMs);
    const all = [...this.listings.values()];
    const gameCounts = {};
    for (const l of all) gameCounts[l.gameName] = (gameCounts[l.gameName] || 0) + 1;
    const totalGoldSpent = this.txHistory.reduce((sum, tx) => sum + Math.abs(tx.amount || 0), 0);
    return {
      totalListings: all.length,
      activeListings: all.filter(l => l.status === 'active').length,
      expiredListings: all.filter(l => l.status === 'expired').length,
      reportedListings: all.filter(l => l.reportCount > 0).length,
      topGames: Object.entries(gameCounts).sort((a, b) => b[1] - a[1]),
      totalGoldSpent,
      openReports: this.reports.filter(r => r.status === 'open').length,
      moderationLogsCount: this.moderationLogs.length,
    };
  }

  /* ---- Smart Auto-Save Drafts (Multi-draft, User-Isolated, Optimistic Concurrency, No Double Publish) ---- */

  _sanitizeDraftPhotos(photos = []) {
    if (!Array.isArray(photos)) return [];
    const out = [];
    const seenHashes = new Set();
    for (const raw of photos) {
      if (out.length >= MAX_PHOTOS) break;
      const isObj = raw && typeof raw === 'object';
      const src = String(isObj ? (raw.src || raw.dataUrl || '') : (raw || '')).trim();
      if (!src) continue;
      if (this._isVideoRef(src)) {
        throw httpError(400, 'video_not_supported', 'Taslaklara yalnızca fotoğraf eklenebilir.');
      }
      const h = crypto.createHash('sha256').update(src).digest('hex');
      if (seenHashes.has(h)) continue;
      seenHashes.add(h);
      const status = isObj && ['uploaded', 'pending', 'failed'].includes(raw.uploadState)
        ? raw.uploadState
        : 'uploaded';
      out.push({ src, uploadState: status, sha256: h });
    }
    return out;
  }

  upsertDraft(userId, payload = {}, nowMs = Date.now()) {
    if (!userId) throw httpError(401, 'auth_required', 'Giriş yapmanız gerekiyor.');
    const draftId = String(payload.id || payload.draftId || `drf_${crypto.randomUUID()}`).trim();
    const existing = this.drafts.get(draftId);

    if (existing) {
      if (existing.userId !== userId) {
        throw httpError(403, 'forbidden', 'Bu taslağa erişim yetkiniz yok.');
      }
      // Prevent stale client data from overwriting newer server data
      if (payload.expectedVersion !== undefined && Number(payload.expectedVersion) < existing.version) {
        throw httpError(409, 'draft_conflict', 'Daha güncel bir taslak sürümü mevcut.');
      }
      if (payload.clientUpdatedAtMs !== undefined && Number(payload.clientUpdatedAtMs) < existing.updatedAtMs) {
        throw httpError(409, 'draft_conflict', 'Eski taslak verisi yeni sürümün üzerine yazılamaz.');
      }
    }

    const photos = payload.photos !== undefined
      ? this._sanitizeDraftPhotos(payload.photos)
      : (existing ? existing.photos : []);
    const coverIndex = Math.max(0, Math.min(Math.max(0, photos.length - 1), Number(payload.coverIndex ?? existing?.coverIndex ?? 0) || 0));
    const version = existing ? existing.version + 1 : 1;

    const draft = {
      id: draftId,
      userId,
      version,
      title: String(payload.title ?? existing?.title ?? '').slice(0, MAX_TITLE_LEN),
      gameId: String(payload.gameId ?? existing?.gameId ?? 'pubg_mobile').trim().toLowerCase(),
      customGameName: String(payload.customGameName ?? existing?.customGameName ?? '').slice(0, 50),
      hashtagsText: String(payload.hashtagsText ?? existing?.hashtagsText ?? '').slice(0, 500),
      hashtags: this._normalizeHashtags(payload.hashtags !== undefined ? payload.hashtags : (payload.hashtagsText ?? existing?.hashtagsText ?? '')),
      description: String(payload.description ?? payload.desc ?? existing?.description ?? '').slice(0, MAX_DESC_LEN),
      photos,
      coverIndex,
      packageId: String(payload.packageId ?? existing?.packageId ?? 'pkg_48h'),
      termsAccepted: Boolean(payload.termsAccepted ?? existing?.termsAccepted ?? false),
      step: Math.max(1, Math.min(3, Number(payload.step ?? existing?.step ?? 1) || 1)),
      createdAtMs: existing ? existing.createdAtMs : nowMs,
      createdAt: existing ? existing.createdAt : new Date(nowMs).toISOString(),
      updatedAtMs: nowMs,
      updatedAt: new Date(nowMs).toISOString(),
    };

    this.drafts.set(draftId, draft);
    return draft;
  }

  listDrafts(userId) {
    if (!userId) throw httpError(401, 'auth_required', 'Giriş yapmanız gerekiyor.');
    const out = [];
    for (const d of this.drafts.values()) {
      if (d.userId !== userId) continue;
      if (this.publishedDrafts.has(d.id)) continue;
      out.push(d);
    }
    out.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
    return out;
  }

  getDraft(userId, draftId) {
    if (!userId) throw httpError(401, 'auth_required', 'Giriş yapmanız gerekiyor.');
    const d = this.drafts.get(draftId);
    if (!d) throw httpError(404, 'draft_not_found', 'Taslak bulunamadı.');
    if (d.userId !== userId) throw httpError(403, 'forbidden', 'Bu taslağa erişim yetkiniz yok.');
    return d;
  }

  deleteDraft(userId, draftId) {
    const d = this.getDraft(userId, draftId);
    this.drafts.delete(d.id);
    return { ok: true, deletedId: d.id };
  }

  publishDraft(userId, draftId, opts = {}, nowMs = Date.now()) {
    if (!userId) throw httpError(401, 'auth_required', 'Giriş yapmanız gerekiyor.');

    // Prevent double-publishing the same draft
    if (this.publishedDrafts.has(draftId)) {
      const existingListingId = this.publishedDrafts.get(draftId);
      const existingListing = this.listings.get(existingListingId);
      if (existingListing && existingListing.sellerId === userId) {
        return { listing: existingListing, alreadyPublished: true };
      }
      throw httpError(409, 'draft_already_published', 'Bu taslak zaten yayınlandı.');
    }

    const d = this.getDraft(userId, draftId);
    // Verify all attached photos have completed uploading
    if ((d.photos || []).some(p => p.uploadState === 'pending' || p.uploadState === 'failed')) {
      throw httpError(400, 'photos_not_uploaded', 'Tüm fotoğrafların yüklenmesi tamamlanmadan ilan yayınlanamaz.');
    }

    const res = this.createListing(userId, {
      title: opts.title ?? d.title,
      gameId: opts.gameId ?? d.gameId,
      customGameName: opts.customGameName ?? d.customGameName,
      description: opts.description ?? d.description,
      hashtags: opts.hashtags ?? d.hashtagsText,
      photos: (d.photos || []).map(p => p.src),
      coverIndex: opts.coverIndex ?? d.coverIndex,
      packageId: opts.packageId ?? d.packageId,
      termsAccepted: opts.termsAccepted ?? d.termsAccepted,
      idempotencyKey: `draft:${d.id}`,
    }, nowMs);

    // Only delete draft AFTER listing creation & Loby Gold debit succeed!
    this.publishedDrafts.set(d.id, res.listing.id);
    this.drafts.delete(d.id);
    return { ...res, draftDeleted: true };
  }
}
