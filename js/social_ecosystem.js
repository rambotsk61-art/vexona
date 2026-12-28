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

/* ─── Full-Screen Text-Only Post Composer (100% Free • Photos/Videos Disabled) ─── */
window.LOBI_PHOTO_PACK = null;
window.LOBI_POST_PLAN = null;
window.PHOTO_TTL_MS = 30 * 24 * 60 * 60 * 1000;
window.POST_TTL_MS = window.PHOTO_TTL_MS;

window.getPhotoPackQuote = function() {
  return { disabled: true, credits: 0, subtotalMinor: 0, displayPrice: 'Kapalı' };
};
window.getPostSharePlanQuote = window.getPhotoPackQuote;

window.ensurePhotoCreditState = function() {
  return { balance: 0, totalPurchased: 0, totalUsed: 0, expiresAt: null, disabled: true };
};

window.getPhotoCreditWallet = function() {
  return { balance: 0, totalPurchased: 0, totalUsed: 0, expiresAt: null, disabled: true };
};

window.purchasePhotoCreditPack = function() {
  if (typeof window.showToast === 'function') {
    window.showToast('⛔ Fotoğraf paylaşım paketleri kaldırıldı. LobyGo metin tabanlıdır.');
  }
  return { ok: false, error: 'photo_feature_disabled' };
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

window.ecoHideKeyboard = function() {
  try {
    const ae = document.activeElement;
    if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT' || ae.isContentEditable)) {
      ae.blur();
    }
    if (window.VexonaNative && typeof window.VexonaNative.hideKeyboard === 'function') {
      window.VexonaNative.hideKeyboard();
    }
  } catch {}
};

