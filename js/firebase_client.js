/* ═══════════════════════════════════════════════════════════════════════════
   LOBIYOGO — Firebase Web Client Adapter (Firestore Enterprise + Auth)
   Reads ./firebase-applet-config.json dynamically. Gracefully keeps local mode
   working if offline or in sandboxed environments without breaking existing UX.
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

        // Dynamically load Firebase modular SDK v11 via ESM CDN when online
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
                  gender: me.gender || '',
                  bio: String(me.bio || '').slice(0, 240),
                  statusQuote: String(me.statusQuote || '').slice(0, 80),
                  role: 'user',
                  lobyGold: 0,
                  aura: 0,
                  level: 1,
                  vip: false,
                  updatedAt: new Date().toISOString(),
                });
              }
            } catch (err) {
              handleFirestoreError(err, OperationType.WRITE, `users/${u.uid}`);
            }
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

  async function saveDraftToFirestore(draft) {
    if (!state.initialized || !state.db || !state.auth || !state.auth.currentUser || !draft || !draft.id) {
      return { ok: false, reason: 'not_signed_in' };
    }
    const uid = state.auth.currentUser.uid;
    const path = `drafts/${draft.id}`;
    try {
      const ref = state.sdk.fsMod.doc(state.db, 'drafts', draft.id);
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

  function getStatus() {
    return {
      initialized: state.initialized,
      projectId: state.config ? state.config.projectId : null,
      databaseId: state.config ? state.config.firestoreDatabaseId : null,
      signedIn: Boolean(state.user),
      uid: state.user ? state.user.uid : null,
    };
  }

  window.LOBI_FIREBASE = {
    OperationType,
    init,
    signInWithGoogle,
    saveDraftToFirestore,
    handleFirestoreError,
    getStatus,
  };
})();
