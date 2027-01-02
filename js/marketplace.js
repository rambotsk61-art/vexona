/* ═══════════════════════════════════════════════════════════════════════════
   LOBIYOGO — OYUN HESABI İLAN PAZARYERİ (TAM ENTEGRE MAĞAZA SİSTEMİ)
   Yalnızca ilan panosu + DM iletişim. Satış fiyatı, escrow veya komisyon YOK.
   İlan yayınlama hizmet ücreti yalnızca Loby Gold ile tahsil edilir.
   ═══════════════════════════════════════════════════════════════════════════ */

window.MKT_DEFAULT_PACKAGES = [
  { id: 'pkg_24h', label: '1 Gün (24 Saat)', durationHours: 24, feeTryMinor: 5000, feeGold: 0, badge: '50 TL' },
  { id: 'pkg_48h', label: '2 Gün (48 Saat)', durationHours: 48, feeTryMinor: 9000, feeGold: 0, badge: '90 TL' },
  { id: 'pkg_7d', label: '7 Gün (168 Saat)', durationHours: 168, feeTryMinor: 30000, feeGold: 0, badge: '300 TL' },
];
window.MKT_PHOTO_FEE_TRY_MINOR = 0; // Ücretsiz (20 TL fotoğraf ücreti iptal edildi)

window.MKT_GAMES = [
  { id: '5vs5', name: '5vs5', icon: '⚔️', allowed: true },
  { id: 'futbol', name: 'Futbol', icon: '⚽', allowed: true },
  { id: 'battle_royale', name: 'Battle Royale', icon: '🪂', allowed: true },
  { id: 'koy', name: 'Köy', icon: '🏰', allowed: true },
  { id: 'other', name: 'Diğer', icon: '🎮', allowed: true },
];

window.MKT_REPORT_REASONS = [
  'Dolandırıcılık şüphesi',
  'Sahte veya yanıltıcı ilan',
  'Çalıntı hesap şüphesi',
  'Yanlış oyun veya hesap bilgisi',
  'Uygunsuz fotoğraf',
  'Spam',
  'Oyun kurallarına aykırı hesap satışı',
  'Diğer',
];

window.MKT_DISCLAIMER_TEXT =
  '1) Yer Sağlayıcı / Raf Hizmeti: LobyGo, 5651 sayılı Kanun kapsamında yalnızca ilanların sergilendiği bir yer sağlayıcı (raf hizmeti) platformudur. LobyGo; alıcı ve satıcı arasındaki alım, satım, pazarlık, ödeme, teslimat, takas veya hesap devri işlemlerinin hiçbir aşamasına taraf değildir, aracılık etmez, güvence veya emanet (escrow) hizmeti sunmaz. ' +
  '2) İçerik ve Doğruluk Sorumluluğu: İlan başlığı, açıklama, görseller ve verilen tüm bilgilerin doğruluğu, güncelliği ve hukuka uygunluğu münhasıran ilan sahibine aittir. ' +
  '3) Oyun Kuralları: İlgili oyun yayıncılarının kullanım koşulları ve hesap devri yasakları nedeniyle doğabilecek hesap kapatma, askıya alma veya yaptırımlardan LobyGo sorumlu tutulamaz. ' +
  '4) Yasaklı İşlemler: Çalıntı, ele geçirilmiş, hileli, yanıltıcı, üçüncü kişilerin haklarını ihlal eden veya yasa dışı içerik/hesap paylaşımı kesinlikle yasaktır; tespit veya şikâyet hâlinde ilan önceden bildirim yapılmaksızın kaldırılabilir ve hesap kısıtlanabilir. ' +
  '5) Sorumluluk Reddi: Kullanıcılar arasındaki tüm iletişim ve işlemler tarafların kendi iradesi ve riskiyle gerçekleştirilir. Doğan doğrudan veya dolaylı her türlü maddi, manevi, hukuki ve cezai sorumluluk ilgili kullanıcılara aittir. ' +
  'Bu kutuyu işaretleyerek yukarıdaki koşulları okuduğunuzu, anladığınızı ve kabul ettiğinizi beyan edersiniz.';

window.MKT_LEGAL_REVIEW_NOTE =
  '⚠️ Hukuki Not: Bu metinler yayına alınmadan önce Türkiye’de dijital platformlar ve elektronik ticaret alanında uzman bir hukukçu tarafından incelenmeli ve onaylanmalıdır.';

window.MKT_BANNED_TAGS = new Set(['spam', 'scam', 'dolandirici', 'hile', 'hack', 'bedava']);

function _mktGoldIcon(size = 14) {
  return window.VEXONA_ICONS && window.VEXONA_ICONS.orb ? window.VEXONA_ICONS.orb(size) : '🪙';
}