window.ecoHandleBackNavigation = function() {
  if (typeof window.syncEcoDraftText === 'function') window.syncEcoDraftText();
  if (window.ui.ecoExitConfirm) {
    window.ui.ecoExitConfirm = false;
    window.renderOverlays();
    return 'handled';
  }
  const ae = document.activeElement;
  const inputFocused = Boolean(ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT' || ae.isContentEditable));
  if (window.ui.ecoKeyboardOpen || inputFocused) {
    window.ui.ecoKeyboardOpen = false;
    window.ecoHideKeyboard();
    return 'handled';
  }
  window.ui.ecoExitConfirm = true;
  window.renderOverlays();
  return 'handled';
};

window.ecoCancelDiscard = function() {
  window.ui.ecoExitConfirm = false;
  window.renderOverlays();
};

window.ecoConfirmDiscardAndExit = function() {
  window.ui.ecoDraft = null;
  window.ui.ecoExitConfirm = false;
  window.ui.ecoKeyboardOpen = false;
  window.ecoHideKeyboard();
  window.closeModal();
};

window.openEcoNewPost = function() {
  window.ui.ecoDraft = { text: '', images: [], visibility: 'followers', tags: '' };
  window.ui.showPhotoPackBox = false;
  window.ui.ecoExitConfirm = false;
  window.ui.ecoKeyboardOpen = false;
  window.openModal('eco_new_post');
};

window.handleEcoPostFiles = function(input) {
  if (input) input.value = '';
  if (typeof window.showToast === 'function') {
    window.showToast('⛔ LobyGo metin tabanlıdır; fotoğraf veya video yüklenemez.');
  }
};

window.moveEcoDraftImage = function() {};
window.removeEcoDraftImage = function() {};

window.submitEcoPost = function() {
  window.ensureSocialEcosystemState();
  const me = window.getMe();
  const textEl = document.getElementById('eco-post-text');
  const tagEl = document.getElementById('eco-post-tags');
  const visEl = document.getElementById('eco-post-vis');
  const text = (textEl ? textEl.value : (window.ui.ecoDraft?.text || '')).trim();
  const rawTags = tagEl ? tagEl.value : (window.ui.ecoDraft?.tags || '');
  const extraTags = rawTags.split(/[\s,]+/).map(x => x.replace(/^#+/, '').toLocaleLowerCase('tr-TR')).filter(x => x.length >= 2);
  const vis = visEl?.value || window.ui.ecoDraft?.visibility || 'followers';

  if (!text) {
    window.showToast('Lütfen bir yazı yaz.');
    return;
  }

  const now = Date.now();
  const combinedTags = [...new Set([...window.extractHashtagsLocal(text), ...extraTags])];
  const finalText = text + (extraTags.length && !extraTags.some(t => text.toLowerCase().includes('#' + t)) ? ' ' + extraTags.map(t => '#' + t).join(' ') : '');
  const post = {
    id: 'p_' + now,
    userId: me.id,
    text: finalText,
    img: '',
    images: [],
    photos: [],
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

  window.state.posts.unshift(post);

  // Permanently archive into Bloğum with creation date (never auto-deleted)
  me.blogPosts = Array.isArray(me.blogPosts) ? me.blogPosts : [];
  const permanentDate = typeof window.formatPermanentDateTR === 'function'
    ? window.formatPermanentDateTR(now)
    : new Date(now).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
  me.blogPosts.unshift({
    id: 'bp_' + now,
    postId: post.id,
    text: finalText,
    photoUrl: '',
    date: permanentDate,
    createdAtMs: now,
    permanent: true,
  });

  window.ui.ecoDraft = null;
  window.ui.showPhotoPackBox = false;
  if (typeof window.progressQuest === 'function') window.progressQuest('q5');
  window.saveState?.();
  if (typeof window.saveVexonaState === 'function') window.saveVexonaState();
  window.closeModal();
  window.renderApp();
  window.showToast('✅ Paylaşıldı!');
};

window.FEED_POST_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 1 hafta (Akış)

window.formatPermanentDateTR = function(tsMs = Date.now()) {
  const d = new Date(Number(tsMs) || Date.now());
  try {
    const dayMonthYear = d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
    const time = d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    return `${dayMonthYear} • ${time}`;
  } catch (_) {
    return d.toISOString().slice(0, 16).replace('T', ' ');
  }
};

/* ─── 1-Week Feed Expiry (Bloğum Keeps Posts Permanently With Date!) ─── */
window.pruneExpiredPosts = function(nowMs = Date.now()) {
  if (!window.state || !Array.isArray(window.state.posts)) return 0;
  const feedTtl = window.FEED_POST_TTL_MS || (7 * 24 * 60 * 60 * 1000);
  let removedFromFeed = 0;
  let mutated = false;

  const ensureArchivedToBlog = (p, createdBase) => {
    if (!p || !p.userId || !String(p.text || '').trim()) return;
    const owner = (window.state.users || []).find(u => u.id === p.userId);
    if (!owner) return;
    owner.blogPosts = Array.isArray(owner.blogPosts) ? owner.blogPosts : [];
    const exists = owner.blogPosts.some(bp => bp && (bp.postId === p.id || (bp.text === p.text && bp.createdAtMs === createdBase)));
    if (!exists) {
      owner.blogPosts.unshift({
        id: 'bp_' + (p.id || createdBase),
        postId: p.id,
        text: p.text,
        photoUrl: '',
        date: window.formatPermanentDateTR(createdBase),
        createdAtMs: createdBase,
        permanent: true,
      });
    }
  };

  window.state.posts = window.state.posts.filter((p) => {
    if (!p || typeof p !== 'object') { mutated = true; return false; }

    const createdBase = Number.isFinite(Number(p.createdAtMs)) && Number(p.createdAtMs) > 0
      ? Number(p.createdAtMs)
      : (() => {
          const m = typeof p.id === 'string' ? p.id.match(/^p_(\d{10,})$/) : null;
          return m ? Number(m[1]) : nowMs;
        })();
    p.createdAtMs = createdBase;

    // Ensure every post has a permanent copy inside author's Bloğum
    ensureArchivedToBlog(p, createdBase);

    // Expire post from Akış (Feed) after 1 week; Bloğum copy remains permanently!
    if (nowMs - createdBase >= feedTtl) {
      removedFromFeed += 1;
      mutated = true;
      return false;
    }
    return true;
  });

  if (mutated) {
    if (typeof window.saveVexonaState === 'function') window.saveVexonaState();
    else if (typeof window.saveState === 'function') window.saveState();
  }
  return removedFromFeed;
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
    const confirmOverlay = window.ui.ecoExitConfirm ? `
      <div class="exit-dialog-backdrop" onclick="if(event.target===this)window.ecoCancelDiscard()">
        <div class="exit-dialog-card" role="alertdialog" aria-modal="true" aria-labelledby="eco-exit-dialog-title">
          <div class="exit-dialog-icon">🗑️</div>
          <div id="eco-exit-dialog-title" class="exit-dialog-title">Silmek istediğinize emin misiniz?</div>
          <div class="grid-2" style="gap:10px;width:100%;">
            <button type="button" class="btn-danger" style="padding:12px;font-weight:800;" onclick="window.ecoConfirmDiscardAndExit()">Sil</button>
            <button type="button" class="btn-secondary" style="padding:12px;font-weight:800;" onclick="window.ecoCancelDiscard()">Vazgeç</button>
          </div>
        </div>
      </div>` : '';
    return `
      <div style="display:flex;flex-direction:column;height:100%;width:100%;overflow:hidden;position:relative;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 14px;border-bottom:1px solid var(--border-subtle);background:rgba(9,13,31,0.96);flex-shrink:0;">
          <button type="button" class="icon-btn" aria-label="Geri Dön" onclick="window.ecoHandleBackNavigation()" style="width:36px;height:36px;flex-shrink:0;">←</button>
          <div style="flex:1;min-width:0;">
            <div style="font-family:var(--font-display);font-size:16px;font-weight:700;color:#fff;">Yeni Yazılı Paylaşım</div>
            <div style="font-size:11px;color:var(--text-secondary);">Metin tabanlı • Ücretsiz • Fotoğraf ve video kapalı</div>
          </div>
          <span class="badge-pill" style="background:rgba(16,185,129,0.18);border:1px solid rgba(52,211,153,0.45);color:#6ee7b7;font-size:10.5px;">Ücretsiz</span>
        </div>

        <div style="flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:12px;-webkit-overflow-scrolling:touch;">
          <div style="display:flex;flex-direction:column;gap:6px;">
            <label for="eco-post-text" style="font-size:12px;font-weight:700;color:#fff;">Ne düşünüyorsun?</label>
            <textarea id="eco-post-text" rows="6" maxlength="2000" placeholder="Metin paylaşımını yaz... (Fotoğraf ve video yükleme kapalıdır)"
              onfocus="window.ui.ecoKeyboardOpen=true" onblur="window.ui.ecoKeyboardOpen=false"
              oninput="window.syncEcoDraftText()"
              style="width:100%;padding:12px;border-radius:12px;background:rgba(15,23,42,0.9);border:1px solid var(--border-subtle);color:#fff;font-size:14px;line-height:1.5;resize:vertical;">${window.esc(d.text || '')}</textarea>
          </div>

          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${['🔥','❤️','😂','🎮','⚽','✨','🤝'].map(em => `<button type="button" class="reaction-pill" onclick="const el=document.getElementById('eco-post-text');if(el){el.value+='${em}';window.syncEcoDraftText();}">${em}</button>`).join('')}
          </div>

          <input id="eco-post-tags" type="text" value="${window.SENTINEL.escAttr(d.tags || '')}" placeholder="Hashtag ekle (örn: PES, Gaming, Sohbet)"
            onfocus="window.ui.ecoKeyboardOpen=true" onblur="window.ui.ecoKeyboardOpen=false"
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

        <div style="padding:12px 14px calc(12px + env(safe-area-inset-bottom));border-top:1px solid var(--border-subtle);background:rgba(9,13,31,0.98);flex-shrink:0;">
          <button type="button" class="btn-primary" style="width:100%;padding:13px;font-size:13.5px;font-weight:800;" onclick="window.submitEcoPost()">
            Paylaş
          </button>
        </div>
        ${confirmOverlay}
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
