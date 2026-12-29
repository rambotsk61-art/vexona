/* ═══════════════════════════════════════════════════════════════════════════
   LOBIYOGO — Firebase Web Client Adapter (Firestore Enterprise + Auth)
   Reads ./firebase-applet-config.json dynamically. Connects User Profiles,
   Marketplace Listings/Drafts, Chat Rooms and Direct Messages in real time.
   Gracefully falls back to local mode when offline or signed out.
   ═══════════════════════════════════════════════════════════════════════════ */

(function() {
  const OperationType = Object.freeze({
    CREATE: 'create',
    UPDATE: 'update',
    DELETE: 'delete',
    LIST: 'list',
    GET: 'get',
    WRITE: 'write',
  });

  const ALLOWED_MKT_CATS = ['5vs5', 'futbol', 'battle_royale', 'koy', 'other'];

  const state = {
    initialized: false,
    initializing: null,
    config: null,
    app: null,
    auth: null,
    db: null,
    user: null,
    sdk: null,
    lastError: null,
    unsubs: [],
    roomMsgUnsub: null,
    activeRoomSubId: null,
    dmMsgUnsub: null,
    activeDmSubPeer: null,
  };

  function handleFirestoreError(error, operationType, path) {
    const u = state.auth && state.auth.currentUser ? state.auth.currentUser : null;
    const errInfo = {
      error: error instanceof Error ? error.message : String(error),
      operationType,
      path: path || null,
      authInfo: {
        userId: u ? u.uid : null,
        email: u ? u.email : null,
        emailVerified: u ? u.emailVerified : null,
        isAnonymous: u ? u.isAnonymous : null,
        tenantId: u ? u.tenantId : null,
        providerInfo: u && Array.isArray(u.providerData)
          ? u.providerData.map(p => ({ providerId: p.providerId, email: p.email }))
          : [],
      },
    };
    state.lastError = errInfo;
    console.error('Firestore Error:', JSON.stringify(errInfo));
    return errInfo;
  }

  function normalizeLocalhostForAuth() {
    try {
      const url = new URL(window.location.href);
      if (url.hostname === '127.0.0.1') {
        url.hostname = 'localhost';
        return url.toString();
      }
      return url.toString();
    } catch (_) {
      return '';
    }
  }

  function clearSubscriptions() {
    while (state.unsubs.length > 0) {
      const fn = state.unsubs.pop();
      try { if (typeof fn === 'function') fn(); } catch (_) {}
    }
    if (typeof state.roomMsgUnsub === 'function') {
      try { state.roomMsgUnsub(); } catch (_) {}
      state.roomMsgUnsub = null;
      state.activeRoomSubId = null;
    }
    if (typeof state.dmMsgUnsub === 'function') {
      try { state.dmMsgUnsub(); } catch (_) {}
      state.dmMsgUnsub = null;
      state.activeDmSubPeer = null;
    }
  }

  function getSignedInUid() {
    return state.initialized && state.db && state.auth && state.auth.currentUser
      ? state.auth.currentUser.uid
      : null;
  }

  function buildDmThreadId(uidA, uidB) {
    return [String(uidA || ''), String(uidB || '')].sort().join('__');
  }

  function mapMktCategory(gameId) {
    const raw = String(gameId || 'other').toLowerCase();
    if (ALLOWED_MKT_CATS.includes(raw)) return raw;
    if (raw.includes('pubg') || raw.includes('fortnite') || raw.includes('apex') || raw.includes('battle')) return 'battle_royale';
    if (raw.includes('valorant') || raw.includes('lol') || raw.includes('mlbb') || raw.includes('5vs5') || raw.includes('moba')) return '5vs5';
    if (raw.includes('fifa') || raw.includes('pes') || raw.includes('fc') || raw.includes('futbol')) return 'futbol';
    if (raw.includes('clash') || raw.includes('koy') || raw.includes('köy') || raw.includes('village')) return 'koy';
    return 'other';
  }

  function sanitizeAvatarConfig(cfg) {
    if (!cfg || typeof cfg !== 'object') return {};
    const out = {};
    const keys = Object.keys(cfg).slice(0, 20);
    for (const k of keys) {
      const v = cfg[k];
      if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
        out[k] = typeof v === 'string' ? v.slice(0, 64) : v;
      }
    }
    return out;
  }

  /* ── User Profile Sync ─────────────────────────────────────────────────── */
  async function loadUserProfile(uid) {
    const targetUid = uid || getSignedInUid();
    if (!targetUid || !state.db || !state.sdk) return { ok: false, reason: 'not_signed_in' };
    const path = `users/${targetUid}`;
    try {
      const ref = state.sdk.fsMod.doc(state.db, 'users', targetUid);
      const snap = await state.sdk.fsMod.getDoc(ref);
      if (!snap.exists()) return { ok: true, exists: false, data: null };
      const data = snap.data();
      if (targetUid === getSignedInUid() && typeof window.getMe === 'function') {
        const me = window.getMe();
        if (data.name) me.name = String(data.name).slice(0, 40);
        if (data.username) me.username = String(data.username).slice(0, 32);
        if (typeof data.gender === 'string' && data.gender) me.gender = data.gender;
        if (typeof data.bio === 'string') me.bio = data.bio;
        if (data.avatarConfig && typeof data.avatarConfig === 'object' && Object.keys(data.avatarConfig).length) {
          me.avatarConfig = Object.assign({}, me.avatarConfig || {}, data.avatarConfig);
        }
        if (typeof data.photoUrl === 'string' && data.photoUrl) me.avatar = data.photoUrl;
        if (typeof data.lastNameChangeMs === 'number') me.lastNameChangeMs = data.lastNameChangeMs;
        me.firebaseUid = targetUid;
        if (typeof window.saveVexonaState === 'function') window.saveVexonaState();
        if (typeof window.renderApp === 'function') window.renderApp();
      }
      return { ok: true, exists: true, data };
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, path);
      return { ok: false };
    }
  }

  async function saveUserProfile(meInput) {
    const uid = getSignedInUid();
    if (!uid) return { ok: false, reason: 'not_signed_in' };
    const me = meInput || (typeof window.getMe === 'function' ? window.getMe() : null);
    if (!me) return { ok: false, reason: 'no_profile' };
    const path = `users/${uid}`;
    try {
      const ref = state.sdk.fsMod.doc(state.db, 'users', uid);
      const photoUrl = typeof me.avatar === 'string' && /^https?:\/\//i.test(me.avatar)
        ? me.avatar.slice(0, 2048)
        : '';
      const payload = {
        uid,
        name: String(me.name || 'Oyuncu').trim().slice(0, 40) || 'Oyuncu',
        username: String(me.username || '').trim().slice(0, 32),
        gender: me.gender === 'male' || me.gender === 'female' ? me.gender : '',
        bio: String(me.bio || '').slice(0, 240),
        avatarConfig: sanitizeAvatarConfig(me.avatarConfig),
        photoUrl,
        lastNameChangeMs: Math.max(0, Number(me.lastNameChangeMs) || 0),
        updatedAt: new Date().toISOString(),
      };
      await state.sdk.fsMod.setDoc(ref, payload, { merge: true });
      return { ok: true };
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
      return { ok: false };
    }
  }

  /* ── Marketplace Listings & Drafts ─────────────────────────────────────── */
  function subscribeListings(onChange) {
    const uid = getSignedInUid();
    if (!uid) return null;
    const { fsMod } = state.sdk;
    const path = 'listings';
    const q = fsMod.query(
      fsMod.collection(state.db, 'listings'),
      fsMod.where('status', '==', 'active'),
      fsMod.limit(100)
    );
    return fsMod.onSnapshot(q, (snap) => {
      const remote = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        if (!d || !d.title) return;
        remote.push({
          id: d.id || docSnap.id,
          sellerId: d.sellerId,
          title: d.title,
          gameId: d.categoryId || 'other',
          category: d.categoryName || d.categoryId || 'Diğer',
          desc: d.description || '',
          hashtags: Array.isArray(d.hashtags) ? d.hashtags : [],
          images: Array.isArray(d.photos) ? d.photos : [],
          img: Array.isArray(d.photos) && d.photos[d.coverIndex || 0] ? d.photos[d.coverIndex || 0] : 'assets/cat_battle_royale.jpg',
          coverIndex: Number(d.coverIndex) || 0,
          packageId: d.packageId || 'pkg_48h',
          status: d.status || 'active',
          publishedAtMs: Number(d.publishedAtMs) || Date.now(),
          expiresAtMs: Number(d.expiresAtMs) || (Date.now() + 48 * 3600000),
          views: 0,
          remote: true,
        });
      });
      if (typeof onChange === 'function') {
        onChange(remote);
      } else if (window.state && Array.isArray(window.state.exchangeListings)) {
        const existingMap = new Map(window.state.exchangeListings.map(x => [x.id, x]));
        let changed = false;
        remote.forEach((item) => {
          if (!existingMap.has(item.id)) {
            window.state.exchangeListings.unshift(item);
            changed = true;
          }
        });
        if (changed && typeof window.renderApp === 'function' && window.state.activeTab === 'store') {
          window.renderApp();
        }
      }
    }, (err) => handleFirestoreError(err, OperationType.LIST, path));
  }

  async function publishListingToFirestore(listing) {
    const uid = getSignedInUid();
    if (!uid || !listing || !listing.id) return { ok: false, reason: 'not_signed_in' };
    const path = `listings/${listing.id}`;
    try {
      const ref = state.sdk.fsMod.doc(state.db, 'listings', String(listing.id).slice(0, 64));
      const safePhotos = (Array.isArray(listing.images) ? listing.images : [])
        .filter(src => typeof src === 'string' && src.length <= 2000 && /^https?:\/\//i.test(src))
        .slice(0, 10);
      await state.sdk.fsMod.setDoc(ref, {
        id: String(listing.id).slice(0, 64),
        sellerId: uid,
        title: String(listing.title || '').trim().slice(0, 80),
        categoryId: mapMktCategory(listing.gameId || listing.categoryId),
        categoryName: String(listing.category || '').slice(0, 40),
        description: String(listing.desc || listing.description || 'İlan detayı').trim().slice(0, 5000).padEnd(10, ' '),
        hashtags: (Array.isArray(listing.hashtags) ? listing.hashtags : []).map(t => String(t).slice(0, 32)).slice(0, 15),
        photos: safePhotos,
        coverIndex: Math.max(0, Math.min(9, Number(listing.coverIndex) || 0)),
        status: 'active',
        packageId: String(listing.packageId || 'pkg_48h').slice(0, 32),
        publishedAtMs: Number(listing.publishedAtMs) || Date.now(),
        expiresAtMs: Number(listing.expiresAtMs) || (Date.now() + 48 * 3600000),
      });
      return { ok: true };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
      return { ok: false };
    }
  }

  function subscribeDrafts(onChange) {
    const uid = getSignedInUid();
    if (!uid) return null;
    const { fsMod } = state.sdk;
    const path = 'drafts';
    const q = fsMod.query(
      fsMod.collection(state.db, 'drafts'),
      fsMod.where('userId', '==', uid),
      fsMod.limit(50)
    );
    return fsMod.onSnapshot(q, (snap) => {
      const drafts = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        if (d) drafts.push(Object.assign({ id: docSnap.id }, d));
      });
      if (typeof onChange === 'function') onChange(drafts);
    }, (err) => handleFirestoreError(err, OperationType.LIST, path));
  }

  async function saveDraftToFirestore(draft) {
    const uid = getSignedInUid();
    if (!uid || !draft || !draft.id) return { ok: false, reason: 'not_signed_in' };
    const path = `drafts/${draft.id}`;
    try {
      const ref = state.sdk.fsMod.doc(state.db, 'drafts', String(draft.id).slice(0, 64));
      await state.sdk.fsMod.setDoc(ref, {
        id: String(draft.id).slice(0, 64),
        userId: uid,
        version: Math.max(1, Number(draft.version) || 1),
        title: String(draft.title || '').slice(0, 80),
        categoryId: String(draft.gameId || 'battle_royale').slice(0, 32),
        hashtagsText: String(draft.hashtagsText || '').slice(0, 500),
        description: String(draft.desc || '').slice(0, 5000),
        coverIndex: Math.max(0, Math.min(9, Number(draft.coverIndex) || 0)),
        packageId: String(draft.packageId || 'pkg_48h').slice(0, 32),
        termsAccepted: Boolean(draft.termsAccepted),
        step: Math.max(1, Math.min(3, Number(draft.step) || 1)),
        updatedAtMs: Date.now(),
      }, { merge: true });
      return { ok: true };
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
      return { ok: false };
    }
  }

  async function deleteDraftFromFirestore(draftId) {
    const uid = getSignedInUid();
    if (!uid || !draftId) return { ok: false, reason: 'not_signed_in' };
    const path = `drafts/${draftId}`;
    try {
      const ref = state.sdk.fsMod.doc(state.db, 'drafts', String(draftId).slice(0, 64));
      await state.sdk.fsMod.deleteDoc(ref);
      return { ok: true };
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
      return { ok: false };
    }
  }

  /* ── Chat Rooms & Direct Messages ──────────────────────────────────────── */
  function subscribeRooms(onChange) {
    const uid = getSignedInUid();
    if (!uid) return null;
    const { fsMod } = state.sdk;
    const path = 'rooms';
    const q = fsMod.query(
      fsMod.collection(state.db, 'rooms'),
      fsMod.where('status', '==', 'active'),
      fsMod.where('isPrivate', '==', false),
      fsMod.limit(100)
    );
    return fsMod.onSnapshot(q, (snap) => {
      const rooms = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        if (d) rooms.push(Object.assign({ id: d.id || docSnap.id }, d));
      });
      if (typeof onChange === 'function') {
        onChange(rooms);
      } else if (window.state && Array.isArray(window.state.rooms)) {
        const existingMap = new Map(window.state.rooms.map(r => [r.id, r]));
        let changed = false;
        rooms.forEach((r) => {
          if (!existingMap.has(r.id)) {
            window.state.rooms.unshift({
              id: r.id,
              roomCode: r.roomCode || r.id.slice(0, 8).toUpperCase(),
              name: r.name,
              desc: 'Canlı Firestore odası',
              categoryId: r.categoryId || 'battle_royale',
              cover: (typeof window.getCat === 'function' ? window.getCat(r.categoryId)?.img : '') || 'assets/cat_battle_royale.jpg',
              ownerId: r.ownerId,
              modIds: [],
              maxUsers: Math.min(10, Math.max(2, Number(r.maxUsers) || 10)),
              isPrivate: false,
              autoMatch: false,
              locked: false,
              isNew: true,
              roomStatus: 'active',
              textMutedUsers: [],
              miniChatBlockedUsers: [],
              lockedSeats: [],
              createdAt: r.createdAtMs || Date.now(),
              lastActivityAt: r.updatedAtMs || Date.now(),
              emptySince: null,
              everUsed: true,
              rules: 'Saygılı iletişim.',
              seats: Array.from({ length: Math.min(10, Math.max(2, Number(r.maxUsers) || 10)) }, () => null),
              messages: [],
              remote: true,
            });
            changed = true;
          }
        });
        if (changed && typeof window.renderApp === 'function') window.renderApp();
      }
    }, (err) => handleFirestoreError(err, OperationType.LIST, path));
  }

  async function createRoomInFirestore(room) {
    const uid = getSignedInUid();
    if (!uid || !room || !room.id) return { ok: false, reason: 'not_signed_in' };
    const path = `rooms/${room.id}`;
    try {
      const ref = state.sdk.fsMod.doc(state.db, 'rooms', String(room.id).slice(0, 64));
      const nowMs = Date.now();
      await state.sdk.fsMod.setDoc(ref, {
        id: String(room.id).slice(0, 64),
        roomCode: String(room.roomCode || room.id).slice(0, 24),
        name: String(room.name || 'LOBIYOGO Odası').trim().slice(0, 80),
        categoryId: String(room.categoryId || 'battle_royale').slice(0, 32),
        ownerId: uid,
        ownerName: String((typeof window.getMe === 'function' ? window.getMe()?.name : '') || 'Sahip').slice(0, 40),
        maxUsers: Math.min(10, Math.max(2, Number(room.maxUsers) || 10)),
        isPrivate: Boolean(room.isPrivate),
        status: 'active',
        createdAtMs: Number(room.createdAt) || nowMs,
        updatedAtMs: nowMs,
      });
      return { ok: true };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
      return { ok: false };
    }
  }

  function subscribeRoomMessages(roomId, onChange) {
    const uid = getSignedInUid();
    if (!uid || !roomId) return null;
    if (state.activeRoomSubId === roomId && state.roomMsgUnsub) return state.roomMsgUnsub;
    if (typeof state.roomMsgUnsub === 'function') {
      try { state.roomMsgUnsub(); } catch (_) {}
      state.roomMsgUnsub = null;
    }
    const { fsMod } = state.sdk;
    const path = `rooms/${roomId}/messages`;
    const q = fsMod.query(
      fsMod.collection(state.db, 'rooms', String(roomId), 'messages'),
      fsMod.orderBy('createdAtMs', 'asc'),
      fsMod.limit(100)
    );
    state.activeRoomSubId = roomId;
    state.roomMsgUnsub = fsMod.onSnapshot(q, (snap) => {
      const msgs = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        if (d) msgs.push(Object.assign({ id: d.id || docSnap.id }, d));
      });
      if (typeof onChange === 'function') {
        onChange(msgs);
      } else if (window.state && Array.isArray(window.state.rooms)) {
        const room = window.state.rooms.find(r => r.id === roomId);
        if (room) {
          const seen = new Set((room.messages || []).map(m => m.id));
          let added = false;
          msgs.forEach((m) => {
            if (!seen.has(m.id)) {
              const entry = { id: m.id, author: m.senderName || 'Oyuncu', text: m.text, type: m.type || 'text', remote: true };
              if (m.type === 'voice') {
                entry.audioUrl = m.audioUrl || '';
                entry.audioPath = m.audioPath || '';
                entry.durationSec = Number(m.durationSec) || 0;
                entry.duration = m.duration || '';
                entry.mimeType = m.mimeType || '';
                entry.fileSize = Number(m.fileSize) || 0;
              }
              room.messages.push(entry);
              added = true;
            }
          });
          if (added && typeof window.renderOverlays === 'function') window.renderOverlays();
        }
      }
    }, (err) => handleFirestoreError(err, OperationType.LIST, path));
    return state.roomMsgUnsub;
  }

  async function sendRoomMessageToFirestore(roomId, msg) {
    const uid = getSignedInUid();
    if (!uid || !roomId || !msg || !msg.text) return { ok: false, reason: 'not_signed_in' };
    const msgId = String(msg.id || ('rm_' + Date.now())).slice(0, 64);
    const path = `rooms/${roomId}/messages/${msgId}`;
    try {
      const ref = state.sdk.fsMod.doc(state.db, 'rooms', String(roomId), 'messages', msgId);
      const docData = {
        id: msgId,
        roomId: String(roomId),
        senderId: uid,
        senderName: String(msg.author || 'Oyuncu').slice(0, 40),
        text: String(msg.text).slice(0, 1000),
        type: String(msg.type || 'text').slice(0, 24),
        createdAtMs: Date.now(),
      };
      if (msg.type === 'voice') {
        if (msg.audioUrl) docData.audioUrl = String(msg.audioUrl).slice(0, 1024);
        if (msg.audioPath) docData.audioPath = String(msg.audioPath).slice(0, 256);
        if (msg.duration) docData.duration = String(msg.duration).slice(0, 16);
        if (Number(msg.durationSec) > 0) docData.durationSec = Math.min(60, Math.round(Number(msg.durationSec)));
        if (msg.mimeType && /^audio\//i.test(String(msg.mimeType))) docData.mimeType = String(msg.mimeType).slice(0, 64);
        if (Number(msg.fileSize) > 0 && Number(msg.fileSize) <= 2097152) docData.fileSize = Math.round(Number(msg.fileSize));
      }
      await state.sdk.fsMod.setDoc(ref, docData);
      return { ok: true, id: msgId };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
      return { ok: false };
    }
  }

  function subscribeDmMessages(peerUid, onChange) {
    const uid = getSignedInUid();
    if (!uid || !peerUid) return null;
    const threadId = buildDmThreadId(uid, peerUid);
    if (state.activeDmSubPeer === threadId && state.dmMsgUnsub) return state.dmMsgUnsub;
    if (typeof state.dmMsgUnsub === 'function') {
      try { state.dmMsgUnsub(); } catch (_) {}
      state.dmMsgUnsub = null;
    }
    const { fsMod } = state.sdk;
    const path = `dm_threads/${threadId}/messages`;
    const q = fsMod.query(
      fsMod.collection(state.db, 'dm_threads', threadId, 'messages'),
      fsMod.where('participants', 'array-contains', uid),
      fsMod.orderBy('createdAtMs', 'asc'),
      fsMod.limit(100)
    );
    state.activeDmSubPeer = threadId;
    state.dmMsgUnsub = fsMod.onSnapshot(q, (snap) => {
      const msgs = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        if (d) msgs.push(Object.assign({ id: d.id || docSnap.id }, d));
      });
      if (typeof onChange === 'function') onChange(msgs);
    }, (err) => handleFirestoreError(err, OperationType.LIST, path));
    return state.dmMsgUnsub;
  }

  async function sendDmMessageToFirestore(peerUid, msg) {
    const uid = getSignedInUid();
    if (!uid || !peerUid || !msg || !msg.text) return { ok: false, reason: 'not_signed_in' };
    const threadId = buildDmThreadId(uid, peerUid);
    const msgId = String(msg.id || ('dm_' + Date.now())).slice(0, 64);
    const path = `dm_threads/${threadId}/messages/${msgId}`;
    try {
      const ref = state.sdk.fsMod.doc(state.db, 'dm_threads', threadId, 'messages', msgId);
      const docData = {
        id: msgId,
        threadId,
        participants: [uid, String(peerUid)].sort(),
        senderId: uid,
        senderName: String(msg.senderName || (typeof window.getMe === 'function' ? window.getMe()?.name : '') || 'Oyuncu').slice(0, 40),
        text: String(msg.text).slice(0, 2000),
        type: String(msg.type || 'text').slice(0, 24),
        createdAtMs: Date.now(),
      };
      if (msg.type === 'voice') {
        if (msg.audioUrl) docData.audioUrl = String(msg.audioUrl).slice(0, 1024);
        if (msg.audioPath) docData.audioPath = String(msg.audioPath).slice(0, 256);
        if (msg.duration) docData.duration = String(msg.duration).slice(0, 16);
        if (Number(msg.durationSec) > 0) docData.durationSec = Math.min(60, Math.round(Number(msg.durationSec)));
        if (msg.mimeType && /^audio\//i.test(String(msg.mimeType))) docData.mimeType = String(msg.mimeType).slice(0, 64);
        if (Number(msg.fileSize) > 0 && Number(msg.fileSize) <= 2097152) docData.fileSize = Math.round(Number(msg.fileSize));
      }
      await state.sdk.fsMod.setDoc(ref, docData);
      return { ok: true, id: msgId };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
      return { ok: false };
    }
  }

  function startRealtimeSubscriptions() {
    clearSubscriptions();
    const uListings = subscribeListings();
    const uRooms = subscribeRooms();
    const uDrafts = subscribeDrafts();
    if (uListings) state.unsubs.push(uListings);
    if (uRooms) state.unsubs.push(uRooms);
    if (uDrafts) state.unsubs.push(uDrafts);
  }

  /* ── Init & Auth ───────────────────────────────────────────────────────── */
  async function init() {
    if (state.initialized) return { ok: true, config: state.config };
    if (state.initializing) return state.initializing;

    state.initializing = (async () => {
      try {
        const res = await fetch('./firebase-applet-config.json', { cache: 'no-store' });
        if (!res.ok) return { ok: false, reason: 'config_missing' };
        const cfg = await res.json();
        if (!cfg || !cfg.projectId || !cfg.apiKey) return { ok: false, reason: 'config_invalid' };
        state.config = cfg;

        const base = 'https://www.gstatic.com/firebasejs/11.0.2';
        const [appMod, authMod, fsMod] = await Promise.all([
          import(`${base}/firebase-app.js`),
          import(`${base}/firebase-auth.js`),
          import(`${base}/firebase-firestore.js`),
        ]);

        const app = appMod.initializeApp(cfg);
        const auth = authMod.getAuth(app);
        const db = fsMod.getFirestore(app, cfg.firestoreDatabaseId || undefined);

        state.app = app;
        state.auth = auth;
        state.db = db;
        state.sdk = { appMod, authMod, fsMod };
        state.initialized = true;

        authMod.onAuthStateChanged(auth, async (u) => {
          state.user = u || null;
          if (u) {
            try {
              const userRef = fsMod.doc(db, 'users', u.uid);
              const snap = await fsMod.getDoc(userRef);
              if (!snap.exists()) {
                const me = typeof window.getMe === 'function' ? window.getMe() : {};
                await fsMod.setDoc(userRef, {
                  uid: u.uid,
                  name: (u.displayName || me.name || 'Oyuncu').slice(0, 40),
                  username: ('@' + (u.displayName || me.name || 'oyuncu').toLowerCase().replace(/[^a-z0-9_]/g, '')).slice(0, 32),
                  gender: me.gender === 'male' || me.gender === 'female' ? me.gender : '',
                  bio: String(me.bio || '').slice(0, 240),
                  avatarConfig: sanitizeAvatarConfig(me.avatarConfig),
                  photoUrl: u.photoURL && /^https?:\/\//i.test(u.photoURL) ? u.photoURL.slice(0, 2048) : '',
                  role: 'user',
                  lobyGold: 0,
                  aura: 0,
                  level: 1,
                  vip: false,
                  lastNameChangeMs: 0,
                  updatedAt: new Date().toISOString(),
                });
              } else {
                await loadUserProfile(u.uid);
              }
              startRealtimeSubscriptions();
            } catch (err) {
              handleFirestoreError(err, OperationType.WRITE, `users/${u.uid}`);
            }
          } else {
            clearSubscriptions();
          }
          if (typeof window.renderOverlays === 'function') window.renderOverlays();
        });

        return { ok: true, config: cfg };
      } catch (err) {
        state.lastError = { error: err instanceof Error ? err.message : String(err) };
        return { ok: false, reason: 'init_failed' };
      } finally {
        state.initializing = null;
      }
    })();

    return state.initializing;
  }

  async function signInWithGoogle() {
    const ready = await init();
    if (!ready.ok || !state.auth || !state.sdk) {
      if (typeof window.showToast === 'function') {
        window.showToast('Firebase bağlantısı şu an hazır değil; yerel modda devam edebilirsin.');
      }
      return { ok: false, reason: ready.reason || 'not_ready' };
    }
    const standalone = normalizeLocalhostForAuth();
    if (typeof window.location !== 'undefined' && window.location.hostname === '127.0.0.1' && standalone) {
      window.location.replace(standalone);
      return { ok: false, reason: 'redirecting_localhost' };
    }
    try {
      const provider = new state.sdk.authMod.GoogleAuthProvider();
      const cred = await state.sdk.authMod.signInWithPopup(state.auth, provider);
      const u = cred.user;
      if (u && typeof window.getMe === 'function') {
        const me = window.getMe();
        if (u.displayName) me.name = u.displayName.slice(0, 32);
        me.firebaseUid = u.uid;
        window.state.authenticated = true;
        if (typeof window.saveVexonaState === 'function') window.saveVexonaState();
        if (typeof window.renderApp === 'function') window.renderApp();
        if (typeof window.showToast === 'function') window.showToast(`Firebase ile giriş yapıldı: ${me.name} ✓`);
      }
      return { ok: true, user: u };
    } catch (err) {
      const code = err && err.code ? String(err.code) : '';
      if (['auth/popup-blocked', 'auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/unauthorized-domain'].includes(code)) {
        if (typeof window.showToast === 'function') {
          window.showToast('Giriş penceresi engellendi — tarayıcıda açıp tekrar deneyebilirsin.');
        }
      } else {
        if (typeof window.showToast === 'function') {
          window.showToast('Google ile giriş başarısız oldu.');
        }
      }
      return { ok: false, error: code || String(err) };
    }
  }

  function getStatus() {
    return {
      initialized: state.initialized,
      projectId: state.config ? state.config.projectId : null,
      databaseId: state.config ? state.config.firestoreDatabaseId : null,
      signedIn: Boolean(state.user),
      uid: state.user ? state.user.uid : null,
      activeSubscriptions: state.unsubs.length + (state.roomMsgUnsub ? 1 : 0) + (state.dmMsgUnsub ? 1 : 0),
    };
  }

  window.LOBI_FIREBASE = {
    OperationType,
    init,
    signInWithGoogle,
    loadUserProfile,
    saveUserProfile,
    subscribeListings,
    publishListingToFirestore,
    subscribeDrafts,
    saveDraftToFirestore,
    deleteDraftFromFirestore,
    subscribeRooms,
    createRoomInFirestore,
    subscribeRoomMessages,
    sendRoomMessageToFirestore,
    subscribeDmMessages,
    sendDmMessageToFirestore,
    handleFirestoreError,
    getStatus,
  };

  // Auto-init lazily on page load so existing Firebase sessions resume seamlessly
  if (typeof window !== 'undefined' && typeof fetch === 'function') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => { init(); }, { once: true });
    } else {
      init();
    }
  }
})();