function _mktSafeImg(src) {
  return typeof src === 'string' && (/^assets\//.test(src) || /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(src));
}

function _mktEnsureState() {
  const s = window.state;
  if (!Array.isArray(s.exchangeListings)) s.exchangeListings = [];
  if (!Array.isArray(s.mktPackages) || !s.mktPackages.length) {
    s.mktPackages = window.MKT_DEFAULT_PACKAGES.map(p => ({ ...p }));
  }
  const validCatIds = new Set(window.MKT_GAMES.map(g => g.id));
  if (!Array.isArray(s.mktGamePolicies) || s.mktGamePolicies.length !== window.MKT_GAMES.length || s.mktGamePolicies.some(g => !validCatIds.has(g.id))) {
    s.mktGamePolicies = window.MKT_GAMES.map(g => ({ ...g }));
  }
  if (!Array.isArray(s.mktReports)) s.mktReports = [];
  if (!Array.isArray(s.mktModLogs)) s.mktModLogs = [];
  if (!Array.isArray(s.notifications)) s.notifications = [];
  const now = Date.now();
  s.exchangeListings.forEach(l => {
    if (l.status === 'Aktif' || l.status === 'Onaylı') l.status = 'active';
    if (!l.publishedAtMs) l.publishedAtMs = now - 3600000;
    if (!l.durationHours) l.durationHours = 48;
    if (!l.expiresAtMs) l.expiresAtMs = l.publishedAtMs + l.durationHours * 3600000;
    if (!Array.isArray(l.hashtags)) l.hashtags = [];
    if (!Array.isArray(l.images)) l.images = l.img ? [l.img] : [];
    if (typeof l.coverIndex !== 'number') l.coverIndex = 0;
    if (typeof l.views !== 'number') l.views = 0;
    if (!validCatIds.has(l.gameId)) {
      const cat = String(l.category || l.gameId || '').toLowerCase();
      if (cat.includes('futbol') || cat.includes('football')) l.gameId = 'futbol';
      else if (cat.includes('köy') || cat.includes('koy') || cat.includes('clash')) l.gameId = 'koy';
      else if (cat.includes('battle') || cat.includes('pubg') || cat.includes('fortnite')) l.gameId = 'battle_royale';
      else if (cat.includes('5vs5') || cat.includes('moba') || cat.includes('valorant')) l.gameId = '5vs5';
      else l.gameId = 'other';
    }
    delete l.price; // Enforce NO price field anywhere
  });
}

function _mktUi() {
  if (!window.ui.mkt) {
    window.ui.mkt = {
      q: '',
      gameId: 'all',
      hashtag: '',
      sort: 'newest',
      myTab: 'active',
      detailId: null,
      detailSlide: 0,
      reportId: null,
      repubId: null,
      repubPkgId: 'pkg_24h',
      adminTab: 'stats',
      draft: null,
    };
  }
  return window.ui.mkt;
}

window.mktResetDraft = function(existing = null) {
  const mu = _mktUi();
  mu.draft = existing ? {
    editId: existing.id,
    step: 1,
    photos: [...(existing.images || [])],
    coverIndex: existing.coverIndex || 0,
    title: existing.title || '',
    gameId: existing.gameId || 'battle_royale',
    customGameName: existing.gameId === 'other' ? (existing.category || '') : '',
    hashtagsText: (existing.hashtags || []).map(t => '#' + t).join(' '),
    desc: existing.desc || '',
    packageId: existing.packageId || 'pkg_24h',
    termsAccepted: true,
    confirming: false,
  } : {
    editId: null,
    step: 1,
    photos: [],
    coverIndex: 0,
    title: '',
    gameId: 'battle_royale',
    customGameName: '',
    hashtagsText: '',
    desc: '',
    packageId: 'pkg_48h',
    termsAccepted: false,
    confirming: false,
  };
};

window.mktFormatRemaining = function(expiresAtMs, nowMs = Date.now()) {
  const diff = Math.max(0, (expiresAtMs || 0) - nowMs);
  if (diff <= 0) return 'Süresi doldu';
  const totalMin = Math.floor(diff / 60000);
  const days = Math.floor(totalMin / 1440);
  const hours = Math.floor((totalMin % 1440) / 60);
  const mins = totalMin % 60;
  if (days > 0) return `${days} gün ${hours} sa kaldı`;
  if (hours > 0) return `${hours} sa ${mins} dk kaldı`;
  return `${mins} dk kaldı`;
};

window.mktFormatDate = function(ms) {
  if (!ms) return '';
  try {
    return new Date(ms).toLocaleString('tr-TR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  } catch (_) { return ''; }
};

window.mktRunExpirySweep = function() {
  _mktEnsureState();
  const now = Date.now();
  const SIX_H = 6 * 3600 * 1000;
  let changed = false;
  window.state.exchangeListings.forEach(l => {
    if (l.status !== 'active') return;
    const rem = (l.expiresAtMs || 0) - now;
    if (rem <= 0) {
      l.status = 'expired';
      if (!l.expiredNotified) {
        l.expiredNotified = true;
        window.state.notifications.unshift({ id: 'mn_' + Date.now() + Math.random(), title: 'İlan Süresi Doldu', text: `"${l.title}" ilanınızın yayın süresi doldu.`, time: 'Şimdi', read: false });
      }
      changed = true;
    } else if (rem <= SIX_H && !l.expiringSoonNotified) {
      l.expiringSoonNotified = true;
      window.state.notifications.unshift({ id: 'mn_' + Date.now() + Math.random(), title: 'İlan Bitiyor (6 saatten az)', text: `"${l.title}" ilanınızın bitmesine 6 saatten az kaldı.`, time: 'Şimdi', read: false });
      changed = true;
    }
  });
  if (changed && typeof window.saveVexonaState === 'function') window.saveVexonaState();
};

function _mktNormalizeTags(raw) {
  const parts = String(raw || '').split(/[\s,]+/);
  const out = [];
  const seen = new Set();
  for (const p of parts) {
    const clean = p.replace(/^#+/, '').trim().toLocaleLowerCase('tr-TR');
    if (clean.length < 2 || clean.length > 32) continue;
    if (window.MKT_BANNED_TAGS.has(clean)) continue;
    if (seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
    if (out.length >= 15) break;
  }
  return out;
}

function _mktGameInfo(gameId) {
  _mktEnsureState();
  return window.state.mktGamePolicies.find(g => g.id === gameId) || { id: 'other', name: 'Diğer', icon: '🎮', allowed: true };
}

/* ---- Store Home Board (replaces legacy renderExchangeBoard) ---- */

window.renderMarketplaceBoard = function() {
  _mktEnsureState();
  window.mktRunExpirySweep();
  const mu = _mktUi();
  const me = window.getMe();
  const now = Date.now();
  const games = window.state.mktGamePolicies;

  const allActive = window.state.exchangeListings.filter(l => l.status === 'active');
  const q = String(mu.q || '').trim().toLocaleLowerCase('tr-TR');
  const tagFilter = String(mu.hashtag || '').replace(/^#+/, '').trim().toLocaleLowerCase('tr-TR');

  let filtered = allActive.filter(l => {
    if (mu.gameId && mu.gameId !== 'all' && l.gameId !== mu.gameId) return false;
    if (tagFilter && !(l.hashtags || []).includes(tagFilter)) return false;
    if (q) {
      const hay = `${l.title} ${l.category} ${l.desc} ${(l.hashtags || []).join(' ')}`.toLocaleLowerCase('tr-TR');
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (mu.sort === 'most_viewed') filtered.sort((a, b) => (b.views || 0) - (a.views || 0));
  else if (mu.sort === 'oldest') filtered.sort((a, b) => (a.publishedAtMs || 0) - (b.publishedAtMs || 0));
  else filtered.sort((a, b) => (b.publishedAtMs || 0) - (a.publishedAtMs || 0));

  const featured = allActive.filter(l => l.featured).slice(0, 4);
  const myCount = window.state.exchangeListings.filter(l => l.sellerId === me.id).length;

  const cardHtml = ex => {
    const seller = window.getUser(ex.sellerId);
    const cover = (ex.images && ex.images[ex.coverIndex || 0]) || ex.img || '';
    const gInfo = _mktGameInfo(ex.gameId);
    const remText = window.mktFormatRemaining(ex.expiresAtMs, now);
    const pubDate = window.mktFormatDate(ex.publishedAtMs);
    return `
      <article class="listing-card" style="cursor:pointer;overflow:hidden;" onclick="window.mktOpenDetail('${window.SENTINEL.escAttr(ex.id)}')">
        ${_mktSafeImg(cover) ? `
          <div style="position:relative;height:152px;background:#0f172a;overflow:hidden;">
            <img src="${cover}" alt="${window.esc(ex.title)}" style="width:100%;height:100%;object-fit:cover;display:block;" loading="lazy" />
            <span class="room-live-tag" style="background:rgba(15,23,42,0.82);font-size:10px;">${gInfo.icon} ${window.esc(ex.category || gInfo.name)}</span>
            <span class="room-count-tag" style="font-size:10px;">📷 ${(ex.images || []).length} Foto</span>
            ${ex.featured ? `<span style="position:absolute;bottom:8px;left:8px;background:linear-gradient(135deg,#f59e0b,#ec4899);color:#fff;font-size:9.5px;font-weight:800;padding:2px 7px;border-radius:999px;">★ ÖNE ÇIKAN</span>` : ''}
          </div>` : ''}
        <div class="room-card-body" style="gap:6px;padding:10px 11px;">
          <div class="room-title" style="font-size:13.5px;line-height:1.3;">${window.esc(ex.title)}</div>
          <div style="font-size:11px;color:var(--text-secondary);line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">${window.esc(ex.desc)}</div>
          ${(ex.hashtags || []).length ? `
            <div style="display:flex;flex-wrap:wrap;gap:4px;">
              ${(ex.hashtags || []).slice(0, 4).map(t => `<button type="button" onclick="event.stopPropagation();window.mktFilterTag('${window.SENTINEL.escAttr(t)}')" style="background:rgba(34,211,238,0.12);border:1px solid rgba(34,211,238,0.3);color:#67e8f9;font-size:9.5px;font-weight:700;padding:2px 6px;border-radius:999px;">#${window.esc(t)}</button>`).join('')}
            </div>` : ''}
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding-top:4px;border-top:1px solid rgba(255,255,255,0.06);">
            <div style="display:flex;align-items:center;gap:6px;min-width:0;">
              ${window.renderUserAvatar(seller, 24, false)}
              <div style="min-width:0;">
                <div style="font-size:11px;font-weight:700;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${window.esc(seller.name)}</div>
                <div style="font-size:9.5px;color:var(--text-muted);">${window.esc(pubDate)}</div>
              </div>
            </div>
            <div style="text-align:right;flex-shrink:0;">
              <div style="font-size:10px;font-weight:700;color:#34d399;">⏱ ${window.esc(remText)}</div>
              <div style="font-size:9.5px;color:var(--text-muted);">👁 ${ex.views || 0}</div>
            </div>
          </div>
        </div>
      </article>`;
  };

  return `
    <div style="display:flex;flex-direction:column;gap:11px;">
      <!-- Info Banner (NO price, NO escrow) -->
      <div class="exchange-disclaimer" style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">
        <div style="font-size:11px;line-height:1.45;">
          📢 <b>İlan Panosu:</b> LOBIYOGO satışa, ödemeye veya hesap devrine aracılık etmez. Satıcıyla DM üzerinden iletişime geçebilirsiniz. İlanlarda satış fiyatı gösterilmez.
        </div>
        <button class="btn-secondary" style="padding:4px 8px;font-size:10px;flex-shrink:0;" onclick="window.openModal('mkt_rules')">📜 Kurallar</button>
      </div>

      <!-- Primary Actions -->
      <div class="grid-2" style="gap:8px;">
        <button class="btn-primary" style="padding:10px;font-size:12px;" onclick="window.mktOpenCreate()">+ İlan Ver</button>
        <button class="btn-secondary" style="padding:10px;font-size:12px;" onclick="window.openModal('mkt_my_listings')">📋 İlanlarım (${myCount})</button>
      </div>

      <!-- Sort Filter (STRICTLY NO PRICE FILTER) -->
      <div style="display:flex;align-items:center;gap:8px;">
        <select aria-label="Sırala" onchange="window.mktSetSort(this.value)" style="flex:1;min-width:0;padding:9px 11px;border-radius:11px;border:1px solid rgba(255,255,255,0.12);background:rgba(15,23,42,0.9);color:#fff;font-size:12px;">
          <option value="newest" ${mu.sort === 'newest' ? 'selected' : ''}>En Yeni</option>
          <option value="oldest" ${mu.sort === 'oldest' ? 'selected' : ''}>En Eski</option>
          <option value="most_viewed" ${mu.sort === 'most_viewed' ? 'selected' : ''}>En Popüler</option>
        </select>
        <span style="font-size:12px;font-weight:700;color:var(--text-secondary);white-space:nowrap;flex-shrink:0;">Sırala</span>
      </div>

      ${tagFilter ? `
        <div style="display:flex;align-items:center;gap:6px;">
          <span class="badge-pill cyan">#${window.esc(tagFilter)}</span>
          <button class="btn-secondary" style="padding:2px 8px;font-size:10px;" onclick="window.mktFilterTag('')">✕ Filtreyi Temizle</button>
        </div>` : ''}

      <!-- Popular Games / Category Filter Pills -->
      <div>
        <div style="font-size:11px;font-weight:700;color:var(--text-secondary);margin-bottom:5px;">🎮 Popüler Oyunlar & Kategoriler</div>
        <div class="pill-tabs" style="margin-bottom:0;">
          <button class="pill-tab ${mu.gameId === 'all' ? 'active' : ''}" onclick="window.mktSetGame('all')">Tümü</button>
          ${games.filter(g => g.allowed).map(g => `<button class="pill-tab ${mu.gameId === g.id ? 'active' : ''}" onclick="window.mktSetGame('${window.SENTINEL.escAttr(g.id)}')">${g.icon} ${window.esc(g.name)}</button>`).join('')}
        </div>
      </div>

      <!-- Featured Listings -->
      ${featured.length && !q && !tagFilter && mu.gameId === 'all' ? `
        <div>
          <div style="font-size:12px;font-weight:800;color:#fde68a;margin-bottom:6px;">★ Öne Çıkan İlanlar</div>
          <div style="display:flex;flex-direction:column;gap:10px;">
            ${featured.slice(0, 2).map(cardHtml).join('')}
          </div>
        </div>` : ''}

      <!-- All / Filtered Listings -->
      <div>
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
          <span style="font-size:12px;font-weight:800;color:#fff;">🆕 Yeni Eklenen İlanlar (${filtered.length})</span>
        </div>
        <div style="display:flex;flex-direction:column;gap:11px;">
          ${filtered.length ? filtered.map(cardHtml).join('') : `<div class="list-card" style="justify-content:center;color:var(--text-secondary);font-size:12px;">Aramanıza uygun aktif ilan bulunamadı.</div>`}
        </div>
      </div>
    </div>`;
};

window.renderExchangeBoard = window.renderMarketplaceBoard;

window.mktSetSearch = function(val) {
  _mktUi().q = val;
  if (typeof window.renderApp === 'function') window.renderApp();
  const el = document.getElementById('mkt-search-input');
  if (el) { el.focus(); const len = el.value.length; try { el.setSelectionRange(len, len); } catch (_) {} }
};

window.mktSetSort = function(val) {
  _mktUi().sort = val;
  if (typeof window.renderApp === 'function') window.renderApp();
};

window.mktSetGame = function(gameId) {
  _mktUi().gameId = gameId;
  if (typeof window.renderApp === 'function') window.renderApp();
};

window.mktFilterTag = function(tag) {
  const mu = _mktUi();
  mu.hashtag = tag || '';
  if (window.state.activeModal) window.closeModal();
  if (typeof window.setStoreTab === 'function') window.setStoreTab('exchange');
  else if (typeof window.renderApp === 'function') window.renderApp();
};

/* ---- Smart Auto-Save Draft Engine (Per-User, Multi-Draft, Debounced + Immediate Flush, Offline Safe) ---- */

const _MKT_DRAFT_PREFIX = 'lobiyogo_mkt_drafts:';
const _MKT_AUTOSAVE_MS = 450;
let _mktSaveTimer = null;

function _mktCurrentUserId() {
  try {
    const me = typeof window.getMe === 'function' ? window.getMe() : null;
    return (me && me.id) ? String(me.id) : 'anon';
  } catch (_) {
    return 'anon';
  }
}

function _mktStorageKey(userId = _mktCurrentUserId()) {
  return _MKT_DRAFT_PREFIX + userId;
}

window.mktLoadDrafts = function(userId = _mktCurrentUserId()) {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(_mktStorageKey(userId));
    const arr = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(arr)) return [];
    return arr
      .filter(d => d && typeof d === 'object' && d.id && d.userId === userId)
      .sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0));
  } catch (_) {
    return [];
  }
};

function _mktSaveDraftsArray(userId, arr) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(_mktStorageKey(userId), JSON.stringify(arr));
  } catch (_) {}
}

function _mktIsDraftMeaningful(d) {
  if (!d || d.editId) return false;
  return Boolean(
    String(d.title || '').trim() ||
    String(d.desc || '').trim() ||
    String(d.hashtagsText || '').trim() ||
    String(d.customGameName || '').trim() ||
    (Array.isArray(d.photos) && d.photos.length > 0)
  );
}

function _mktSerializeDraftPhotos(photos = []) {
  return (photos || []).map(p => {
    if (p && typeof p === 'object') {
      return { src: String(p.src || ''), uploadState: p.uploadState || 'uploaded' };
    }
    return { src: String(p || ''), uploadState: 'uploaded' };
  }).filter(p => _mktSafeImg(p.src)).slice(0, 10);
}

window.mktGetDraftPhotoSrcs = function(d) {
  return ((d && d.photos) || []).map(p => (p && typeof p === 'object') ? p.src : p).filter(_mktSafeImg);
};

window.mktFlushDraftSave = function(reason = 'manual') {
  if (_mktSaveTimer) {
    clearTimeout(_mktSaveTimer);
    _mktSaveTimer = null;
  }
  const mu = _mktUi();
  const d = mu.draft;
  if (!d || d.editId || d.publishing) return null;
  if (!_mktIsDraftMeaningful(d)) return null;

  const userId = _mktCurrentUserId();
  if (!d.id) d.id = 'drf_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
  d.userId = userId;
  d.version = (d.version || 0) + 1;
  d.updatedAtMs = Date.now();
  const isOnline = (typeof navigator === 'undefined' || navigator.onLine !== false);
  d.syncState = isOnline ? 'synced' : 'offline_pending';

  const record = {
    id: d.id,
    userId,
    version: d.version,
    title: String(d.title || '').slice(0, 80),
    gameId: d.gameId || 'pubg_mobile',
    customGameName: String(d.customGameName || '').slice(0, 50),
    hashtagsText: String(d.hashtagsText || '').slice(0, 500),
    desc: String(d.desc || '').slice(0, 5000),
    photos: _mktSerializeDraftPhotos(d.photos),
    coverIndex: Math.max(0, Math.min(Math.max(0, (d.photos || []).length - 1), Number(d.coverIndex) || 0)),
    packageId: d.packageId || 'pkg_48h',
    termsAccepted: Boolean(d.termsAccepted),
    step: Math.max(1, Math.min(3, Number(d.step) || 1)),
    updatedAtMs: d.updatedAtMs,
    syncState: d.syncState,
  };

  const list = window.mktLoadDrafts(userId).filter(x => x.id !== record.id);
  list.unshift(record);
  _mktSaveDraftsArray(userId, list);

  const badge = typeof document !== 'undefined' ? document.getElementById('mkt-draft-status') : null;
  if (badge) {
    const hm = new Date(d.updatedAtMs).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    badge.textContent = isOnline ? `✓ Taslak kaydedildi • ${hm}` : `📴 Çevrimdışı kaydedildi • ${hm}`;
  }
  if (isOnline && window.LOBI_FIREBASE && typeof window.LOBI_FIREBASE.saveDraftToFirestore === 'function') {
    window.LOBI_FIREBASE.saveDraftToFirestore(record);
  }
  return record;
};

window.mktScheduleDraftSave = function() {
  const badge = typeof document !== 'undefined' ? document.getElementById('mkt-draft-status') : null;
  if (badge) badge.textContent = '⏳ Kaydediliyor…';
  if (_mktSaveTimer) clearTimeout(_mktSaveTimer);
  _mktSaveTimer = setTimeout(() => {
    window.mktSyncDraftInputs();
    window.mktFlushDraftSave('debounce');
  }, _MKT_AUTOSAVE_MS);
};

window.mktDeleteDraftById = function(draftId, userId = _mktCurrentUserId()) {
  const list = window.mktLoadDrafts(userId).filter(x => x.id !== draftId);
  _mktSaveDraftsArray(userId, list);
  if (window.LOBI_FIREBASE && typeof window.LOBI_FIREBASE.deleteDraftFromFirestore === 'function') {
    window.LOBI_FIREBASE.deleteDraftFromFirestore(draftId);
  }
};

window.mktPushDraftToServer = async function(record) {
  if (!record) return { ok: false, reason: 'no_record' };
  const apiBase = (window.VEXONA_API_BASE || window.LOBIYOGO_API_BASE || '').replace(/\/+$/, '');
  const token = window.authToken || (window.state && window.state.accessToken) || '';
  if (!apiBase || !token) return { ok: true, localOnly: true };
  if (typeof fetch !== 'function') return { ok: false, reason: 'no_fetch' };
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return { ok: false, reason: 'offline' };
  try {
    const resp = await fetch(`${apiBase}/api/v1/marketplace/drafts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify({
        ...record,
        description: record.desc,
        expectedVersion: record.version ? Math.max(1, record.version - 1) : undefined,
        clientUpdatedAtMs: record.updatedAtMs,
      }),
    });
    if (resp.status === 409) {
      return { ok: false, conflict: true };
    }
    if (!resp.ok) return { ok: false, status: resp.status };
    const data = await resp.json();
    return { ok: true, serverDraft: data.draft || null };
  } catch (_) {
    return { ok: false, reason: 'network_error' };
  }
};

window.mktSyncOfflineDrafts = async function() {
  const userId = _mktCurrentUserId();
  const list = window.mktLoadDrafts(userId);
  let changed = false;
  for (const d of list) {
    if (d.syncState === 'offline_pending') {
      const res = await window.mktPushDraftToServer(d);
      if (res.ok) {
        d.syncState = 'synced';
        if (res.serverDraft && res.serverDraft.version) d.version = res.serverDraft.version;
        changed = true;
      } else if (res.conflict) {
        d.syncState = 'conflict';
        changed = true;
      }
    }
  }
  if (changed) _mktSaveDraftsArray(userId, list);
};

window.mktRetryPhotoUpload = function(idx) {
  const d = _mktUi().draft;
  if (!d || !Array.isArray(d.photos) || !d.photos[idx]) return;
  const item = d.photos[idx];
  if (item && typeof item === 'object') {
    item.uploadState = 'uploaded';
  } else {
    d.photos[idx] = { src: String(item || ''), uploadState: 'uploaded' };
  }
  window.mktFlushDraftSave('photo_retry');
  if (typeof window.showToast === 'function') window.showToast('Fotoğraf yüklemesi tamamlandı ✓');
  if (typeof window.renderOverlays === 'function') window.renderOverlays();
};

// Crash / background / close / reconnect safety listeners
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function' && !window._mktDraftHooksBound) {
  window._mktDraftHooksBound = true;
  window.addEventListener('pagehide', () => { window.mktSyncDraftInputs(); window.mktFlushDraftSave('pagehide'); });
  window.addEventListener('beforeunload', () => { window.mktSyncDraftInputs(); window.mktFlushDraftSave('beforeunload'); });
  window.addEventListener('online', () => { window.mktSyncOfflineDrafts(); });
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        window.mktSyncDraftInputs();
        window.mktFlushDraftSave('hidden');
      }
    });
  }
}

window.mktOpenCreate = function(editId = null) {
  _mktEnsureState();
  const mu = _mktUi();
  if (editId) {
    const existing = window.state.exchangeListings.find(l => l.id === editId);
    window.mktResetDraft(existing);
    window.openModal('mkt_create');
    return;
  }
  const drafts = window.mktLoadDrafts();
  if (drafts.length > 0) {
    mu.resumePrompt = true;
    window.openModal('mkt_create');
    return;
  }
  mu.resumePrompt = false;
  window.mktResetDraft(null);
  window.openModal('mkt_create');
};

window.mktResumeDraft = function(draftId = null) {
  const mu = _mktUi();
  const drafts = window.mktLoadDrafts();
  const target = draftId ? drafts.find(d => d.id === draftId) : drafts[0];
  mu.resumePrompt = false;
  if (!target) {
    window.mktResetDraft(null);
  } else {
    mu.draft = {
      id: target.id,
      userId: target.userId,
      version: target.version || 1,
      editId: null,
      step: target.step || 1,
      photos: _mktSerializeDraftPhotos(target.photos),
      coverIndex: target.coverIndex || 0,
      title: target.title || '',
      gameId: target.gameId || 'pubg_mobile',
      customGameName: target.customGameName || '',
      hashtagsText: target.hashtagsText || '',
      desc: target.desc || '',
      packageId: target.packageId || 'pkg_48h',
      termsAccepted: Boolean(target.termsAccepted),
      updatedAtMs: target.updatedAtMs || Date.now(),
      syncState: target.syncState || 'synced',
      confirming: false,
    };
  }
  window.openModal('mkt_create');
};

window.mktStartNewFreshDraft = function() {
  // Never deletes previous drafts! Creates a brand-new independent draft.
  const mu = _mktUi();
  mu.resumePrompt = false;
  window.mktResetDraft(null);
  mu.draft.id = 'drf_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
  window.renderOverlays();
};

window.mktHideKeyboard = function() {
  try {
    const ae = typeof document !== 'undefined' ? document.activeElement : null;
    if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA')) ae.blur();
  } catch (_) {}
  try {
    if (window.VexonaNative && typeof window.VexonaNative.hideKeyboard === 'function') {
      window.VexonaNative.hideKeyboard();
    }
  } catch (_) {}
};

window.mktHandleBackNavigation = function() {
  const mu = _mktUi();
  window.mktSyncDraftInputs();
  const d = mu.draft;

  if (mu.resumePrompt) {
    mu.resumePrompt = false;
    window.closeModal();
    return 'handled';
  }
  if (mu.discardConfirm) {
    mu.discardConfirm = false;
    if (typeof window.renderOverlays === 'function') window.renderOverlays();
    return 'handled';
  }
  if (d && d.confirming) {
    d.confirming = false;
    if (typeof window.renderOverlays === 'function') window.renderOverlays();
    return 'handled';
  }

  // 1) Keyboard open -> close keyboard ONLY, stay in listing screen
  const ae = typeof document !== 'undefined' ? document.activeElement : null;
  const isMktInputFocused = ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA') &&
    String(ae.id || '').startsWith('mkt-');
  if (mu.keyboardOpen || isMktInputFocused) {
    window.mktHideKeyboard();
    mu.keyboardOpen = false;
    return 'handled';
  }

  // 2) Unsaved progress -> ask confirmation before exiting
  if (d && !d.editId && _mktIsDraftMeaningful(d)) {
    window.mktFlushDraftSave('before_discard_prompt');
    mu.discardConfirm = true;
    if (typeof window.renderOverlays === 'function') window.renderOverlays();
    return 'handled';
  }

  mu.discardConfirm = false;
  mu.resumePrompt = false;
  window.closeModal();
  return 'handled';
};

window.mktCancelDiscard = function() {
  _mktUi().discardConfirm = false;
  if (typeof window.renderOverlays === 'function') window.renderOverlays();
};

window.mktConfirmDiscardAndExit = function() {
  const mu = _mktUi();
  if (_mktSaveTimer) {
    clearTimeout(_mktSaveTimer);
    _mktSaveTimer = null;
  }
  if (mu.draft && mu.draft.id) {
    window.mktDeleteDraftById(mu.draft.id);
  }
  mu.draft = null;
  mu.discardConfirm = false;
  mu.resumePrompt = false;
  mu.keyboardOpen = false;
  window.mktHideKeyboard();
  window.closeModal();
};

window.mktCloseCreateModal = function() {
  return window.mktHandleBackNavigation();
};

window.MKT_MAX_PHOTOS = 3;

window.mktHandlePhotoFiles = async function(input) {
  const d = _mktUi().draft;
  if (!d || !input || !input.files) return;
  if (!Array.isArray(d.photos)) d.photos = [];
  const maxPhotos = window.MKT_MAX_PHOTOS || 3;
  const remain = maxPhotos - d.photos.length;
  if (remain <= 0) {
    window.showToast(`En fazla ${maxPhotos} fotoğraf ekleyebilirsiniz.`);
    input.value = '';
    return;
  }
  const files = Array.from(input.files).slice(0, remain);
  const existingSrcs = new Set(window.mktGetDraftPhotoSrcs(d));
  const allowedMimes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
  for (const file of files) {
    const mime = String(file.type || '').toLowerCase();
    if (mime.startsWith('video/')) {
      window.showToast('⛔ Video yükleme kesinlikle kapalıdır.');
      continue;
    }
    if (!allowedMimes.has(mime)) {
      window.showToast('Yalnızca JPEG, PNG, WebP veya GIF fotoğraf yükleyebilirsiniz.');
      continue;
    }
    try {
      if (typeof window.flappyVerifyImageMagicBytes === 'function') {
        await window.flappyVerifyImageMagicBytes(file);
      }
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = ev => resolve(String(ev.target?.result || ''));
        reader.onerror = () => reject(new Error('Fotoğraf okunamadı.'));
        reader.readAsDataURL(file);
      });
      if (!_mktSafeImg(dataUrl)) {
        window.showToast('Geçersiz görsel formatı.');
        continue;
      }
      if (existingSrcs.has(dataUrl)) {
        window.showToast('Aynı fotoğraf zaten eklendi.');
        continue;
      }
      if (d.photos.length < maxPhotos) {
        existingSrcs.add(dataUrl);
        d.photos.push({ src: dataUrl, uploadState: 'uploaded' });
      }
    } catch (err) {
      window.showToast('⛔ ' + (err?.message || 'Fotoğraf eklenemedi.'));
    }
  }
  input.value = '';
  window.mktFlushDraftSave('photo_add');
  if (typeof window.renderOverlays === 'function') window.renderOverlays();
};

window.mktMovePhoto = function(idx, delta) {
  const d = _mktUi().draft;
  if (!d) return;
  const target = idx + delta;
  if (target < 0 || target >= d.photos.length) return;
  const [item] = d.photos.splice(idx, 1);
  d.photos.splice(target, 0, item);
  if (d.coverIndex === idx) d.coverIndex = target;
  else if (d.coverIndex === target) d.coverIndex = idx;
  window.mktFlushDraftSave('photo_reorder');
  window.renderOverlays();
};

window.mktRemovePhoto = function(idx) {
  const d = _mktUi().draft;
  if (!d) return;
  d.photos.splice(idx, 1);
  if (d.coverIndex >= d.photos.length) d.coverIndex = Math.max(0, d.photos.length - 1);
  window.mktFlushDraftSave('photo_remove');
  window.renderOverlays();
};

window.mktSetCoverPhoto = function(idx) {
  const d = _mktUi().draft;
  if (!d) return;
  d.coverIndex = idx;
  window.mktFlushDraftSave('cover_change');
  window.renderOverlays();
};

window.mktSyncDraftInputs = function() {
  const d = _mktUi().draft;
  if (!d) return;
  const t = document.getElementById('mkt-title');
  const g = document.getElementById('mkt-game');
  const cg = document.getElementById('mkt-custom-game');
  const ht = document.getElementById('mkt-hashtags');
  const desc = document.getElementById('mkt-desc');
  const trm = document.getElementById('mkt-terms');
  if (t) d.title = t.value.slice(0, 80);
  if (g) d.gameId = g.value;
  if (cg) d.customGameName = cg.value.slice(0, 50);
  if (ht) d.hashtagsText = ht.value;
  if (desc) d.desc = desc.value.slice(0, 5000);
  if (trm) d.termsAccepted = trm.checked;
};

window.mktGoStep = function(step) {
  window.mktSyncDraftInputs();
  const d = _mktUi().draft;
  if (!d) return;
  window.mktFlushDraftSave('step_change');
  if (step === 3 && !d.editId) {
    if (String(d.title || '').trim().length < 3) { window.showToast('İlan başlığı en az 3 karakter olmalı.'); return; }
    if (String(d.desc || '').trim().length < 10) { window.showToast('Açıklama en az 10 karakter olmalı.'); return; }
  }
  d.step = step;
  d.confirming = false;
  window.mktFlushDraftSave('step_commit');
  window.renderOverlays();
};

window.mktSelectPkg = function(pkgId) {
  const d = _mktUi().draft;
  if (!d) return;
  d.packageId = pkgId;
  window.mktFlushDraftSave('pkg_change');
  window.renderOverlays();
};

window.mktAskConfirm = function() {
  window.mktSyncDraftInputs();
  const d = _mktUi().draft;
  if (!d) return;
  window.mktFlushDraftSave('pre_confirm');
  if (!d.termsAccepted) { window.showToast('Devam etmek için bilgilendirme metnini onaylayınız.'); return; }
  const hasPendingPhoto = (d.photos || []).some(p => p && typeof p === 'object' && (p.uploadState === 'pending' || p.uploadState === 'failed'));
  if (hasPendingPhoto) {
    window.showToast('Tüm fotoğrafların yüklenmesi tamamlanmadan ilan yayınlanamaz.');
    return;
  }
  if (d.editId) {
    window.mktSaveEdit();
    return;
  }
  d.confirming = true;
  window.renderOverlays();
};

window.mktSaveEdit = function() {
  const d = _mktUi().draft;
  if (!d || !d.editId) return;
  const lst = window.state.exchangeListings.find(l => l.id === d.editId);
  if (!lst) return;
  lst.title = String(d.title || '').trim().slice(0, 80);
  const gInfo = _mktGameInfo(d.gameId);
  lst.gameId = gInfo.id;
  lst.category = gInfo.name;
  lst.desc = String(d.desc || '').trim().slice(0, 5000);
  lst.hashtags = _mktNormalizeTags(d.hashtagsText);
  lst.images = [...d.photos];
  lst.coverIndex = Math.max(0, Math.min(Math.max(0, d.photos.length - 1), d.coverIndex || 0));
  lst.img = lst.images[lst.coverIndex] || '';
  _mktUi().draft = null;
  if (typeof window.saveVexonaState === 'function') window.saveVexonaState();
  window.closeModal();
  window.showToast('İlan güncellendi ✓');
};

window.mktConfirmPublish = function() {
  _mktEnsureState();
  const d = _mktUi().draft;
  if (!d || d.publishing) return;
  const pkg = window.state.mktPackages.find(p => p.id === d.packageId);
  if (!pkg) { window.showToast('Geçersiz paket.'); return; }
  if (!d.termsAccepted) {
    d.confirming = false;
    window.showToast('İlanı paylaşmak için bilgilendirme ve sorumluluk metnini işaretlemelisiniz.');
    window.renderOverlays();
    return;
  }
  const gInfo = _mktGameInfo(d.gameId);
  if (!gInfo.allowed) {
    window.showToast(`${gInfo.name} için ilan yayınlanamaz.`);
    return;
  }
  const photos = window.mktGetDraftPhotoSrcs(d);
  const quote = typeof window.flappyCalculateListingQuote === 'function'
    ? window.flappyCalculateListingQuote(pkg.id, photos.length)
    : { label: pkg.label, photoCount: photos.length, totalMinor: pkg.feeTryMinor || 5000, displayDuration: '50,00 TL', displayPhotos: '0,00 TL', displayTotal: '50,00 TL' };

  // STRICT: Zero fake payment! Never publish a listing or upload photos without server-verified payment.
  if (!window.FLAPPY_PAYMENT_PROVIDER_CONFIGURED) {
    d.confirming = false;
    if (typeof window.flappyOpenPaymentRequiredModal === 'function') {
      window.flappyOpenPaymentRequiredModal({
        type: 'listing',
        title: `İlan Yayını (${quote.label})`,
        amountMinor: quote.totalMinor,
        description: `Süre: ${quote.displayDuration} + ${quote.photoCount} fotoğraf (${quote.displayPhotos}) = Toplam ${quote.displayTotal}. Normal ve VIP üyeler için aynı tarife uygulanır.`,
      });
    } else {
      window.showToast(`⛔ Gerçek ödeme sağlayıcısı yapılandırılmadı (Gerekli: ${quote.displayTotal}).`);
    }
    return;
  }

  d.publishing = true;
  const now = Date.now();
  const listingId = 'ex_' + now + '_' + Math.random().toString(36).slice(2, 6);
  const gameName = d.gameId === 'other' ? String(d.customGameName || 'Diğer').trim() : gInfo.name;
  const tags = _mktNormalizeTags(d.hashtagsText);
  const coverIdx = Math.max(0, Math.min(Math.max(0, photos.length - 1), d.coverIndex || 0));

  const newListingObj = {
    id: listingId,
    sellerId: me.id,
    title: String(d.title || '').trim().slice(0, 80),
    gameId: d.gameId,
    category: gameName,
    desc: String(d.desc || '').trim().slice(0, 5000),
    hashtags: tags,
    images: photos,
    img: photos[coverIdx] || 'assets/cat_battle_royale.jpg',
    coverIndex: coverIdx,
    packageId: pkg.id,
    durationHours: pkg.durationHours,
    feeGoldPaid: pkg.feeGold,
    featured: pkg.durationHours >= 168,
    views: 0,
    status: 'active',
    fav: false,
    publishedAtMs: now,
    expiresAtMs: now + pkg.durationHours * 3600000,
    expiringSoonNotified: false,
    expiredNotified: false,
  };
  window.state.exchangeListings.unshift(newListingObj);
  if (window.LOBI_FIREBASE && typeof window.LOBI_FIREBASE.publishListingToFirestore === 'function') {
    window.LOBI_FIREBASE.publishListingToFirestore(newListingObj);
  }

  if (!Array.isArray(window.state.transactions)) window.state.transactions = [];
  window.state.transactions.unshift({
    id: 'tx_mkt_' + now,
    title: `İlan Yayınlama (${pkg.label})`,
    amount: -pkg.feeGold,
    time: 'Az önce',
    type: 'spend',
  });

  // Delete draft ONLY after successful listing publication & Loby Gold debit
  if (d.id) window.mktDeleteDraftById(d.id);
  _mktUi().draft = null;
  if (typeof window.saveVexonaState === 'function') window.saveVexonaState();
  if (typeof window.setStoreTab === 'function') window.setStoreTab('exchange');
  window.closeModal();
  window.showToast(`İlan yayınlandı! -${pkg.feeGold} Loby Gold ✓`);
};

window.renderMktCreateModal = function() {
  _mktEnsureState();
  const mu = _mktUi();

  if (mu.resumePrompt) {
    const drafts = window.mktLoadDrafts();
    const latest = drafts[0];
    return `
      <div class="sheet-header"><div class="sheet-title">📝 Kayıtlı Taslak Bulundu</div><button class="icon-btn" onclick="window.ui.mkt.resumePrompt=false;window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
      <div style="display:flex;flex-direction:column;gap:12px;">
        <div class="list-card" style="flex-direction:column;align-items:flex-start;gap:6px;padding:14px;background:rgba(34,211,238,0.08);border-color:rgba(34,211,238,0.3);">
          <div style="font-size:13.5px;font-weight:700;color:#fff;line-height:1.45;">
            Yarım kalan bir ilan oluşturma işlemin var. Kaldığın yerden devam etmek ister misin?
          </div>
          ${latest ? `<div style="font-size:11.5px;color:var(--text-secondary);"><b>${window.esc(latest.title || 'Başlıksız Taslak')}</b> • ${window.esc(window.mktFormatDate(latest.updatedAtMs))} (${drafts.length} taslak)</div>` : ''}
        </div>
        <div class="grid-2" style="gap:8px;">
          <button class="btn-secondary" style="padding:11px;" onclick="window.mktStartNewFreshDraft()">Yeni İlan Oluştur</button>
          <button class="btn-primary" style="padding:11px;" onclick="window.mktResumeDraft('${latest ? window.SENTINEL.escAttr(latest.id) : ''}')">Kaldığım Yerden Devam Et</button>
        </div>
      </div>`;
  }

  if (mu.discardConfirm) {
    return `
      <div class="sheet-header"><div class="sheet-title">⚠️ Çıkış Onayı</div><button class="icon-btn" onclick="window.mktCancelDiscard()">${window.VEXONA_ICONS.close}</button></div>
      <div style="display:flex;flex-direction:column;gap:12px;">
        <div class="list-card" style="padding:14px;background:rgba(244,63,94,0.1);border-color:rgba(244,63,94,0.35);font-size:13.5px;font-weight:700;color:#fff;line-height:1.45;">
          Çıkmak istiyor musun? İlerlemen silinecek.
        </div>
        <div class="grid-2" style="gap:8px;">
          <button class="btn-secondary" style="padding:11px;" onclick="window.mktCancelDiscard()">Vazgeç</button>
          <button class="btn-danger" style="padding:11px;" onclick="window.mktConfirmDiscardAndExit()">Çık</button>
        </div>
      </div>`;
  }

  if (!mu.draft) window.mktResetDraft();
  const d = mu.draft;
  const me = window.getMe();
  const pkgs = window.state.mktPackages;
  const selectedPkg = pkgs.find(p => p.id === d.packageId) || pkgs[0];
  const games = window.state.mktGamePolicies;

  if (d.confirming) {
    const draftPhotos = window.mktGetDraftPhotoSrcs(d);
    const quote = typeof window.flappyCalculateListingQuote === 'function'
      ? window.flappyCalculateListingQuote(selectedPkg.id, draftPhotos.length)
      : { label: selectedPkg.label, photoCount: draftPhotos.length, displayDuration: '50,00 TL', displayPhotos: '0,00 TL', displayTotal: '50,00 TL' };
    return `
      <div class="sheet-header"><div class="sheet-title">💳 Yayın Onayı</div><button class="icon-btn" onclick="window.ui.mkt.draft.confirming=false;window.renderOverlays()">${window.VEXONA_ICONS.close}</button></div>
      <div style="display:flex;flex-direction:column;gap:12px;">
        <div class="list-card" style="flex-direction:column;align-items:flex-start;gap:8px;padding:14px;background:rgba(124,58,237,0.12);border-color:rgba(167,139,250,0.4);">
          <div style="font-size:13.5px;font-weight:700;color:#fff;line-height:1.5;">
            Süre: <b>${window.esc(quote.label)}</b> (${window.esc(quote.displayDuration)})<br/>
            Fotoğraf: <b>${quote.photoCount} adet</b> (${quote.photosMinor > 0 ? window.esc(quote.displayPhotos) : 'Ücretsiz'})<br/>
            Toplam: <b style="color:#fde68a;">${window.esc(quote.displayTotal)}</b>
          </div>
        </div>
        <div class="grid-2" style="gap:8px;">
          <button class="btn-secondary" style="padding:11px;" onclick="window.ui.mkt.draft.confirming=false;window.renderOverlays()">Vazgeç</button>
          <button class="btn-gold" style="padding:11px;" onclick="window.mktConfirmPublish()">Ödemeye Geç ve Yayınla</button>
        </div>
      </div>`;
  }

  return `
    <div class="sheet-header"><div class="sheet-title">${d.editId ? '✏️ İlanı Düzenle' : '📢 Yeni İlan Ver'} (Adım ${d.step}/3)</div><button class="icon-btn" onclick="window.mktCloseCreateModal()">${window.VEXONA_ICONS.close}</button></div>
    <div style="display:flex;align-items:flex-start;gap:8px;padding:9px 11px;margin-bottom:9px;border-radius:11px;background:rgba(245,158,11,0.12);border:1px solid rgba(251,191,36,0.42);color:#fef3c7;font-size:11px;line-height:1.45;">
      <span style="flex-shrink:0;width:19px;height:19px;border-radius:999px;background:rgba(245,158,11,0.28);border:1px solid rgba(251,191,36,0.75);color:#fde68a;display:inline-flex;align-items:center;justify-content:center;font-weight:900;font-size:12px;">!</span>
      <span><b>LobyGo</b>, kullanıcılar arasındaki alım, satım, ödeme veya hesap devri işlemlerine kesinlikle karışmaz ve aracılık etmez; yalnızca ilanların sergilendiği bir <b>raf (yer sağlayıcı)</b> hizmeti sunar. Tüm hukuki ve mali sorumluluk ilan sahibine aittir.</span>
    </div>
    <div style="display:flex;gap:6px;margin-bottom:10px;">
      ${[1, 2, 3].map(st => `<div style="flex:1;height:4px;border-radius:999px;background:${d.step >= st ? 'linear-gradient(90deg,#9333ea,#22d3ee)' : 'rgba(255,255,255,0.12)'};"></div>`).join('')}
    </div>
    ${d.step === 1 ? `
      <div style="display:flex;flex-direction:column;gap:10px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div style="font-size:12.5px;font-weight:700;color:#fff;">📷 Fotoğraf Ekle (${d.photos.length}/3)</div>
        </div>
        <div style="font-size:11px;color:var(--text-secondary);line-height:1.45;">
          En fazla <b>3 fotoğraf</b> ekleyebilirsiniz. ( video eklenmez sadece fotoğraf )
        </div>
        ${d.photos.length < 3 ? `
          <div class="grid-2" style="gap:8px;">
            <label class="btn-primary" style="padding:10px;font-size:12px;text-align:center;cursor:pointer;">
              🖼️ Galeriden Seç
              <input type="file" hidden multiple accept="image/jpeg,image/png,image/webp,image/gif" onchange="window.mktHandlePhotoFiles(this)" />
            </label>
            <label class="btn-secondary" style="padding:10px;font-size:12px;text-align:center;cursor:pointer;">
              📸 Kamera
              <input type="file" hidden accept="image/jpeg,image/png,image/webp,image/gif" capture="environment" onchange="window.mktHandlePhotoFiles(this)" />
            </label>
          </div>
        ` : `<div style="font-size:11px;color:#fde68a;font-weight:700;text-align:center;padding:6px;border-radius:9px;background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.3);">Maksimum 3 fotoğraf sınırına ulaşıldı.</div>`}
        ${d.photos.length ? `
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:7px;">
            ${d.photos.map((item, i) => {
              const src = (item && typeof item === 'object') ? item.src : item;
              const uState = (item && typeof item === 'object') ? (item.uploadState || 'uploaded') : 'uploaded';
              return `
              <div style="position:relative;border-radius:10px;overflow:hidden;border:2px solid ${uState === 'failed' ? '#f43f5e' : d.coverIndex === i ? '#f59e0b' : 'rgba(255,255,255,0.12)'};aspect-ratio:1/1;background:#0f172a;">
                <img src="${src}" style="width:100%;height:100%;object-fit:cover;display:block;opacity:${uState === 'uploaded' ? 1 : 0.6};" />
                ${uState !== 'uploaded' ? `<button type="button" onclick="window.mktRetryPhotoUpload(${i})" style="position:absolute;inset:auto 4px 22px 4px;background:rgba(244,63,94,0.92);color:#fff;font-size:8.5px;font-weight:700;padding:2px 4px;border-radius:5px;">${uState === 'failed' ? '↻ Tekrar Dene' : '⏳ Yükleniyor'}</button>` : ''}
                ${d.coverIndex === i ? `<span style="position:absolute;top:3px;left:3px;background:#f59e0b;color:#000;font-size:9px;font-weight:800;padding:1px 5px;border-radius:6px;">KAPAK</span>` : `<button type="button" onclick="window.mktSetCoverPhoto(${i})" style="position:absolute;top:3px;left:3px;background:rgba(0,0,0,0.7);color:#fff;font-size:8.5px;padding:2px 4px;border-radius:5px;">Kapak Yap</button>`}
                <button type="button" onclick="window.mktRemovePhoto(${i})" style="position:absolute;top:3px;right:3px;background:rgba(244,63,94,0.92);color:#fff;width:19px;height:19px;border-radius:999px;font-size:10px;">✕</button>
                <div style="position:absolute;bottom:2px;left:2px;right:2px;display:flex;justify-content:space-between;">
                  <button type="button" onclick="window.mktMovePhoto(${i},-1)" style="background:rgba(0,0,0,0.7);color:#fff;font-size:10px;padding:1px 5px;border-radius:5px;">←</button>
                  <button type="button" onclick="window.mktMovePhoto(${i},1)" style="background:rgba(0,0,0,0.7);color:#fff;font-size:10px;padding:1px 5px;border-radius:5px;">→</button>
                </div>
              </div>`;
            }).join('')}
          </div>` : `<div class="list-card" style="justify-content:center;color:var(--text-muted);font-size:12px;">Henüz fotoğraf eklenmedi. (İsteğe bağlı, en fazla 3 adet)</div>`}
        <button class="btn-primary" style="width:100%;padding:11px;" onclick="window.mktGoStep(2)">Devam Et →</button>
      </div>
    ` : d.step === 2 ? `
      <div style="display:flex;flex-direction:column;gap:9px;">
        <div class="field">
          <label>İlan Başlığı <span style="float:right;color:var(--text-muted);font-size:10px;">${(d.title || '').length}/80</span></label>
          <input id="mkt-title" type="text" maxlength="80" value="${window.esc(d.title)}" placeholder="Örn: Battle Royale Sezon 4 Koleksiyonluk Hesap" onfocus="if(window.ui.mkt)window.ui.mkt.keyboardOpen=true" onblur="if(window.ui.mkt)window.ui.mkt.keyboardOpen=false" oninput="window.ui.mkt.draft.title=this.value;window.mktScheduleDraftSave()" />
        </div>
        <div class="field">
          <label>Kategori</label>
          <select id="mkt-game" onchange="window.mktSyncDraftInputs();window.mktFlushDraftSave('game_change')">
            ${games.filter(g => g.allowed).map(g => `<option value="${g.id}" ${d.gameId === g.id ? 'selected' : ''}>${g.icon} ${window.esc(g.name)}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label>Hashtag'ler (boşlukla ayır)</label>
          <input id="mkt-hashtags" type="text" value="${window.esc(d.hashtagsText)}" placeholder="#BattleRoyale #NadirSkinler #Koleksiyon" onfocus="if(window.ui.mkt)window.ui.mkt.keyboardOpen=true" onblur="if(window.ui.mkt)window.ui.mkt.keyboardOpen=false" oninput="window.ui.mkt.draft.hashtagsText=this.value;window.mktScheduleDraftSave()" />
        </div>
        <div class="field">
          <label>Açıklama (Satış fiyatı alanı yoktur) <span style="float:right;color:var(--text-muted);font-size:10px;">${(d.desc || '').length}/5000</span></label>
          <textarea id="mkt-desc" rows="5" maxlength="5000" placeholder="Hesabın seviyesi, kostümleri, başarımları, bağlı platform vb. detayları yazınız..." onfocus="if(window.ui.mkt)window.ui.mkt.keyboardOpen=true" onblur="if(window.ui.mkt)window.ui.mkt.keyboardOpen=false" oninput="window.ui.mkt.draft.desc=this.value;window.mktScheduleDraftSave()">${window.esc(d.desc)}</textarea>
        </div>
        <div class="grid-2" style="gap:8px;">
          <button class="btn-secondary" style="padding:10px;" onclick="window.mktGoStep(1)">← Geri</button>
          <button class="btn-primary" style="padding:10px;" onclick="window.mktGoStep(3)">Devam Et →</button>
        </div>
      </div>
    ` : `
      <div style="display:flex;flex-direction:column;gap:10px;">
        ${!d.editId ? `
          <div style="font-size:12px;font-weight:700;color:#fff;">Yayın Süresi Paketi</div>
          <div style="display:flex;flex-direction:column;gap:7px;">
            ${pkgs.map(pk => {
              const q = typeof window.flappyCalculateListingQuote === 'function' ? window.flappyCalculateListingQuote(pk.id, 0) : { displayDuration: ((pk.feeTryMinor || 5000) / 100).toFixed(2) + ' TL' };
              return `
              <button type="button" onclick="window.mktSelectPkg('${pk.id}')" class="list-card" style="cursor:pointer;border-color:${d.packageId === pk.id ? '#a855f7' : 'rgba(255,255,255,0.1)'};background:${d.packageId === pk.id ? 'rgba(147,51,234,0.18)' : 'rgba(15,23,42,0.7)'};padding:11px 12px;">
                <div style="text-align:left;">
                  <div style="font-size:13px;font-weight:700;color:#fff;">${window.esc(pk.label)}</div>
                  <div style="font-size:10.5px;color:var(--text-secondary);">Süre sonunda ilan sunucu tarafında pasife alınır.</div>
                </div>
                <div style="font-weight:800;font-size:13.5px;color:#fde68a;white-space:nowrap;">${window.esc(q.displayDuration)}</div>
              </button>`;
            }).join('')}
          </div>` : ''}
        <div class="list-card" style="flex-direction:column;align-items:flex-start;gap:8px;padding:11px;background:rgba(245,158,11,0.08);border-color:rgba(245,158,11,0.38);">
          <div style="font-size:11.5px;font-weight:800;color:#fde68a;">⚖️ Hukuki Bilgilendirme ve Sorumluluk Reddi</div>
          <div style="font-size:10.5px;color:#fef3c7;line-height:1.5;max-height:140px;overflow-y:auto;padding-right:4px;">${window.esc(window.MKT_DISCLAIMER_TEXT)}</div>
          <div style="font-size:10px;color:#fda4af;line-height:1.4;">${window.esc(window.MKT_LEGAL_REVIEW_NOTE)}</div>
          <label style="display:flex;align-items:flex-start;gap:8px;font-size:11.5px;color:#fff;font-weight:600;cursor:pointer;">
            <input id="mkt-terms" type="checkbox" ${d.termsAccepted ? 'checked' : ''} onchange="window.ui.mkt.draft.termsAccepted=this.checked;window.mktFlushDraftSave('terms_change');window.renderOverlays();" style="margin-top:2px;accent-color:#f59e0b;" />
            <span>Yukarıdaki hukuki bilgilendirme, sorumluluk reddi ve <button type="button" onclick="window.openModal('mkt_rules')" style="background:none;border:none;color:var(--accent-cyan);text-decoration:underline;padding:0;font-size:11.5px;font-weight:700;">İlan Kuralları ve Kullanım Koşulları</button>’nı okudum, anladım ve kabul ediyorum.</span>
          </label>
        </div>
        <div class="grid-2" style="gap:8px;">
          <button class="btn-secondary" style="padding:11px;" onclick="window.mktGoStep(2)">← Geri</button>
          <button id="mkt-publish-btn" class="btn-gold" style="padding:11px;${!d.termsAccepted ? 'opacity:0.45;cursor:not-allowed;' : ''}" ${!d.termsAccepted ? 'disabled' : ''} onclick="window.mktAskConfirm()">${d.editId ? 'Değişiklikleri Kaydet' : 'İlanı Yayınla'}</button>
        </div>
        <div style="font-size:10px;color:var(--text-muted);text-align:center;">İlan verilerinin işlenmesi hakkında: <a href="legal/privacy-policy.html" style="color:#67e8f9;">Gizlilik &amp; KVKK Aydınlatma Metni</a></div>
      </div>
    `}
  `;
};

/* ---- Listing Detail + Lightbox + DM Seller ---- */

window.mktOpenDetail = function(id) {
  _mktEnsureState();
  const lst = window.state.exchangeListings.find(l => l.id === id);
  if (!lst) return;
  const me = window.getMe();
  if (lst.sellerId !== me.id) lst.views = (lst.views || 0) + 1;
  const mu = _mktUi();
  mu.detailId = id;
  mu.detailSlide = lst.coverIndex || 0;
  window.openModal('mkt_detail');
};

window.mktDetailSlide = function(delta) {
  const mu = _mktUi();
  const lst = window.state.exchangeListings.find(l => l.id === mu.detailId);
  if (!lst || !(lst.images || []).length) return;
  const n = lst.images.length;
  mu.detailSlide = (mu.detailSlide + delta + n) % n;
  window.renderOverlays();
};

window.mktMessageSeller = function(id) {
  const lst = window.state.exchangeListings.find(l => l.id === id);
  if (!lst) return;
  window.ui.mktPendingChatHint = `Merhaba, mağazadaki "${lst.title}" ilanınızı gördüm. Hesap hakkında daha fazla bilgi alabilir miyim?`;
  window.openDirectChat(lst.sellerId);
  window.showToast('Öneri mesajı hazır — göndermek için kendiniz onaylayın.');
};

window.renderMktDetailModal = function() {
  _mktEnsureState();
  const mu = _mktUi();
  const lst = window.state.exchangeListings.find(l => l.id === mu.detailId);
  if (!lst) return `<div class="sheet-header"><div class="sheet-title">İlan Bulunamadı</div><button class="icon-btn" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>`;
  const me = window.getMe();
  const seller = window.getUser(lst.sellerId);
  const gInfo = _mktGameInfo(lst.gameId);
  const imgs = (lst.images || []).filter(_mktSafeImg);
  const curImg = imgs[mu.detailSlide] || imgs[0] || '';
  const isMe = seller.id === me.id;

  return `
    <div class="sheet-header"><div class="sheet-title">${gInfo.icon} ${window.esc(lst.category || gInfo.name)} İlanı</div><button class="icon-btn" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
    <div style="display:flex;flex-direction:column;gap:11px;">
      ${curImg ? `
        <div style="position:relative;border-radius:14px;overflow:hidden;background:#0f172a;aspect-ratio:16/10;">
          <img src="${curImg}" onclick="window.openPhotoLightbox('${window.SENTINEL.escAttr(curImg)}')" style="width:100%;height:100%;object-fit:cover;cursor:zoom-in;display:block;" />
          ${imgs.length > 1 ? `
            <button onclick="window.mktDetailSlide(-1)" style="position:absolute;left:8px;top:50%;transform:translateY(-50%);background:rgba(0,0,0,0.65);color:#fff;width:32px;height:32px;border-radius:999px;">‹</button>
            <button onclick="window.mktDetailSlide(1)" style="position:absolute;right:8px;top:50%;transform:translateY(-50%);background:rgba(0,0,0,0.65);color:#fff;width:32px;height:32px;border-radius:999px;">›</button>
            <span style="position:absolute;bottom:8px;right:8px;background:rgba(0,0,0,0.72);color:#fff;font-size:10.5px;font-weight:700;padding:2px 8px;border-radius:999px;">${mu.detailSlide + 1} / ${imgs.length}</span>` : ''}
        </div>` : ''}
      <div style="font-family:var(--font-display);font-size:16px;font-weight:800;color:#fff;">${window.esc(lst.title)}</div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;font-size:11px;color:var(--text-secondary);">
        <span>📅 ${window.esc(window.mktFormatDate(lst.publishedAtMs))}</span>
        <span>•</span>
        <span style="color:#34d399;font-weight:700;">⏱ ${window.esc(window.mktFormatRemaining(lst.expiresAtMs))}</span>
        <span>•</span>
        <span>👁 ${lst.views || 0} görüntülenme</span>
      </div>
      ${(lst.hashtags || []).length ? `
        <div style="display:flex;flex-wrap:wrap;gap:5px;">
          ${(lst.hashtags || []).map(t => `<button type="button" onclick="window.mktFilterTag('${window.SENTINEL.escAttr(t)}')" class="badge-pill cyan" style="cursor:pointer;">#${window.esc(t)}</button>`).join('')}
        </div>` : ''}
      <div class="list-card" style="flex-direction:column;align-items:flex-start;gap:4px;padding:11px;">
        <div style="font-size:10.5px;font-weight:700;color:var(--text-muted);">AÇIKLAMA</div>
        <div style="font-size:12.5px;color:#e2e8f0;line-height:1.5;white-space:pre-wrap;">${window.esc(lst.desc)}</div>
      </div>
      <button class="list-card" style="cursor:pointer;" onclick="window.openUserProfileModal('${seller.id}')">
        <div class="list-card-left">${window.renderUserAvatar(seller, 38, true)}<div><div class="list-card-title">${window.esc(seller.name)}</div><div class="list-card-sub">ID: ${window.esc(seller.profileId || 'VX-100100')} • Profili Gör</div></div></div>
        <span>→</span>
      </button>
      ${!isMe ? `
        <button class="btn-gold" style="width:100%;padding:12px;font-size:13px;" onclick="window.mktMessageSeller('${window.SENTINEL.escAttr(lst.id)}')">💬 Satıcıya Mesaj Gönder</button>
        <div class="grid-2" style="gap:8px;">
          <button class="btn-secondary" style="padding:9px;font-size:11.5px;" onclick="window.showToast('İlan bağlantısı kopyalandı!')">🔗 İlanı Paylaş</button>
          <button class="btn-secondary" style="padding:9px;font-size:11.5px;color:#fda4af;" onclick="window.mktOpenReport('${window.SENTINEL.escAttr(lst.id)}')">⚠️ İlanı Şikâyet Et</button>
        </div>` : `<button class="btn-primary" style="width:100%;padding:10px;" onclick="window.mktOpenCreate('${window.SENTINEL.escAttr(lst.id)}')">✏️ İlanı Düzenle</button>`}
    </div>`;
};

/* ---- My Listings ---- */

window.mktMyAction = function(id, action) {
  _mktEnsureState();
  const lst = window.state.exchangeListings.find(l => l.id === id);
  if (!lst) return;
  if (action === 'unpublish') {
    lst.status = 'unpublished';
    window.showToast('İlan yayından kaldırıldı.');
  } else if (action === 'delete') {
    window.state.exchangeListings = window.state.exchangeListings.filter(l => l.id !== id);
    window.showToast('İlan silindi.');
  } else if (action === 'republish') {
    _mktUi().repubId = id;
    _mktUi().repubPkgId = 'pkg_24h';
    window.renderOverlays();
    return;
  }
  if (typeof window.saveVexonaState === 'function') window.saveVexonaState();
  window.renderOverlays();
};

window.mktConfirmRepublish = function() {
  const mu = _mktUi();
  const lst = window.state.exchangeListings.find(l => l.id === mu.repubId);
  const pkg = window.state.mktPackages.find(p => p.id === mu.repubPkgId);
  if (!lst || !pkg) return;
  const quote = typeof window.flappyCalculateListingQuote === 'function'
    ? window.flappyCalculateListingQuote(pkg.id, (lst.images || []).length)
    : { label: pkg.label, photoCount: (lst.images || []).length, totalMinor: pkg.feeTryMinor || 5000, displayDuration: '50,00 TL', displayPhotos: '0,00 TL', displayTotal: '50,00 TL' };

  if (!window.FLAPPY_PAYMENT_PROVIDER_CONFIGURED) {
    mu.repubId = null;
    if (typeof window.flappyOpenPaymentRequiredModal === 'function') {
      window.flappyOpenPaymentRequiredModal({
        type: 'listing',
        title: `İlan Yeniden Yayınlama (${quote.label})`,
        amountMinor: quote.totalMinor,
        description: `Süre: ${quote.displayDuration} + ${quote.photoCount} fotoğraf (${quote.displayPhotos}) = Toplam ${quote.displayTotal}. Normal ve VIP üyeler için aynı tarife uygulanır.`,
      });
    } else {
      window.showToast(`⛔ Gerçek ödeme sağlayıcısı yapılandırılmadı (Gerekli: ${quote.displayTotal}).`);
    }
    return;
  }

  const now = Date.now();
  lst.status = 'active';
  lst.packageId = pkg.id;
  lst.durationHours = pkg.durationHours;
  lst.featured = false; // VIP / uzun süre otomatik öncelik yok
  lst.publishedAtMs = now;
  lst.expiresAtMs = now + pkg.durationHours * 3600000;
  lst.expiringSoonNotified = false;
  lst.expiredNotified = false;
  mu.repubId = null;
  if (typeof window.saveVexonaState === 'function') window.saveVexonaState();
  window.showToast(`İlan yeniden yayınlandı (${quote.displayTotal}).`);
  window.renderOverlays();
};

window.mktRequestDeleteDraft = function(draftId) {
  _mktUi().deleteDraftConfirmId = draftId;
  window.renderOverlays();
};

window.mktConfirmDeleteDraft = function() {
  const mu = _mktUi();
  if (!mu.deleteDraftConfirmId) return;
  window.mktDeleteDraftById(mu.deleteDraftConfirmId);
  mu.deleteDraftConfirmId = null;
  window.showToast('Taslak silindi.');
  window.renderOverlays();
};

window.mktPublishFromDraft = function(draftId) {
  window.mktResumeDraft(draftId);
  const d = _mktUi().draft;
  if (!d) return;
  const hasPending = (d.photos || []).some(p => p && typeof p === 'object' && (p.uploadState === 'pending' || p.uploadState === 'failed'));
  if (hasPending) {
    d.step = 1;
    window.showToast('Lütfen yüklenmesi tamamlanmamış fotoğrafları kontrol edin.');
  } else if (String(d.title || '').trim().length < 3 || String(d.desc || '').trim().length < 10) {
    d.step = 2;
    window.showToast('Lütfen başlık ve açıklama alanlarını tamamlayın.');
  } else {
    d.step = 3;
  }
  window.renderOverlays();
};

window.renderMktMyListingsModal = function() {
  _mktEnsureState();
  window.mktRunExpirySweep();
  const mu = _mktUi();
  const me = window.getMe();
  const mine = window.state.exchangeListings.filter(l => l.sellerId === me.id);
  const drafts = window.mktLoadDrafts(me.id);
  const tab = mu.myTab || 'active';

  if (mu.deleteDraftConfirmId) {
    return `
      <div class="sheet-header"><div class="sheet-title">🗑️ Taslağı Sil</div><button class="icon-btn" onclick="window.ui.mkt.deleteDraftConfirmId=null;window.renderOverlays()">${window.VEXONA_ICONS.close}</button></div>
      <div style="display:flex;flex-direction:column;gap:12px;">
        <div class="list-card" style="padding:14px;background:rgba(244,63,94,0.1);border-color:rgba(244,63,94,0.35);font-size:13px;font-weight:700;color:#fff;line-height:1.45;">
          Bu taslağı silmek istediğine emin misin? Silinen taslak geri getirilemez.
        </div>
        <div class="grid-2" style="gap:8px;">
          <button class="btn-secondary" style="padding:11px;" onclick="window.ui.mkt.deleteDraftConfirmId=null;window.renderOverlays()">Vazgeç</button>
          <button class="btn-danger" style="padding:11px;" onclick="window.mktConfirmDeleteDraft()">Taslağı Sil</button>
        </div>
      </div>`;
  }

  if (mu.repubId) {
    const pkgs = window.state.mktPackages;
    return `
      <div class="sheet-header"><div class="sheet-title">🔄 Yeniden Yayınla</div><button class="icon-btn" onclick="window.ui.mkt.repubId=null;window.renderOverlays()">${window.VEXONA_ICONS.close}</button></div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        <div style="font-size:12px;color:var(--text-secondary);">Süre seçiniz. Ücret Loby Gold bakiyenizden düşülür.</div>
        ${pkgs.map(pk => `<button class="list-card" style="cursor:pointer;border-color:${mu.repubPkgId === pk.id ? '#a855f7' : 'rgba(255,255,255,0.1)'};" onclick="window.ui.mkt.repubPkgId='${pk.id}';window.renderOverlays()"><span>${window.esc(pk.label)}</span><span style="color:#fde68a;font-weight:800;">${_mktGoldIcon(14)} ${pk.feeGold}</span></button>`).join('')}
        <div class="grid-2" style="gap:8px;margin-top:6px;">
          <button class="btn-secondary" onclick="window.ui.mkt.repubId=null;window.renderOverlays()">Vazgeç</button>
          <button class="btn-gold" onclick="window.mktConfirmRepublish()">Onayla ve Yayınla</button>
        </div>
      </div>`;
  }

  const list = mine.filter(l => tab === 'active' ? l.status === 'active' : tab === 'expired' ? l.status === 'expired' : (l.status === 'unpublished' || l.status === 'hidden' || l.status === 'removed'));
  return `
    <div class="sheet-header"><div class="sheet-title">📋 İlanlarım (${mine.length})</div><button class="icon-btn" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
    <div class="pill-tabs">
      <button class="pill-tab ${tab === 'active' ? 'active' : ''}" onclick="window.ui.mkt.myTab='active';window.renderOverlays()">Aktif</button>
      <button class="pill-tab ${tab === 'expired' ? 'active' : ''}" onclick="window.ui.mkt.myTab='expired';window.renderOverlays()">Süresi Dolmuş</button>
      <button class="pill-tab ${tab === 'unpublished' ? 'active' : ''}" onclick="window.ui.mkt.myTab='unpublished';window.renderOverlays()">Yayından Kaldırılmış</button>
      <button class="pill-tab ${tab === 'drafts' ? 'active' : ''}" onclick="window.ui.mkt.myTab='drafts';window.renderOverlays()">Taslaklarım (${drafts.length})</button>
    </div>
    ${tab === 'drafts' ? `
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${drafts.length ? drafts.map(dr => `
          <div class="list-card" style="flex-direction:column;align-items:stretch;gap:7px;">
            <div style="display:flex;justify-content:space-between;gap:8px;">
              <div>
                <div class="list-card-title" style="font-size:12.5px;">${window.esc(dr.title || 'Başlıksız Taslak')}</div>
                <div class="list-card-sub">Son düzenleme: ${window.esc(window.mktFormatDate(dr.updatedAtMs))} • 📷 ${(dr.photos || []).length}/10${dr.syncState === 'offline_pending' ? ' • 📴 Çevrimdışı' : ''}</div>
              </div>
              <span class="badge-pill cyan">Taslak</span>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button class="btn-primary" style="padding:5px 9px;font-size:10.5px;" onclick="window.mktResumeDraft('${window.SENTINEL.escAttr(dr.id)}')">✏️ Devam Et</button>
              <button class="btn-gold" style="padding:5px 9px;font-size:10.5px;" onclick="window.mktPublishFromDraft('${window.SENTINEL.escAttr(dr.id)}')">🚀 Yayınla</button>
              <button class="btn-secondary" style="padding:5px 9px;font-size:10.5px;color:#fda4af;" onclick="window.mktRequestDeleteDraft('${window.SENTINEL.escAttr(dr.id)}')">🗑️ Sil</button>
            </div>
          </div>`).join('') : `<div class="list-card" style="justify-content:center;color:var(--text-muted);font-size:12px;">Kayıtlı taslağınız bulunmuyor.</div>`}
      </div>
    ` : `
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${list.length ? list.map(l => `
          <div class="list-card" style="flex-direction:column;align-items:stretch;gap:7px;">
            <div style="display:flex;justify-content:space-between;gap:8px;">
              <div>
                <div class="list-card-title" style="font-size:12.5px;">${window.esc(l.title)}</div>
                <div class="list-card-sub">${window.esc(l.category)} • ${l.status === 'active' ? window.mktFormatRemaining(l.expiresAtMs) : l.status === 'expired' ? 'Süresi doldu' : 'Yayında değil'}</div>
              </div>
              <span class="badge-pill ${l.status === 'active' ? 'emerald' : 'amber'}">${l.status === 'active' ? 'Aktif' : l.status === 'expired' ? 'Dolmuş' : 'Kapalı'}</span>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button class="btn-secondary" style="padding:5px 9px;font-size:10.5px;" onclick="window.mktOpenCreate('${l.id}')">✏️ Düzenle</button>
              ${l.status === 'active' ? `<button class="btn-secondary" style="padding:5px 9px;font-size:10.5px;" onclick="window.mktMyAction('${l.id}','unpublish')">⏸ Kaldır</button>` : `<button class="btn-gold" style="padding:5px 9px;font-size:10.5px;" onclick="window.mktMyAction('${l.id}','republish')">🔄 Yeniden Yayınla</button>`}
              <button class="btn-secondary" style="padding:5px 9px;font-size:10.5px;color:#fda4af;" onclick="window.mktMyAction('${l.id}','delete')">🗑️ Sil</button>
            </div>
          </div>`).join('') : `<div class="list-card" style="justify-content:center;color:var(--text-muted);font-size:12px;">Bu sekmede ilan bulunmuyor.</div>`}
      </div>
    `}`;
};

/* ---- Report Listing ---- */

window.mktOpenReport = function(id) {
  _mktUi().reportId = id;
  window.openModal('mkt_report');
};

window.mktSubmitReport = function() {
  _mktEnsureState();
  const id = _mktUi().reportId;
  const lst = window.state.exchangeListings.find(l => l.id === id);
  if (!lst) return;
  const reason = (document.getElementById('mkt-rep-reason') || {}).value || 'Diğer';
  const details = (document.getElementById('mkt-rep-details') || {}).value || '';
  window.state.mktReports.unshift({
    id: 'mrep_' + Date.now(),
    listingId: lst.id,
    listingTitle: lst.title,
    reason,
    details: details.trim(),
    status: 'open',
    date: 'Şimdi',
  });
  if (typeof window.saveVexonaState === 'function') window.saveVexonaState();
  window.closeModal();
  window.showToast('Şikâyetiniz moderasyon ekibine iletildi.');
};

window.renderMktReportModal = function() {
  return `
    <div class="sheet-header"><div class="sheet-title">⚠️ İlanı Şikâyet Et</div><button class="icon-btn" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
    <div style="display:flex;flex-direction:column;gap:10px;">
      <div class="field"><label>Şikâyet Nedeni</label>
        <select id="mkt-rep-reason">${window.MKT_REPORT_REASONS.map(r => `<option value="${window.esc(r)}">${window.esc(r)}</option>`).join('')}</select>
      </div>
      <div class="field"><label>Açıklama (isteğe bağlı)</label><textarea id="mkt-rep-details" rows="3" placeholder="Ek bilgi yazabilirsiniz..."></textarea></div>
      <button class="btn-primary" style="width:100%;padding:11px;" onclick="window.mktSubmitReport()">Şikâyeti Gönder</button>
      <div style="font-size:10px;color:var(--text-muted);text-align:center;">Şikâyet verilerinin işlenmesi hakkında: <a href="legal/privacy-policy.html" style="color:#67e8f9;">Gizlilik &amp; KVKK Aydınlatma Metni</a></div>
    </div>`;
};

/* ---- Rules & Legal Notice Modal ---- */

window.renderMktRulesModal = function() {
  return `
    <div class="sheet-header"><div class="sheet-title">📜 İlan Kuralları ve Kullanım Koşulları</div><button class="icon-btn" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
    <div style="display:flex;flex-direction:column;gap:10px;font-size:12px;color:#e2e8f0;line-height:1.5;">
      <div class="list-card" style="padding:11px;background:rgba(124,58,237,0.12);border-color:rgba(167,139,250,0.35);">${window.esc(window.MKT_DISCLAIMER_TEXT)}</div>
      <ul style="margin:0;padding-left:18px;display:flex;flex-direction:column;gap:5px;">
        <li>İlanlarda satış fiyatı, escrow veya komisyon alanı bulunmaz.</li>
        <li>İlan yayınlama hizmet ücreti yalnızca Loby Gold üzerinden tahsil edilir.</li>
        <li>Çalıntı, yanıltıcı, müstehcen veya oyun politikasına aykırı içerikler yasaktır.</li>
        <li>Yayın süresi dolan ilanlar otomatik olarak mağazadan kaldırılır.</li>
      </ul>
      <div class="list-card" style="padding:10px;background:rgba(245,158,11,0.1);border-color:rgba(245,158,11,0.35);color:#fde68a;font-size:11px;">${window.esc(window.MKT_LEGAL_REVIEW_NOTE)}</div>
    </div>`;
};

/* ---- Admin Marketplace Management ---- */

window.mktAdminUpdatePkg = function(pkgId) {
  const pkg = window.state.mktPackages.find(p => p.id === pkgId);
  if (!pkg) return;
  const feeEl = document.getElementById('adm-pkg-fee-' + pkgId);
  const hrsEl = document.getElementById('adm-pkg-hrs-' + pkgId);
  if (feeEl) pkg.feeGold = Math.max(0, parseInt(feeEl.value, 10) || 0);
  if (hrsEl) pkg.durationHours = Math.max(1, Math.min(720, parseInt(hrsEl.value, 10) || pkg.durationHours));
  if (typeof window.saveVexonaState === 'function') window.saveVexonaState();
  window.showToast('Paket güncellendi (yalnızca yeni ilanlara uygulanır).');
};

window.mktAdminToggleGame = function(gameId) {
  const g = window.state.mktGamePolicies.find(x => x.id === gameId);
  if (!g) return;
  g.allowed = !g.allowed;
  if (typeof window.saveVexonaState === 'function') window.saveVexonaState();
  window.renderOverlays();
};

window.mktAdminModListing = function(listingId, action) {
  const lst = window.state.exchangeListings.find(l => l.id === listingId);
  if (!lst) return;
  if (action === 'hide') lst.status = 'hidden';
  else if (action === 'remove') lst.status = 'removed';
  else if (action === 'restore') lst.status = 'active';
  window.state.mktModLogs.unshift({ id: 'ml_' + Date.now(), listingId, action, time: 'Şimdi' });
  if (typeof window.saveVexonaState === 'function') window.saveVexonaState();
  window.showToast(`İşlem uygulandı: ${action}`);
  window.renderOverlays();
};

window.renderMktAdminModal = function() {
  _mktEnsureState();
  const mu = _mktUi();
  const tab = mu.adminTab || 'stats';
  const all = window.state.exchangeListings;
  const spent = (window.state.transactions || []).filter(t => String(t.title || '').includes('İlan')).reduce((s, t) => s + Math.abs(t.amount || 0), 0);

  return `
    <div class="sheet-header"><div class="sheet-title">🛠️ Mağaza Yönetimi</div><button class="icon-btn" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
    <div class="pill-tabs">
      <button class="pill-tab ${tab === 'stats' ? 'active' : ''}" onclick="window.ui.mkt.adminTab='stats';window.renderOverlays()">Özet</button>
      <button class="pill-tab ${tab === 'packages' ? 'active' : ''}" onclick="window.ui.mkt.adminTab='packages';window.renderOverlays()">Paketler</button>
      <button class="pill-tab ${tab === 'games' ? 'active' : ''}" onclick="window.ui.mkt.adminTab='games';window.renderOverlays()">Oyun Politikası</button>
      <button class="pill-tab ${tab === 'reports' ? 'active' : ''}" onclick="window.ui.mkt.adminTab='reports';window.renderOverlays()">Şikâyetler (${window.state.mktReports.length})</button>
    </div>
    ${tab === 'stats' ? `
      <div class="kpi-grid">
        <div class="kpi-card"><div class="kpi-num">${all.length}</div><div class="kpi-lbl">Toplam İlan</div></div>
        <div class="kpi-card"><div class="kpi-num">${all.filter(l => l.status === 'active').length}</div><div class="kpi-lbl">Aktif</div></div>
        <div class="kpi-card"><div class="kpi-num">${all.filter(l => l.status === 'expired').length}</div><div class="kpi-lbl">Süresi Dolmuş</div></div>
        <div class="kpi-card"><div class="kpi-num">${spent.toLocaleString('tr-TR')}</div><div class="kpi-lbl">Harcanan Loby Gold</div></div>
      </div>
      <div style="display:flex;flex-direction:column;gap:6px;margin-top:8px;">
        ${all.slice(0, 8).map(l => `<div class="list-card"><div><div class="list-card-title" style="font-size:12px;">${window.esc(l.title)}</div><div class="list-card-sub">${window.esc(l.category)} • ${l.status}</div></div><div style="display:flex;gap:4px;"><button class="btn-secondary" style="padding:4px 7px;font-size:10px;" onclick="window.mktAdminModListing('${l.id}','hide')">Gizle</button><button class="btn-secondary" style="padding:4px 7px;font-size:10px;color:#fda4af;" onclick="window.mktAdminModListing('${l.id}','remove')">Kaldır</button></div></div>`).join('')}
      </div>
    ` : tab === 'packages' ? `
      <div style="font-size:11px;color:var(--text-secondary);margin-bottom:6px;">Değişiklikler yalnızca <b>yeni</b> yayınlanan ilanları etkiler.</div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${window.state.mktPackages.map(pk => `
          <div class="list-card" style="flex-direction:column;align-items:stretch;gap:6px;">
            <div style="font-size:12.5px;font-weight:700;color:#fff;">${window.esc(pk.label)}</div>
            <div class="grid-2" style="gap:6px;">
              <input id="adm-pkg-fee-${pk.id}" type="number" value="${pk.feeGold}" placeholder="Loby Gold" />
              <input id="adm-pkg-hrs-${pk.id}" type="number" value="${pk.durationHours}" placeholder="Saat" />
            </div>
            <button class="btn-primary" style="padding:6px;" onclick="window.mktAdminUpdatePkg('${pk.id}')">Güncelle</button>
          </div>`).join('')}
      </div>
    ` : tab === 'games' ? `
      <div style="display:flex;flex-direction:column;gap:6px;">
        ${window.state.mktGamePolicies.map(g => `<div class="list-card"><span>${g.icon} ${window.esc(g.name)}</span><button class="${g.allowed ? 'btn-primary' : 'btn-secondary'}" style="padding:4px 10px;font-size:11px;" onclick="window.mktAdminToggleGame('${g.id}')">${g.allowed ? 'İzinli ✓' : 'Yasaklı ✕'}</button></div>`).join('')}
      </div>
    ` : `
      <div style="display:flex;flex-direction:column;gap:6px;">
        ${window.state.mktReports.map(r => `<div class="list-card"><div><div class="list-card-title" style="font-size:12px;">${window.esc(r.listingTitle)}</div><div class="list-card-sub">${window.esc(r.reason)} • ${window.esc(r.details)}</div></div><button class="btn-secondary" style="padding:4px 8px;font-size:10px;color:#fda4af;" onclick="window.mktAdminModListing('${r.listingId}','remove')">Kaldır</button></div>`).join('') || `<div class="list-card" style="justify-content:center;color:var(--text-muted);font-size:12px;">Açık ilan şikâyeti yok.</div>`}
      </div>
    `}
  `;
};
