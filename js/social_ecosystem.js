/* LOBIYOGO — Sosyal Akış, İnsan Keşfetme, Hashtag & Sosyal Tanışma Ekosistemi (Fotoğraf & Yazı Tabanlı — Video Yok) */

window.POPULAR_HASHTAGS = [
  'PES', 'FIFA', 'Football', 'Gaming', 'Friendship', 'Music', 'Movies',
  'PUBG', 'Minecraft', 'GeceSohbeti', 'OyunArkadasi', 'Sohbet',
];

const ECO_USER_TAGS_SEED = {
  u_me:     ['football', 'gaming', 'friendship', 'pes'],
  u_zeynep: ['music', 'friendship', 'gecesohbeti', 'gaming'],
  u_emir:   ['gaming', 'pes', 'fifa', 'football'],
  u_mira:   ['movies', 'music', 'friendship'],
  u_arden:  ['fifa', 'football', 'gaming'],
  u_selin:  ['gaming', 'friendship', 'movies', 'music'],
};

window.extractHashtagsLocal = function(text) {
  const raw = String(text || '');
  const out = new Set();
  const re = /#([a-zA-Z0-9_ğüşöçıİĞÜŞÖÇ]{2,32})/g;
  let m;
  while ((m = re.exec(raw)) !== null) out.add(m[1].toLocaleLowerCase('tr-TR'));
  return [...out];
};

