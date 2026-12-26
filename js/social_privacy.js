/* LOBIYOGO — Follower-Only Feed, Stories, Statuses & Advanced Privacy Settings (Frontend) */

window.ensureSocialPrivacyState = function() {
  if (!window.state) return;
  if (!window.state.privacySettings) {
    window.state.privacySettings = {
      profileMode: 'public',
      postsVisibility: 'followers',
      storiesVisibility: 'followers',
      statusesVisibility: 'followers',
      photosVisibility: 'followers',
    };
  }
  if (!Array.isArray(window.state.closeFriends)) window.state.closeFriends = [];
  if (!window.state.mutedSocial || typeof window.state.mutedSocial !== 'object') window.state.mutedSocial = {};
};

window.canViewerSeeLocalItem = function(ownerId, visibility = 'followers', kind = 'post') {
  window.ensureSocialPrivacyState();
  const me = window.getMe();
  if (!me) return false;
  if (ownerId === me.id) return true;
  if ((window.state.blockedUsers || []).includes(ownerId)) return false;
  const muted = window.state.mutedSocial[ownerId];
  if (muted) {
    if (kind === 'post' && muted.posts) return false;
    if (kind === 'story' && muted.stories) return false;
    if (kind === 'status' && muted.statuses) return false;
  }
  const following = (me.followingIds || []).includes(ownerId);
  // STRICT RULE: Never show unfollowed users' posts/stories/statuses in main feed or stories strip
  if (!following) return false;
  if (visibility === 'only_me') return false;
  if (visibility === 'close_friends') {
    const owner = window.getUser(ownerId);
    const list = owner?.closeFriends || [];
    if (!list.includes(me.id)) return false;
  }
  return true;
};

window.savePrivacySettingsUI = function() {
  window.ensureSocialPrivacyState();
  window.state.privacySettings = {
    profileMode: document.getElementById('priv-profile-mode')?.value || 'public',
    postsVisibility: document.getElementById('priv-posts-vis')?.value || 'followers',
    storiesVisibility: document.getElementById('priv-stories-vis')?.value || 'followers',
    statusesVisibility: document.getElementById('priv-statuses-vis')?.value || 'followers',
    photosVisibility: document.getElementById('priv-photos-vis')?.value || 'followers',
  };
  window.saveVexonaState();
  window.renderApp();
  window.closeModal();
  window.showToast('🔒 Gizlilik ve görünürlük ayarları kaydedildi.');
};

window.toggleCloseFriendUI = function(uid) {
  window.ensureSocialPrivacyState();
  const idx = window.state.closeFriends.indexOf(uid);
  if (idx >= 0) window.state.closeFriends.splice(idx, 1);
  else window.state.closeFriends.push(uid);
  window.saveVexonaState();
  window.renderOverlays();
};

window.toggleMuteUserSocial = function(uid, field) {
  window.ensureSocialPrivacyState();
  if (!window.state.mutedSocial[uid]) {
    window.state.mutedSocial[uid] = { posts: false, stories: false, statuses: false };
  }
  window.state.mutedSocial[uid][field] = !window.state.mutedSocial[uid][field];
  window.saveVexonaState();
  window.renderApp();
  window.renderOverlays();
  window.showToast('Sessize alma tercihi güncellendi.');
};

window.renderPrivacySettingsBody = function() {
  window.ensureSocialPrivacyState();
  const p = window.state.privacySettings;
  const me = window.getMe();
  const followers = (window.state.users || []).filter(u => u.id !== me.id && (me.followingIds || []).includes(u.id));
  const visOpts = (val) => `
    <option value="public" ${val === 'public' ? 'selected' : ''}>🌍 Herkese açık</option>
    <option value="followers" ${val === 'followers' ? 'selected' : ''}>👥 Yalnızca takipçilerim</option>
    <option value="mutual" ${val === 'mutual' ? 'selected' : ''}>🔁 Yalnızca karşılıklı takip</option>
    <option value="close_friends" ${val === 'close_friends' ? 'selected' : ''}>💚 Yakın arkadaşlar</option>
    <option value="only_me" ${val === 'only_me' ? 'selected' : ''}>🔒 Sadece ben</option>`;

  return `
    <div class="sheet-header"><div class="sheet-title">🔒 Gizlilik & Görünürlük</div><button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
    <p style="font-size:11.5px;color:var(--text-secondary);">Ana akışında ve hikâyelerinde yalnızca takip ettiğin kişilerin içerikleri görünür. Genel profil ayarları tekil paylaşımlardan daha kısıtlayıcıdır.</p>
    <div class="field"><label>Profil Gizliliği</label>
      <select id="priv-profile-mode">
        <option value="public" ${p.profileMode === 'public' ? 'selected' : ''}>🌍 Herkese açık profil</option>
        <option value="followers_only" ${p.profileMode === 'followers_only' ? 'selected' : ''}>👥 Yalnızca takipçilerim</option>
        <option value="mutual_only" ${p.profileMode === 'mutual_only' ? 'selected' : ''}>🔁 Yalnızca karşılıklı takip ettiklerim</option>
        <option value="private" ${p.profileMode === 'private' ? 'selected' : ''}>🔐 Özel profil (takip isteği onayı)</option>
      </select>
    </div>
    <div class="grid-2">
      <div class="field"><label>Gönderilerim</label><select id="priv-posts-vis">${visOpts(p.postsVisibility)}</select></div>
      <div class="field"><label>Hikâyelerim</label><select id="priv-stories-vis">${visOpts(p.storiesVisibility)}</select></div>
      <div class="field"><label>Durumlarım</label><select id="priv-statuses-vis">${visOpts(p.statusesVisibility)}</select></div>
      <div class="field"><label>Fotoğraflarım</label><select id="priv-photos-vis">${visOpts(p.photosVisibility)}</select></div>
    </div>
    <button class="btn-primary" style="width:100%;padding:10px;" onclick="window.savePrivacySettingsUI()">Ayarları Kaydet</button>
    <div style="font-size:12px;font-weight:700;color:var(--text-secondary);margin-top:4px;">💚 Yakın Arkadaşlar & Sessize Alma</div>
    <div style="display:flex;flex-direction:column;gap:6px;max-height:190px;overflow-y:auto;">
      ${followers.length ? followers.map(u => {
        const isCF = window.state.closeFriends.includes(u.id);
        const m = window.state.mutedSocial[u.id] || {};
        return `<div class="list-card" style="padding:7px 9px;gap:6px;">
          <div style="font-size:12px;font-weight:700;flex:1;">${window.esc(u.name)}</div>
          <button class="pill-tab ${isCF ? 'active' : ''}" style="font-size:10px;padding:3px 7px;" onclick="window.toggleCloseFriendUI('${u.id}')">${isCF ? '💚 Yakın' : '+ Yakın'}</button>
          <button class="pill-tab ${m.posts ? 'active' : ''}" style="font-size:10px;padding:3px 7px;" onclick="window.toggleMuteUserSocial('${u.id}','posts')">${m.posts ? '🔇 Gönderi' : 'Gönderi'}</button>
          <button class="pill-tab ${m.stories ? 'active' : ''}" style="font-size:10px;padding:3px 7px;" onclick="window.toggleMuteUserSocial('${u.id}','stories')">${m.stories ? '🔇 Hikâye' : 'Hikâye'}</button>
        </div>`;
      }).join('') : `<div class="list-card"><span style="font-size:11.5px;color:var(--text-secondary);">Yakın arkadaş veya sessize almak için önce bir kullanıcıyı takip et.</span></div>`}
    </div>
  `;
};