window.isSafePhotoDataUrl = function(src) {
  return typeof src === 'string' && (/^assets\//.test(src) || /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(src));
};

window.ensureSocialEcosystemState = function() {
  if (!window.state) return;
  if (typeof window.ensureDiscoverSocialState === 'function') window.ensureDiscoverSocialState();

  for (const u of (window.state.users || [])) {
    if (!Array.isArray(u.hashtags)) {
      u.hashtags = ECO_USER_TAGS_SEED[u.id] ? [...ECO_USER_TAGS_SEED[u.id]] : [];
    }
  }

  for (const p of (window.state.posts || [])) {
    if (!Array.isArray(p.hashtags)) {
      p.hashtags = window.extractHashtagsLocal(p.text || '');
    }
    if (!Array.isArray(p.likedBy)) {
      p.likedBy = p.liked ? [window.getMe()?.id].filter(Boolean) : [];
    }
    if (!Array.isArray(p.images)) {
      p.images = p.img ? [p.img] : [];
    }
    for (const c of (p.comments || [])) {
      if (!c.id) c.id = 'cm_' + Math.random().toString(36).slice(2, 9);
      if (!Array.isArray(c.replies)) c.replies = [];
    }
  }

  if (!Array.isArray(window.state.meetRequests)) {
    const me = window.getMe ? window.getMe() : null;
    window.state.meetRequests = me ? [
      {
        id: 'meet_seed_1',
        fromUserId: 'u_mira',
        toUserId: me.id,
        postId: (window.state.posts || [])[0]?.id || null,
        message: 'Merhaba! Ortak ilgi alanlarımız var, tanışıp sohbet edebiliriz ✨',
        status: 'pending',
        createdAt: new Date().toISOString(),
      }
    ] : [];
  }
};

window.getMeetRequestStatus = function(targetUserId) {
  window.ensureSocialEcosystemState();
  const me = window.getMe();
  const req = (window.state.meetRequests || []).find(r =>
    (r.fromUserId === me.id && r.toUserId === targetUserId) ||
    (r.fromUserId === targetUserId && r.toUserId === me.id)
  );
  return req || null;
};

window.sendMeetRequestLocal = function(targetUserId, postId = null) {
  window.ensureSocialEcosystemState();
  const me = window.getMe();
  if (!targetUserId || targetUserId === me.id) return;
  if (typeof window.isUserBlockedEitherWay === 'function' && window.isUserBlockedEitherWay(me.id, targetUserId)) {
    window.showToast('⚠️ Engellenen kullanıcıya tanışma isteği gönderilemez.');
    return;
  }
  const existing = window.getMeetRequestStatus(targetUserId);
  if (existing && (existing.status === 'pending' || existing.status === 'accepted')) {
    if (existing.status === 'accepted') {
      window.openDirectChatFromPost(targetUserId, postId);
    } else {
      window.showToast('Bu kullanıcıya zaten bekleyen bir tanışma isteğin var.');
    }
    return;
  }
  const target = window.getUser(targetUserId);
  window.state.meetRequests.unshift({
    id: 'meet_' + Date.now(),
    fromUserId: me.id,
    toUserId: targetUserId,
    postId: postId || null,
    message: `${me.name} seninle tanışmak istiyor!`,
    status: 'pending',
    createdAt: new Date().toISOString(),
  });
  window.saveState?.();
  window.renderApp();
  window.renderOverlays?.();
  window.showToast(`🤝 ${target?.name || 'Kullanıcı'} kişisine tanışma isteği gönderildi!`);
};

window.respondMeetRequestLocal = function(reqId, action) {
  window.ensureSocialEcosystemState();
  const me = window.getMe();
  const r = (window.state.meetRequests || []).find(x => x.id === reqId);
  if (!r || r.toUserId !== me.id) return;
  r.status = action === 'accept' ? 'accepted' : 'rejected';
  r.respondedAt = new Date().toISOString();
  if (action === 'accept') {
    me.followingIds = me.followingIds || [];
    if (!me.followingIds.includes(r.fromUserId)) me.followingIds.push(r.fromUserId);
    const other = window.getUser(r.fromUserId);
    if (other) {
      other.followingIds = other.followingIds || [];
      if (!other.followingIds.includes(me.id)) other.followingIds.push(me.id);
    }
    window.saveState?.();
    window.renderApp();
    window.showToast(`🎉 Tanışma isteği kabul edildi! Mesaj ekranı açılıyor.`);
    window.openDirectChatFromPost(r.fromUserId, r.postId);
    return;
  }
  window.saveState?.();
  window.renderApp();
  window.showToast('Tanışma isteği reddedildi.');
};

window.openDirectChatFromPost = function(targetUserId, postId = null) {
  if (!targetUserId) return;
  const me = window.getMe();
  if (typeof window.isUserBlockedEitherWay === 'function' && window.isUserBlockedEitherWay(me.id, targetUserId)) {
    window.showToast('⚠️ Engellenen kullanıcıya mesaj gönderilemez.');
    return;
  }
  const post = postId ? (window.state.posts || []).find(p => p.id === postId) : null;
  if (post && typeof window.openDirectChat === 'function') {
    // Attach post preview context to conversation
    let conv = (window.state.conversations || []).find(c => c.userId === targetUserId);
    if (!conv) {
      conv = { userId: targetUserId, unread: 0, request: false, messages: [] };
      window.state.conversations.unshift(conv);
    }
    const alreadyRef = conv.messages.some(m => m.postRefId === post.id);
    if (!alreadyRef) {
      const snippet = String(post.text || '').slice(0, 70);
      conv.messages.push({
        from: 'me',
        text: `📌 Paylaşımın üzerinden yazıyorum: "${snippet || 'Fotoğraf paylaşımı'}"`,
        time: new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
        postRefId: post.id,
      });
      window.saveState?.();
    }
    window.openDirectChat(targetUserId);
  } else if (typeof window.openDirectChat === 'function') {
    window.openDirectChat(targetUserId);
  }
};

window.reportPostOwner = function(targetUserId) {
  const u = window.getUser(targetUserId);
  if (typeof window.openModal === 'function') {
    window.ui.reportPrefillTargetId = u?.profileId || targetUserId;
    window.openModal('report_user');
  }
};

/* ─── Hashtag Discovery & People Suggestions ─── */
window.getSmartPeopleSuggestions = function() {
  window.ensureSocialEcosystemState();
  const me = window.getMe();
  const myTags = new Set(me.hashtags || []);
  const myGames = new Set(me.favoriteGames || []);
  const out = [];
  for (const u of (window.state.users || [])) {
    if (u.id === me.id) continue;
    if (typeof window.isUserBlockedEitherWay === 'function' && window.isUserBlockedEitherWay(me.id, u.id)) continue;
    const commonTags = (u.hashtags || []).filter(t => myTags.has(t));
    const commonGames = (u.favoriteGames || []).filter(g => myGames.has(g));
    const score = commonGames.length * 3 + commonTags.length * 2;
    if (score === 0) continue; // Real overlap only — never fake/random!
    out.push({ user: u, commonTags, commonGames, score });
  }
  out.sort((a, b) => b.score - a.score);
  return out.slice(0, 8);
};

window.renderFeedDiscoveryHeader = function() {
  window.ensureSocialEcosystemState();
  const me = window.getMe();
  const pendingMeet = (window.state.meetRequests || []).filter(r =>
    r.toUserId === me.id && r.status === 'pending' && !(window.isUserBlockedEitherWay?.(me.id, r.fromUserId))
  );
  const suggestions = window.getSmartPeopleSuggestions();

  return `
    <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:4px;">
      <!-- Hashtag Search & Chips -->
      <div style="display:flex;gap:6px;">
        <input id="feed-hashtag-search" type="text" maxlength="32" placeholder="#Hashtag ara (örn: #PES, #Football)"
          onkeydown="if(event.key==='Enter')window.openHashtagSearchFromFeed()"
          style="flex:1;padding:7px 10px;border-radius:11px;background:rgba(15,23,42,0.85);border:1px solid rgba(56,189,248,0.28);color:#fff;font-size:11.5px;" />
        <button class="btn-secondary" style="padding:7px 10px;font-size:11px;white-space:nowrap;" onclick="window.openHashtagSearchFromFeed()"># Bul</button>
        <button class="btn-secondary" style="padding:7px 9px;font-size:11px;white-space:nowrap;" title="İlgilendiğim Hashtagler" onclick="window.openModal('my_hashtags')">🏷️</button>
      </div>
      <div style="display:flex;gap:5px;overflow-x:auto;padding-bottom:2px;scrollbar-width:none;">
        ${window.POPULAR_HASHTAGS.slice(0, 9).map(tag => `
          <button class="badge-pill" style="cursor:pointer;white-space:nowrap;flex-shrink:0;font-size:10.5px;border:1px solid rgba(56,189,248,0.3);background:rgba(56,189,248,0.1);color:#bae6fd;padding:4px 9px;"
            onclick="window.openHashtagExplore('${tag.toLocaleLowerCase('tr-TR')}')">#${window.esc(tag)}</button>
        `).join('')}
      </div>

      <!-- Pending Meet Requests -->
      ${pendingMeet.length ? pendingMeet.slice(0, 2).map(r => {
        const sender = window.getUser(r.fromUserId);
        return `
          <div class="list-card" style="flex-direction:column;align-items:stretch;gap:6px;padding:10px;border-color:rgba(244,114,182,0.4);background:linear-gradient(135deg,rgba(236,72,153,0.12),rgba(139,92,246,0.09));">
            <div style="display:flex;align-items:center;gap:8px;">
              ${sender ? window.renderUserAvatar(sender, 34, false) : ''}
              <div style="flex:1;min-width:0;">
                <div style="font-size:12px;font-weight:700;color:#fff;">🤝 Tanışma İsteği • ${window.esc(sender?.name || 'Kullanıcı')}</div>
                <div style="font-size:11px;color:#e2e8f0;">${window.esc(r.message)}</div>
              </div>
            </div>
            <div style="display:flex;gap:6px;">
              <button class="btn-primary" style="flex:1;padding:6px;font-size:11px;background:linear-gradient(135deg,#10b981,#059669);" onclick="window.respondMeetRequestLocal('${r.id}','accept')">✓ Kabul Et & Mesajlaş</button>
              <button class="btn-secondary" style="flex:1;padding:6px;font-size:11px;" onclick="window.respondMeetRequestLocal('${r.id}','reject')">Reddet</button>
            </div>
          </div>`;
      }).join('') : ''}

      <!-- Smart People Discovery Carousel -->
      ${suggestions.length ? `
        <div style="display:flex;flex-direction:column;gap:6px;">
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <span style="font-size:12px;font-weight:800;color:#e2e8f0;">✨ Tanışabileceğin İnsanlar</span>
            <button style="font-size:10.5px;color:#38bdf8;font-weight:700;" onclick="window.openDiscoverUsersModal?.('recommended')">Tümünü Gör →</button>
          </div>
          <div style="display:flex;gap:8px;overflow-x:auto;padding-bottom:4px;scrollbar-width:none;">
            ${suggestions.map(({ user, commonGames, commonTags }) => {
              const mr = window.getMeetRequestStatus(user.id);
              const badge = commonGames.length
                ? `${commonGames.length} ortak oyun`
                : `${commonTags.length} ortak #`;
              return `
                <div style="min-width:136px;max-width:136px;flex-shrink:0;padding:10px 8px;border-radius:14px;background:rgba(15,23,42,0.82);border:1px solid rgba(148,163,184,0.2);display:flex;flex-direction:column;align-items:center;gap:5px;text-align:center;">
                  <div style="cursor:pointer;" onclick="window.openUserProfileModal('${user.id}')">${window.renderUserAvatar(user, 40, true)}</div>
                  <div style="font-size:11.5px;font-weight:700;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%;">${window.esc(user.name)}</div>
                  <span class="badge-pill cyan" style="font-size:9.5px;padding:2px 6px;">${badge}</span>
                  <button class="${mr?.status === 'accepted' ? 'btn-primary' : 'btn-secondary'}" style="width:100%;padding:5px 6px;font-size:10.5px;"
                    onclick="window.sendMeetRequestLocal('${user.id}')">${mr?.status === 'accepted' ? 'Mesaj At' : mr?.status === 'pending' ? 'İstek Gitti' : '🤝 Tanış'}</button>
                </div>`;
            }).join('')}
          </div>
        </div>` : ''}
    </div>`;
};

window.renderPostEcosystemExtras = function(p, u, me) {
  const imgs = Array.isArray(p.images) && p.images.length ? p.images : (p.img ? [p.img] : []);
  const safeImgs = imgs.filter(window.isSafePhotoDataUrl);
  const tags = Array.isArray(p.hashtags) && p.hashtags.length ? p.hashtags : window.extractHashtagsLocal(p.text || '');
  const mr = u.id !== me.id ? window.getMeetRequestStatus(u.id) : null;

  const galleryHtml = safeImgs.length > 1 ? `
    <div style="position:relative;">
      <div style="display:flex;gap:8px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;">
        ${safeImgs.map((src, i) => `
          <div style="position:relative;flex:0 0 100%;scroll-snap-align:center;">
            <img class="post-img" src="${src}" alt="Paylaşım fotoğrafı ${i + 1}" loading="lazy" style="width:100%;max-height:310px;object-fit:cover;border-radius:12px;" />
            <span style="position:absolute;top:8px;right:8px;background:rgba(15,23,42,0.78);color:#fff;font-size:10px;font-weight:700;padding:2px 7px;border-radius:99px;">${i + 1}/${safeImgs.length}</span>
          </div>
        `).join('')}
      </div>
    </div>` : (safeImgs.length === 1 ? `<img class="post-img" src="${safeImgs[0]}" alt="Gönderi görseli" loading="lazy" />` : '');

  const tagsHtml = tags.length ? `
    <div style="display:flex;gap:5px;flex-wrap:wrap;margin:-2px 0 4px;">
      ${tags.map(t => `<button style="font-size:11px;font-weight:700;color:#38bdf8;background:rgba(56,189,248,0.09);border:1px solid rgba(56,189,248,0.25);padding:2px 7px;border-radius:99px;cursor:pointer;" onclick="window.openHashtagExplore('${window.SENTINEL.escAttr(t)}')">#${window.esc(t)}</button>`).join('')}
    </div>` : '';

  const meetBarHtml = u.id !== me.id ? `
    <div style="display:grid;grid-template-columns:1fr 1.25fr 1fr auto;gap:5px;margin-top:6px;padding-top:7px;border-top:1px solid rgba(148,163,184,0.14);">
      <button class="btn-secondary" style="padding:6px 5px;font-size:10.5px;" onclick="window.openUserProfileModal('${u.id}')">👤 Profil</button>
      <button class="${mr?.status === 'pending' ? 'btn-secondary' : 'btn-gold'}" style="padding:6px 5px;font-size:10.5px;" onclick="window.sendMeetRequestLocal('${u.id}','${p.id}')">
        ${mr?.status === 'accepted' ? '✓ Mesajlaş' : mr?.status === 'pending' ? '⏳ Bekliyor' : '🤝 Tanışalım'}
      </button>
      <button class="btn-primary" style="padding:6px 5px;font-size:10.5px;" onclick="window.openDirectChatFromPost('${u.id}','${p.id}')">💬 Mesaj</button>
      <button class="btn-secondary" title="Şikâyet Et" style="padding:6px 8px;font-size:10.5px;" onclick="window.reportPostOwner('${u.id}')">⚠️</button>
    </div>` : '';

  return { galleryHtml, tagsHtml, meetBarHtml };
};

/* ─── Hashtag Actions ─── */
window.openHashtagSearchFromFeed = function() {
  const inp = document.getElementById('feed-hashtag-search');
  const raw = (inp?.value || '').replace(/^#+/, '').trim().toLocaleLowerCase('tr-TR');
  window.openHashtagExplore(raw || 'gaming');
};

window.openHashtagExplore = function(tag) {
  window.ensureSocialEcosystemState();
  window.ui.activeHashtag = String(tag || 'gaming').replace(/^#+/, '').trim().toLocaleLowerCase('tr-TR');
  window.ui.hashtagTab = 'posts';
  window.openModal('hashtag_explore');
};

window.toggleMyHashtag = function(tag) {
  window.ensureSocialEcosystemState();
  const me = window.getMe();
  const clean = String(tag || '').replace(/^#+/, '').trim().toLocaleLowerCase('tr-TR');
  if (!clean) return;
  me.hashtags = me.hashtags || [];
  const idx = me.hashtags.indexOf(clean);
  if (idx >= 0) me.hashtags.splice(idx, 1);
  else if (me.hashtags.length < 20) me.hashtags.push(clean);
  window.saveState?.();
  window.renderOverlays();
};

window.addCustomHashtagToProfile = function() {
  const inp = document.getElementById('custom-hashtag-input');
  const val = (inp?.value || '').replace(/^#+/, '').trim().toLocaleLowerCase('tr-TR');
  if (val.length < 2) { window.showToast('En az 2 karakterli bir etiket yaz.'); return; }
  window.toggleMyHashtag(val);
};

/* ─── Advanced Full-Screen Post Composer (Free Text • 50 TL = 5 Permanent Photo Credits) ─── */
window.LOBI_PHOTO_PACK = {
  id: 'photo_pack_5',
  label: '5 Fotoğraf Paylaşım Paketi',
  credits: 5,
  tryMinor: 5000,
  priceTry: 50,
  maxPerPost: 5,
};
// Keep alias for any external callers
window.LOBI_POST_PLAN = {
  id: 'photo_pack_5',
  label: '5 Fotoğraf Paylaşım Paketi',
  tryMinor: 5000,
  priceTry: 50,
  maxPhotos: 5,
};

window.PHOTO_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days exact
window.POST_TTL_MS = window.PHOTO_TTL_MS;

window.getPhotoPackQuote = function() {
  const pack = window.LOBI_PHOTO_PACK;
  try {
    const prefs = window.getGlobalPrefs ? window.getGlobalPrefs() : { currency: 'TRY' };
    const cur = window.getCurrencyInfo ? window.getCurrencyInfo(prefs.currency) : { code: 'TRY', symbol: '₺', minorUnits: 2 };
    const fx = (window.GLOBAL_FX_RATES || { TRY: 1 });
    const tryRate = fx.TRY || 1;
    const rate = fx[cur.code] || tryRate;
    const convertedMajor = (pack.tryMinor / 100) * (rate / tryRate);
    const subtotalMinor = Math.round(convertedMajor * Math.pow(10, cur.minorUnits || 2));
    const displayPrice = window.formatMoney
      ? window.formatMoney(subtotalMinor, cur.code)
      : '50,00 ₺';
    return { ...pack, currency: cur.code, subtotalMinor, displayPrice };
  } catch (_) {
    return { ...pack, currency: 'TRY', subtotalMinor: 5000, displayPrice: '50,00 ₺' };
  }
};
window.getPostSharePlanQuote = window.getPhotoPackQuote;

window.ensurePhotoCreditState = function(userId) {
  if (!window.state) return { balance: 0, totalPurchased: 0, totalUsed: 0, expiresAt: null };
  if (!window.state.photoCreditWallets || typeof window.state.photoCreditWallets !== 'object') {
    window.state.photoCreditWallets = {};
  }
  if (!Array.isArray(window.state.photoCreditLedger)) {
    window.state.photoCreditLedger = [];
  }
  const uid = userId || (typeof window.getMe === 'function' ? window.getMe()?.id : 'u_me') || 'u_me';
  if (!window.state.photoCreditWallets[uid]) {
    window.state.photoCreditWallets[uid] = {
      userId: uid,
      balance: 0,
      totalPurchased: 0,
      totalUsed: 0,
      expiresAt: null, // Credits NEVER expire
      updatedAtMs: Date.now(),
    };
  }
  return window.state.photoCreditWallets[uid];
};

window.getPhotoCreditWallet = function(userId) {
  return window.ensurePhotoCreditState(userId);
};

window.purchasePhotoCreditPack = function(paymentRef) {
  const me = typeof window.getMe === 'function' ? window.getMe() : { id: 'u_me' };
  const wallet = window.ensurePhotoCreditState(me.id);
  const quote = window.getPhotoPackQuote();
  const confirmed = typeof window.confirm === 'function'
    ? window.confirm(`${quote.displayPrice} karşılığında ${quote.credits} fotoğraf paylaşım hakkı satın almak istiyor musun?\n\nSatın alınan haklar süresiz olarak hesabında saklanır.`)
    : true;
  if (!confirmed) return { ok: false, canceled: true };

  const ref = paymentRef || ('phpack_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6));
  if (window.state.photoCreditLedger.some(e => e.refId === ref)) {
    return { ok: true, duplicate: true, wallet: { ...wallet } };
  }

  wallet.balance += quote.credits;
  wallet.totalPurchased += quote.credits;
  wallet.updatedAtMs = Date.now();

  window.state.photoCreditLedger.unshift({
    id: 'pcl_' + Date.now(),
    userId: me.id,
    type: 'purchase',
    delta: quote.credits,
    balanceAfter: wallet.balance,
    refId: ref,
    amountMinor: quote.subtotalMinor,
    currency: quote.currency,
    displayPrice: quote.displayPrice,
    createdAtMs: Date.now(),
  });

  window.state.paymentHistory = Array.isArray(window.state.paymentHistory) ? window.state.paymentHistory : [];
  window.state.paymentHistory.unshift({
    orderId: ref,
    packageId: quote.id,
    title: `${quote.credits} Fotoğraf Paylaşım Hakkı`,
    amountMinor: quote.subtotalMinor,
    currency: quote.currency,
    displayPrice: quote.displayPrice,
    status: 'paid',
    at: new Date().toISOString(),
  });

  if (window.ui) window.ui.showPhotoPackBox = false;
  window.saveState?.();
  if (typeof window.saveVexonaState === 'function') window.saveVexonaState();
  window.renderOverlays();
  if (typeof window.showToast === 'function') {
    window.showToast(`✅ +${quote.credits} fotoğraf paylaşım hakkı eklendi! Toplam: ${wallet.balance} hak`);
  }
  return { ok: true, creditsAdded: quote.credits, wallet: { ...wallet } };
};

window.syncEcoDraftText = function() {
  if (!window.ui || !window.ui.ecoDraft) return;
  const textEl = document.getElementById('eco-post-text');
  const tagEl = document.getElementById('eco-post-tags');
  const visEl = document.getElementById('eco-post-vis');
  if (textEl) window.ui.ecoDraft.text = textEl.value;
  if (tagEl) window.ui.ecoDraft.tags = tagEl.value;
  if (visEl) window.ui.ecoDraft.visibility = visEl.value;
};

window.openEcoNewPost = function() {
  window.ui.ecoDraft = { text: '', images: [], visibility: 'followers', tags: '' };
  window.ui.showPhotoPackBox = false;
  window.openModal('eco_new_post');
};

window.handleEcoPostFiles = function(input) {
  window.syncEcoDraftText();
  const files = [...(input?.files || [])];
  if (!files.length) return;
  const me = typeof window.getMe === 'function' ? window.getMe() : { id: 'u_me' };
  const wallet = window.getPhotoCreditWallet(me.id);
  const maxPerPost = window.LOBI_PHOTO_PACK.maxPerPost || 5;
  const draft = window.ui.ecoDraft || { text: '', images: [], visibility: 'followers', tags: '' };

  if (wallet.balance <= draft.images.length) {
    window.ui.showPhotoPackBox = true;
    window.showToast("5 fotoğraf paylaşım hakkı kazanmak için 50 TL'lik paketi satın alabilirsin.");
    if (input) input.value = '';
    window.renderOverlays();
    return;
  }

  if (draft.images.length >= maxPerPost) {
    window.showToast(`⚠️ Tek gönderide en fazla ${maxPerPost} fotoğraf paylaşabilirsin.`);
    if (input) input.value = '';
    return;
  }

  const allowedAdd = Math.min(maxPerPost - draft.images.length, wallet.balance - draft.images.length);
  let added = 0;
  let hitQuota = false;
  let hitMax = false;
  for (const f of files) {
    if (!f.type.startsWith('image/')) {
      window.showToast('⚠️ Yalnızca fotoğraf dosyaları eklenebilir (video desteklenmez).');
      continue;
    }
    if (added >= allowedAdd) {
      if (draft.images.length + added >= maxPerPost) hitMax = true;
      else hitQuota = true;
      break;
    }
    const reader = new FileReader();
    reader.onload = ev => {
      if (draft.images.length >= maxPerPost || draft.images.length >= wallet.balance) return;
      if (typeof ev.target?.result === 'string' && ev.target.result.startsWith('data:image/')) {
        draft.images.push(ev.target.result);
        window.ui.ecoDraft = draft;
        window.renderOverlays();
      }
    };
    reader.readAsDataURL(f);
    added++;
  }
  if (hitQuota) {
    window.ui.showPhotoPackBox = true;
    window.showToast("5 fotoğraf paylaşım hakkı kazanmak için 50 TL'lik paketi satın alabilirsin.");
  } else if (hitMax) {
    window.showToast(`⚠️ Tek gönderide en fazla ${maxPerPost} fotoğraf paylaşabilirsin.`);
  }
  if (input) input.value = '';
};

window.moveEcoDraftImage = function(idx, dir) {
  window.syncEcoDraftText();
  const imgs = window.ui.ecoDraft?.images;
  if (!imgs) return;
  const target = idx + dir;
  if (target < 0 || target >= imgs.length) return;
  const tmp = imgs[idx];
  imgs[idx] = imgs[target];
  imgs[target] = tmp;
  window.renderOverlays();
};

window.removeEcoDraftImage = function(idx) {
  window.syncEcoDraftText();
  if (!window.ui.ecoDraft?.images) return;
  window.ui.ecoDraft.images.splice(idx, 1);
  window.renderOverlays();
};

window.submitEcoPost = function() {
  window.ensureSocialEcosystemState();
  const me = window.getMe();
  const wallet = window.getPhotoCreditWallet(me.id);
  const maxPerPost = window.LOBI_PHOTO_PACK.maxPerPost || 5;
  const textEl = document.getElementById('eco-post-text');
  const tagEl = document.getElementById('eco-post-tags');
  const visEl = document.getElementById('eco-post-vis');
  const text = (textEl ? textEl.value : (window.ui.ecoDraft?.text || '')).trim();
  const rawTags = tagEl ? tagEl.value : (window.ui.ecoDraft?.tags || '');
  const extraTags = rawTags.split(/[\s,]+/).map(x => x.replace(/^#+/, '').toLocaleLowerCase('tr-TR')).filter(x => x.length >= 2);
  const imgs = (window.ui.ecoDraft?.images || []).filter(window.isSafePhotoDataUrl);
  const vis = visEl?.value || window.ui.ecoDraft?.visibility || 'followers';

  if (!text && imgs.length === 0) {
    window.showToast('Lütfen yazı veya en az 1 fotoğraf ekle.');
    return;
  }

  if (imgs.length > maxPerPost) {
    window.showToast(`⚠️ Tek gönderide en fazla ${maxPerPost} fotoğraf paylaşabilirsin.`);
    return;
  }

  // If photos are attached, verify sufficient permanent credits BEFORE creating the post
  if (imgs.length > 0 && wallet.balance < imgs.length) {
    window.ui.showPhotoPackBox = true;
    window.showToast("5 fotoğraf paylaşım hakkı kazanmak için 50 TL'lik paketi satın alabilirsin.");
    window.renderOverlays();
    return;
  }

  const now = Date.now();
  const ttlMs = window.PHOTO_TTL_MS || (30 * 24 * 60 * 60 * 1000);
  const photoObjs = imgs.map((url, idx) => ({
    id: `ph_${now}_${idx}`,
    url,
    publishedAtMs: now,
    expiresAtMs: now + ttlMs,
  }));

  const combinedTags = [...new Set([...window.extractHashtagsLocal(text), ...extraTags])];
  const finalText = text + (extraTags.length && !extraTags.some(t => text.toLowerCase().includes('#' + t)) ? ' ' + extraTags.map(t => '#' + t).join(' ') : '');
  const post = {
    id: 'p_' + now,
    userId: me.id,
    text: finalText,
    img: photoObjs[0]?.url || '',
    images: photoObjs.map(ph => ph.url),
    photos: photoObjs,
    hashtags: combinedTags,
    visibility: vis,
    time: 'Az önce',
    createdAtMs: now,
    likes: 0,
    liked: false,
    likedBy: [],
    saved: false,
    reactions: {},
    myReactions: [],
    comments: [],
  };

  // Atomic credit deduction: debit ONLY AFTER post object is created and added
  window.state.posts.unshift(post);
  if (photoObjs.length > 0) {
    wallet.balance -= photoObjs.length;
    wallet.totalUsed += photoObjs.length;
    wallet.updatedAtMs = now;
    window.state.photoCreditLedger.unshift({
      id: 'pcl_' + now,
      userId: me.id,
      type: 'spend',
      delta: -photoObjs.length,
      balanceAfter: wallet.balance,
      refId: post.id,
      createdAtMs: now,
    });
  }

  window.ui.ecoDraft = null;
  window.ui.showPhotoPackBox = false;
  if (typeof window.progressQuest === 'function') window.progressQuest('q5');
  window.saveState?.();
  if (typeof window.saveVexonaState === 'function') window.saveVexonaState();
  window.closeModal();
  window.renderApp();
  if (photoObjs.length > 0) {
    window.showToast(`✅ Paylaşıldı! ${photoObjs.length} fotoğraf hakkı kullanıldı (Kalan: ${wallet.balance} hak).`);
  } else {
    window.showToast('✅ Yazın ücretsiz olarak paylaşıldı!');
  }
};

/* ─── 30-Day Per-Photo Expiry (Text Posts Stay!) & Active Posters Strip ─── */
window.pruneExpiredPosts = function(nowMs = Date.now()) {
  if (!window.state || !Array.isArray(window.state.posts)) return 0;
  const ttl = window.PHOTO_TTL_MS || (30 * 24 * 60 * 60 * 1000);
  let removedPhotos = 0;
  let mutated = false;

  window.state.posts = window.state.posts.filter((p) => {
    if (!p || typeof p !== 'object') { mutated = true; return false; }

    // Normalize per-photo array if legacy post only had img/images
    if (!Array.isArray(p.photos)) {
      const createdBase = Number.isFinite(Number(p.createdAtMs)) && Number(p.createdAtMs) > 0
        ? Number(p.createdAtMs)
        : (() => {
            const m = typeof p.id === 'string' ? p.id.match(/^p_(\d{10,})$/) : null;
            return m ? Number(m[1]) : nowMs;
          })();
      const rawImgs = Array.isArray(p.images) && p.images.length
        ? p.images
        : (p.img ? [p.img] : []);
      if (rawImgs.length > 0) {
        p.photos = rawImgs.map((url, idx) => ({
          id: `ph_${p.id}_${idx}`,
          url,
          publishedAtMs: createdBase,
          expiresAtMs: createdBase + ttl,
        }));
        mutated = true;
      } else {
        p.photos = [];
      }
      p.createdAtMs = createdBase;
    }

    if (p.photos.length > 0) {
      const before = p.photos.length;
      p.photos = p.photos.filter((ph) => {
        const exp = Number(ph.expiresAtMs);
        if (Number.isFinite(exp) && exp <= nowMs) {
          removedPhotos += 1;
          mutated = true;
          return false;
        }
        return true;
      });
      if (p.photos.length !== before) {
        p.images = p.photos.map(ph => ph.url);
        p.img = p.images[0] || '';
      }
    }

    // Text posts ALWAYS remain! Remove only photo-only posts whose photos all expired
    const hasText = Boolean(String(p.text || '').trim());
    if (!hasText && p.photos.length === 0) {
      mutated = true;
      return false;
    }
    return true;
  });

  if (mutated) {
    if (typeof window.saveVexonaState === 'function') window.saveVexonaState();
    else if (typeof window.saveState === 'function') window.saveState();
  }
  return removedPhotos;
};

window.getActivePostAuthors = function(nowMs = Date.now()) {
  window.pruneExpiredPosts(nowMs);
  const blocked = (window.state && Array.isArray(window.state.blockedUsers)) ? window.state.blockedUsers : [];
  const visiblePosts = (window.state && Array.isArray(window.state.posts) ? window.state.posts : []).filter((p) =>
    typeof window.canViewerSeeLocalItem === 'function'
      ? window.canViewerSeeLocalItem(p.userId, p.visibility || 'followers', 'post')
      : !blocked.includes(p.userId)
  );
  const byUser = new Map();
  for (const p of visiblePosts) {
    if (!p || !p.userId) continue;
    const u = typeof window.getUser === 'function' ? window.getUser(p.userId) : null;
    if (!u) continue;
    const ts = Number(p.createdAtMs) || 0;
    const prev = byUser.get(u.id);
    if (!prev) {
      byUser.set(u.id, { userId: u.id, user: u, postCount: 1, latestAtMs: ts });
    } else {
      prev.postCount += 1;
      if (ts > prev.latestAtMs) prev.latestAtMs = ts;
    }
  }
  return Array.from(byUser.values()).sort((a, b) => b.latestAtMs - a.latestAtMs);
};

window.renderActivePostersStrip = function() {
  const authors = window.getActivePostAuthors();
  if (!authors.length) return '';
  return `
  <section class="stories-strip" aria-label="Paylaşım yapan kullanıcılar">
    ${authors.map(({ user: u, postCount }) => `
      <button type="button" class="story-item" onclick="window.openUserProfileModal('${window.SENTINEL.escAttr(u.id)}')" aria-label="${window.esc(u.name)} profilini görüntüle" style="background:none;border:none;cursor:pointer;">
        <div style="position:relative;display:flex;align-items:center;justify-content:center;padding:2px;border-radius:50%;">
          ${window.renderUserAvatar(u, 48, true)}
          ${postCount > 1 ? `<span style="position:absolute;top:-2px;right:-2px;background:#a855f7;color:#fff;font-size:9px;font-weight:800;border-radius:99px;padding:1px 5px;border:1.5px solid #090d1f;">${postCount}</span>` : ''}
        </div>
        <span class="story-name">${window.esc(u.name)}</span>
      </button>
    `).join('')}
  </section>`;
};

/* ─── Enhanced Comments (Replies, Emoji, Delete) & Likers ─── */
window.openEcoCommentsModal = function(postId) {
  window.ensureSocialEcosystemState();
  window.ui.activePostId = postId;
  window.ui.replyToCommentId = null;
  window.openModal('eco_comments');
};

window.openPostLikersModal = function(postId) {
  window.ensureSocialEcosystemState();
  window.ui.activePostId = postId;
  window.openModal('post_likers');
};

window.submitEcoComment = function(postId) {
  const inp = document.getElementById('eco-comment-input');
  const txt = (inp?.value || '').trim();
  if (!txt) return;
  const p = (window.state.posts || []).find(x => x.id === postId);
  if (!p) return;
  const me = window.getMe();
  const replyId = window.ui.replyToCommentId;
  const newComment = { id: 'cm_' + Date.now(), userId: me.id, text: txt, time: 'Az önce', replies: [] };
  if (replyId) {
    const parent = (p.comments || []).find(c => c.id === replyId);
    if (parent) {
      parent.replies = parent.replies || [];
      parent.replies.push(newComment);
    } else {
      p.comments.push(newComment);
    }
  } else {
    p.comments.push(newComment);
  }
  window.ui.replyToCommentId = null;
  window.saveState?.();
  window.renderOverlays();
  window.renderApp();
};

window.deleteEcoComment = function(postId, commentId) {
  const p = (window.state.posts || []).find(x => x.id === postId);
  if (!p) return;
  p.comments = (p.comments || []).filter(c => c.id !== commentId);
  window.saveState?.();
  window.renderOverlays();
  window.renderApp();
};

/* ─── Modal Renderers ─── */
window.renderSocialEcosystemModal = function(type) {
  window.ensureSocialEcosystemState();
  const me = window.getMe();

  if (type === 'eco_new_post') {
    const d = window.ui.ecoDraft || { text: '', images: [], visibility: 'followers', tags: '' };
    const wallet = window.getPhotoCreditWallet(me.id);
    const quote = window.getPhotoPackQuote();
    const maxPerPost = quote.maxPerPost || 5;
    const limitReached = d.images.length >= maxPerPost;
    const needsCredits = d.images.length > wallet.balance || (wallet.balance === 0 && window.ui.showPhotoPackBox);
    const showPackCard = wallet.balance === 0 || window.ui.showPhotoPackBox || needsCredits;
    return `
      <div style="display:flex;flex-direction:column;height:100%;width:100%;overflow:hidden;">
        <!-- 1 & 2. Top bar: Back button + Title + Permanent Photo Credit Indicator -->
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 14px;border-bottom:1px solid var(--border-subtle);background:rgba(9,13,31,0.96);flex-shrink:0;">
          <button type="button" class="icon-btn" aria-label="Geri Dön" onclick="window.closeModal()" style="width:36px;height:36px;flex-shrink:0;">←</button>
          <div style="flex:1;min-width:0;">
            <div style="font-family:var(--font-display);font-size:16px;font-weight:700;color:#fff;">Yeni Paylaşım</div>
            <div style="font-size:11px;color:var(--text-secondary);">Yazı ücretsiz • Fotoğraflar 30 gün yayında kalır</div>
          </div>
          <span class="badge-pill" style="background:rgba(168,85,247,0.2);border:1px solid rgba(192,132,252,0.5);color:#f3e8ff;font-size:11px;white-space:nowrap;">
            📷 ${wallet.balance} hak
          </span>
        </div>

        <!-- Scrollable Body (keyboard-safe) -->
        <div style="flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:12px;-webkit-overflow-scrolling:touch;">
          <!-- 7. Photo credit balance banner -->
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;border-radius:12px;background:rgba(15,23,42,0.85);border:1px solid var(--border-subtle);">
            <div style="font-size:12px;color:#e2e8f0;">
              <div><b>Fotoğraf paylaşım hakkın: ${wallet.balance}</b></div>
              <div style="font-size:10.5px;color:var(--text-secondary);">Hakların süresiz saklanır • Gönderide maks. ${maxPerPost} fotoğraf</div>
            </div>
            <button type="button" class="btn-secondary" style="padding:6px 10px;font-size:11px;white-space:nowrap;" onclick="window.syncEcoDraftText();window.ui.showPhotoPackBox=!window.ui.showPhotoPackBox;window.renderOverlays();">
              + Hak Al
            </button>
          </div>

          <!-- 8. Purchase Panel (50 TL = 5 permanent photo credits) -->
          ${showPackCard ? `
            <div style="padding:12px;border-radius:14px;background:linear-gradient(135deg,rgba(168,85,247,0.22),rgba(14,165,233,0.16));border:1px solid rgba(192,132,252,0.55);display:flex;flex-direction:column;gap:8px;">
              <div style="font-size:13px;font-weight:800;color:#fff;">📦 5 Fotoğraf Paylaşım Paketi</div>
              <div style="font-size:11.5px;color:#e9d5ff;line-height:1.4;">
                5 fotoğraf paylaşım hakkı kazanmak için <b>${window.esc(quote.displayPrice)}</b>'lik paketi satın alabilirsin. Hakların süresiz saklanır ve mevcut haklarının üzerine eklenir.
              </div>
              <button type="button" class="btn-gold" style="width:100%;padding:10px;font-size:12.5px;" onclick="window.syncEcoDraftText();window.purchasePhotoCreditPack()">
                💳 ${window.esc(quote.displayPrice)} — 5 Fotoğraf Hakkı Satın Al
              </button>
            </div>
          ` : ''}

          <!-- 3. Text composer (FREE & UNLIMITED) -->
          <div style="display:flex;flex-direction:column;gap:6px;">
            <div style="display:flex;align-items:center;justify-content:space-between;">
              <label for="eco-post-text" style="font-size:12px;font-weight:700;color:#fff;">Yazı Paylaşımı</label>
              <span class="badge-pill" style="background:rgba(16,185,129,0.18);border:1px solid rgba(52,211,153,0.45);color:#6ee7b7;font-size:10px;">Ücretsiz • Sınırsız</span>
            </div>
            <textarea id="eco-post-text" rows="4" maxlength="2000" placeholder="Ne düşünüyorsun? Sadece yazı paylaşmak tamamen ücretsizdir..."
              oninput="window.syncEcoDraftText()"
              style="width:100%;padding:12px;border-radius:12px;background:rgba(15,23,42,0.9);border:1px solid var(--border-subtle);color:#fff;font-size:13.5px;line-height:1.45;resize:vertical;">${window.esc(d.text || '')}</textarea>
          </div>

          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${['🔥','❤️','😂','🎮','⚽','✨','🤝'].map(em => `<button type="button" class="reaction-pill" onclick="const el=document.getElementById('eco-post-text');if(el){el.value+='${em}';window.syncEcoDraftText();}">${em}</button>`).join('')}
          </div>

          <!-- 4. Photo add buttons -->
          <div style="display:flex;flex-direction:column;gap:6px;">
            <div style="display:flex;align-items:center;justify-content:space-between;">
              <span style="font-size:12px;font-weight:700;color:#fff;">Fotoğraflar</span>
              <span style="font-size:11px;color:var(--text-secondary);">${d.images.length}/${maxPerPost} seçildi • Fotoğraf başı 1 hak</span>
            </div>
            <div class="grid-2" style="gap:8px;">
              <label class="btn-secondary" style="padding:10px;font-size:12px;justify-content:center;cursor:${limitReached ? 'not-allowed' : 'pointer'};opacity:${limitReached ? '0.5' : '1'};pointer-events:${limitReached ? 'none' : 'auto'};">
                🖼️ Galeriden Ekle
                <input type="file" accept="image/*" multiple style="display:none;" onchange="window.handleEcoPostFiles(this)" />
              </label>
              <label class="btn-secondary" style="padding:10px;font-size:12px;justify-content:center;cursor:${limitReached ? 'not-allowed' : 'pointer'};opacity:${limitReached ? '0.5' : '1'};pointer-events:${limitReached ? 'none' : 'auto'};">
                📷 Kamera ile Çek
                <input type="file" accept="image/*" capture="environment" style="display:none;" onchange="window.handleEcoPostFiles(this)" />
              </label>
            </div>
          </div>

          <!-- 5 & 6. Selected photos preview + reorder + remove -->
          ${d.images.length ? `
            <div style="display:flex;gap:8px;overflow-x:auto;padding-bottom:4px;">
              ${d.images.map((src, i) => `
                <div style="position:relative;flex:0 0 104px;height:104px;border-radius:12px;overflow:hidden;border:1px solid rgba(192,132,252,0.45);">
                  <img src="${src}" style="width:100%;height:100%;object-fit:cover;" alt="Önizleme ${i + 1}" />
                  <span style="position:absolute;top:4px;left:4px;background:rgba(15,23,42,0.85);color:#fff;font-size:10px;font-weight:700;padding:1px 6px;border-radius:99px;">${i + 1}</span>
                  <div style="position:absolute;bottom:4px;left:4px;right:4px;display:flex;justify-content:space-between;gap:3px;">
                    <button type="button" aria-label="Sola taşı" style="background:rgba(15,23,42,0.88);color:#fff;font-size:11px;padding:2px 6px;border-radius:6px;border:none;cursor:pointer;" onclick="window.moveEcoDraftImage(${i},-1)">←</button>
                    <button type="button" aria-label="Kaldır" style="background:rgba(244,63,94,0.92);color:#fff;font-size:11px;padding:2px 7px;border-radius:6px;border:none;cursor:pointer;" onclick="window.removeEcoDraftImage(${i})">×</button>
                    <button type="button" aria-label="Sağa taşı" style="background:rgba(15,23,42,0.88);color:#fff;font-size:11px;padding:2px 6px;border-radius:6px;border:none;cursor:pointer;" onclick="window.moveEcoDraftImage(${i},1)">→</button>
                  </div>
                </div>`).join('')}
            </div>` : ''}

          <input id="eco-post-tags" type="text" value="${window.SENTINEL.escAttr(d.tags || '')}" placeholder="Hashtag ekle (örn: PES, Gaming, Friendship)"
            oninput="window.syncEcoDraftText()"
            style="width:100%;padding:10px 12px;border-radius:10px;background:rgba(15,23,42,0.88);border:1px solid var(--border-subtle);color:#fff;font-size:12.5px;" />

          <select id="eco-post-vis" onchange="window.syncEcoDraftText()"
            style="width:100%;padding:10px 12px;border-radius:10px;background:rgba(15,23,42,0.88);border:1px solid var(--border-subtle);color:#fff;font-size:12.5px;">
            <option value="followers" ${d.visibility === 'followers' ? 'selected' : ''}>👥 Yalnızca Takipçilerim</option>
            <option value="mutual" ${d.visibility === 'mutual' ? 'selected' : ''}>🤝 Karşılıklı Takip Ettiklerim</option>
            <option value="public" ${d.visibility === 'public' ? 'selected' : ''}>🌍 Herkese Açık</option>
            <option value="only_me" ${d.visibility === 'only_me' ? 'selected' : ''}>🔒 Sadece Ben</option>
          </select>
        </div>

        <!-- 9. Sticky Bottom Publish Button -->
        <div style="padding:12px 14px calc(12px + env(safe-area-inset-bottom));border-top:1px solid var(--border-subtle);background:rgba(9,13,31,0.98);flex-shrink:0;">
          ${d.images.length > 0 && wallet.balance < d.images.length ? `
            <button type="button" class="btn-gold" style="width:100%;padding:13px;font-size:13.5px;font-weight:800;" onclick="window.syncEcoDraftText();window.purchasePhotoCreditPack()">
              💳 ${window.esc(quote.displayPrice)} — 5 Fotoğraf Hakkı Satın Al
            </button>
          ` : `
            <button type="button" class="${d.images.length > 0 ? 'btn-gold' : 'btn-primary'}" style="width:100%;padding:13px;font-size:13.5px;font-weight:800;" onclick="window.submitEcoPost()">
              ${d.images.length > 0 ? `📸 Paylaş (${d.images.length} fotoğraf hakkı)` : '📝 Ücretsiz Paylaş'}
            </button>
          `}
        </div>
      </div>
    `;
  }

  if (type === 'hashtag_explore') {
    const tag = window.ui.activeHashtag || 'gaming';
    const tab = window.ui.hashtagTab || 'posts';
    const posts = (window.state.posts || []).filter(p => {
      const tags = Array.isArray(p.hashtags) ? p.hashtags : window.extractHashtagsLocal(p.text || '');
      return tags.includes(tag) && !(window.isUserBlockedEitherWay?.(me.id, p.userId));
    });
    const users = (window.state.users || []).filter(u => {
      if (u.id === me.id) return false;
      if (window.isUserBlockedEitherWay?.(me.id, u.id)) return false;
      return (u.hashtags || []).includes(tag) || posts.some(p => p.userId === u.id);
    });
    const isFollowingTag = (me.hashtags || []).includes(tag);

    return `
      <div class="sheet-header">
        <div class="sheet-title">#${window.esc(tag)}</div>
        <div style="display:flex;gap:6px;">
          <button class="${isFollowingTag ? 'btn-secondary' : 'btn-primary'}" style="padding:5px 10px;font-size:11px;" onclick="window.toggleMyHashtag('${window.SENTINEL.escAttr(tag)}')">${isFollowingTag ? '✓ Takip' : '+ Takip Et'}</button>
          <button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button>
        </div>
      </div>

      <div class="pill-tabs">
        <button class="pill-tab ${tab === 'posts' ? 'active' : ''}" onclick="window.ui.hashtagTab='posts';window.renderOverlays();">Paylaşımlar (${posts.length})</button>
        <button class="pill-tab ${tab === 'people' ? 'active' : ''}" onclick="window.ui.hashtagTab='people';window.renderOverlays();">İlgilenen Kişiler (${users.length})</button>
      </div>

      <div style="display:flex;flex-direction:column;gap:9px;flex:1;min-height:0;overflow-y:auto;padding-bottom:18px;">
        ${tab === 'posts' ? (posts.length ? posts.map(p => {
          const u = window.getUser(p.userId);
          return `
            <div class="list-card" style="flex-direction:column;align-items:stretch;gap:6px;padding:11px;">
              <div style="display:flex;align-items:center;gap:8px;cursor:pointer;" onclick="window.openUserProfileModal('${u.id}')">
                ${window.renderUserAvatar(u, 34, false)}
                <strong style="font-size:12.5px;">${window.esc(u.name)}</strong>
                <span style="font-size:10.5px;color:var(--text-muted);margin-left:auto;">${window.esc(p.time)}</span>
              </div>
              <div style="font-size:12.5px;color:#e2e8f0;">${window.esc(p.text)}</div>
              ${window.isSafePhotoDataUrl(p.img) ? `<img src="${p.img}" style="width:100%;max-height:200px;object-fit:cover;border-radius:10px;" />` : ''}
            </div>`;
        }).join('') : `<div class="list-card" style="color:var(--text-secondary);font-size:12px;">#${window.esc(tag)} ile henüz paylaşım yok.</div>`)
        : (users.length ? users.map(u => {
          const mr = window.getMeetRequestStatus(u.id);
          const common = (u.hashtags || []).filter(t => (me.hashtags || []).includes(t));
          return `
            <div class="list-card" style="flex-direction:column;align-items:stretch;gap:7px;padding:11px;">
              <div style="display:flex;align-items:center;gap:9px;">
                ${window.renderUserAvatar(u, 42, true)}
                <div style="flex:1;min-width:0;">
                  <div style="font-weight:700;font-size:13px;">${window.esc(u.name)} <span style="font-size:10.5px;color:var(--text-muted);">${window.esc(u.username || '')}</span></div>
                  <div style="font-size:11px;color:var(--text-secondary);">${window.esc(u.bio || '')}</div>
                  ${common.length ? `<div style="font-size:10px;color:#38bdf8;margin-top:2px;">Ortak: ${common.map(t => '#' + window.esc(t)).join(' ')}</div>` : ''}
                </div>
              </div>
              <div class="grid-2" style="gap:6px;">
                <button class="btn-secondary" style="padding:6px;font-size:11px;" onclick="window.openUserProfileModal('${u.id}')">Profili Gör</button>
                <button class="btn-gold" style="padding:6px;font-size:11px;" onclick="window.sendMeetRequestLocal('${u.id}')">${mr?.status === 'accepted' ? 'Mesajlaş' : mr?.status === 'pending' ? 'İstek Gitti' : '🤝 Tanışmak İstiyorum'}</button>
              </div>
            </div>`;
        }).join('') : `<div class="list-card" style="color:var(--text-secondary);font-size:12px;">Bu hashtag ile ilgilenen kullanıcı bulunamadı.</div>`)}
      </div>
    `;
  }

  if (type === 'my_hashtags') {
    const mySet = new Set(me.hashtags || []);
    return `
      <div class="sheet-header">
        <div class="sheet-title">🏷️ İlgilendiğim Hashtagler</div>
        <button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button>
      </div>
      <div style="display:flex;gap:6px;">
        <input id="custom-hashtag-input" type="text" maxlength="32" placeholder="Özel hashtag ekle..."
          style="flex:1;padding:8px 10px;border-radius:10px;background:rgba(15,23,42,0.85);border:1px solid var(--border-subtle);color:#fff;font-size:12px;" />
        <button class="btn-primary" style="padding:8px 12px;font-size:11.5px;" onclick="window.addCustomHashtagToProfile()">+ Ekle</button>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        ${window.POPULAR_HASHTAGS.map(tag => {
          const low = tag.toLocaleLowerCase('tr-TR');
          const on = mySet.has(low);
          return `<button class="${on ? 'btn-primary' : 'btn-secondary'}" style="padding:6px 10px;font-size:11.5px;" onclick="window.toggleMyHashtag('${low}')">#${window.esc(tag)} ${on ? '✓' : ''}</button>`;
        }).join('')}
      </div>
    `;
  }

  if (type === 'post_likers') {
    const p = (window.state.posts || []).find(x => x.id === window.ui.activePostId);
    const ids = (p?.likedBy || []).filter(id => !(window.isUserBlockedEitherWay?.(me.id, id)));
    return `
      <div class="sheet-header">
        <div class="sheet-title">❤️ Beğenenler (${p?.likes || ids.length})</div>
        <button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;max-height:50vh;overflow-y:auto;">
        ${ids.length ? ids.map(uid => {
          const u = window.getUser(uid);
          if (!u) return '';
          return `<div class="list-card" style="cursor:pointer;" onclick="window.openUserProfileModal('${u.id}')">
            <div class="list-card-left">${window.renderUserAvatar(u, 36, false)}<div><div class="list-card-title">${window.esc(u.name)}</div><div class="list-card-sub">${window.esc(u.username || '')}</div></div></div>
            <span style="font-size:11px;color:#38bdf8;">Profil →</span>
          </div>`;
        }).join('') : `<div class="list-card" style="color:var(--text-secondary);font-size:12px;">Henüz beğeni detayı yok.</div>`}
      </div>
    `;
  }

  if (type === 'eco_comments') {
    const p = (window.state.posts || []).find(x => x.id === window.ui.activePostId);
    if (!p) return '';
    const replyTarget = window.ui.replyToCommentId ? (p.comments || []).find(c => c.id === window.ui.replyToCommentId) : null;
    return `
      <div class="sheet-header">
        <div class="sheet-title">💬 Yorumlar (${(p.comments || []).length})</div>
        <button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;max-height:46vh;overflow-y:auto;">
        ${(p.comments || []).length ? (p.comments || []).map(c => {
          const cu = window.getUser(c.userId);
          const canDel = c.userId === me.id || p.userId === me.id;
          return `
            <div class="list-card" style="flex-direction:column;align-items:stretch;gap:5px;padding:9px 10px;">
              <div style="display:flex;align-items:center;gap:7px;">
                ${cu ? window.renderUserAvatar(cu, 28, false) : ''}
                <strong style="font-size:12px;cursor:pointer;" onclick="window.openUserProfileModal('${cu?.id || c.userId}')">${window.esc(cu?.name || 'Kullanıcı')}</strong>
                <span style="font-size:10px;color:var(--text-muted);margin-left:auto;">${window.esc(c.time || '')}</span>
                ${canDel ? `<button style="font-size:10.5px;color:#fda4af;" onclick="window.deleteEcoComment('${p.id}','${c.id}')">Sil</button>` : ''}
              </div>
              <div style="font-size:12px;color:#e2e8f0;">${window.esc(c.text)}</div>
              <button style="align-self:flex-start;font-size:10.5px;color:#38bdf8;font-weight:600;" onclick="window.ui.replyToCommentId='${c.id}';window.renderOverlays();">↩ Yanıtla</button>
              ${(c.replies || []).length ? `<div style="margin-left:16px;padding-left:8px;border-left:2px solid rgba(56,189,248,0.3);display:flex;flex-direction:column;gap:4px;">
                ${c.replies.map(rp => {
                  const ru = window.getUser(rp.userId);
                  return `<div style="font-size:11.5px;color:#cbd5e1;"><strong>${window.esc(ru?.name || 'Kullanıcı')}:</strong> ${window.esc(rp.text)}</div>`;
                }).join('')}
              </div>` : ''}
            </div>`;
        }).join('') : `<div class="list-card" style="color:var(--text-secondary);font-size:12px;">İlk yorumu sen yaz!</div>`}
      </div>
      ${replyTarget ? `<div style="font-size:10.5px;color:#38bdf8;">Yanıtlanıyor: "${window.esc(replyTarget.text.slice(0, 35))}" <button style="color:#fda4af;" onclick="window.ui.replyToCommentId=null;window.renderOverlays();">İptal</button></div>` : ''}
      <div style="display:flex;gap:5px;">
        <input id="eco-comment-input" type="text" maxlength="500" placeholder="Yorum yaz..." onkeydown="if(event.key==='Enter')window.submitEcoComment('${p.id}')"
          style="flex:1;padding:8px 10px;border-radius:10px;background:rgba(15,23,42,0.85);border:1px solid var(--border-subtle);color:#fff;font-size:12px;" />
        <button class="btn-primary" style="padding:8px 12px;font-size:12px;" onclick="window.submitEcoComment('${p.id}')">Gönder</button>
      </div>
    `;
  }

  return '';
};
