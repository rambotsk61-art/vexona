/* ═══════════════════════════════════════════════════════════════════════════
   LOBIYOGO — AİLEM Sistemi (Söz, Nişan, Evlilik, Yüzükler, Boşanma & VIP)
   - Karşılıklı İlişki Aurası (4.000 Söz / 5.000 Evlilik eşiği)
   - Aşamalar teklif + karşı onay gerektirir (otomatik yükselmez)
   - Tek yüzük satın alımı ile çift profilde eşleşmiş yüzük
   - Boşanma: erken kabul anında, ret/sessizlikte 7 gün (168 saat) sayaç
     (Yetkili zamanlanmış işlem: functions/index.js processScheduledDivorces)
   - Boşanma sonrası başlatanın yüzüğü diğer eşe kilitli "Boşanma Yüzüğü"
     olarak devredilir ve bir daha kullanılamaz/hediye edilemez
   - VIP "Geçmişimi Yönet": gerçek veriyi silmeden yalnızca kendi görünümünü gizler
   ═══════════════════════════════════════════════════════════════════════════ */
(function() {
  const PROMISE_AURA_THRESHOLD = 4000;
  const MARRIAGE_AURA_THRESHOLD = 5000;
  const AUTO_DIVORCE_MS = 7 * 24 * 60 * 60 * 1000; // 168 saat

  const DEFAULT_RING_CATALOG = [
    { id: 'ring_silver', name: 'Gümüş Yüzük', icon: '💍', cost: 500, tier: 'Klasik' },
    { id: 'ring_gold', name: 'Altın Yüzük', icon: '💍', cost: 1500, tier: 'Zarif' },
    { id: 'ring_heart', name: 'Kalp Yüzük', icon: '💖', cost: 3500, tier: 'Romantik' },
    { id: 'gw_diamond_ring', name: 'Pırlanta Yüzük', icon: '💎', cost: 9000, tier: 'Lüks' },
    { id: 'ring_sapphire', name: 'Safir Yüzük', icon: '🔷', cost: 15000, tier: 'Premium' },
    { id: 'ring_emerald', name: 'Zümrüt Yüzük', icon: '💚', cost: 22000, tier: 'Premium' },
    { id: 'ring_ruby', name: 'Yakut Yüzük', icon: '❤️‍🔥', cost: 32000, tier: 'Nadir' },
    { id: 'ring_infinity', name: 'Sonsuzluk Yüzüğü', icon: '♾️', cost: 50000, tier: 'Efsanevi' },
    { id: 'ring_royal', name: 'Kraliyet Yüzüğü', icon: '👑', cost: 75000, tier: 'Kraliyet' },
    { id: 'ring_lobi_legend', name: 'LOBI Efsane Yüzüğü', icon: '🌠', cost: 100000, tier: 'Efsane' },
  ];

  function getRingCatalog() {
    if (Array.isArray(window.LOBI_GIFTS_CATALOG)) {
      const rings = window.LOBI_GIFTS_CATALOG.filter(g => g && (g.isRing || g.cat === 'rings'));
      if (rings.length) return rings.map(r => ({ id: r.id, name: r.name, icon: r.icon || '💍', cost: Number(r.cost) || 500, tier: r.tier || 'Özel' }));
    }
    return DEFAULT_RING_CATALOG;
  }

  function pairKey(uidA, uidB) {
    return [String(uidA || ''), String(uidB || '')].sort().join('__');
  }

  function esc(s) {
    return typeof window.esc === 'function' ? window.esc(s) : String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function escAttr(s) {
    return window.SENTINEL && typeof window.SENTINEL.escAttr === 'function' ? window.SENTINEL.escAttr(s) : esc(s);
  }

  function nowMs() {
    return Date.now();
  }

  function formatDateTR(ms) {
    if (!ms) return '';
    try {
      return new Date(Number(ms)).toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric' });
    } catch (_) {
      return '';
    }
  }

  function formatRemainingTR(targetMs) {
    const diff = Number(targetMs || 0) - nowMs();
    if (diff <= 0) return 'Süre doldu (işleniyor)';
    const days = Math.floor(diff / 86400000);
    const hrs = Math.floor((diff % 86400000) / 3600000);
    const mins = Math.floor((diff % 3600000) / 60000);
    if (days > 0) return `${days} gün ${hrs} sa ${mins} dk`;
    return `${hrs} sa ${mins} dk`;
  }

  function isUserVip(user) {
    if (!user) return false;
    if (typeof window.flappyIsUserVipActive === 'function') return window.flappyIsUserVipActive(user);
    return Boolean(user.vip && (!user.vipUntilMs || Number(user.vipUntilMs) > nowMs()));
  }

  function getUserSafe(uid) {
    if (typeof window.getUser === 'function') return window.getUser(uid);
    return (window.state?.users || []).find(u => u.id === uid) || null;
  }

  function getMeSafe() {
    return typeof window.getMe === 'function' ? window.getMe() : null;
  }

  function saveSafe() {
    if (typeof window.saveVexonaState === 'function') window.saveVexonaState();
    else if (typeof window.saveState === 'function') window.saveState();
  }

  function toast(msg) {
    if (typeof window.showToast === 'function') window.showToast(msg);
  }

  function rerender() {
    if (typeof window.renderApp === 'function') window.renderApp();
    if (typeof window.renderOverlays === 'function') window.renderOverlays();
  }

  /* ── Custom SVG Badges (NOT plain emojis) ──────────────────────────────── */
  function renderFamilyBadgeSvg(kind, size = 28) {
    const sz = Math.max(16, Math.min(96, Number(size) || 28));
    if (kind === 'promised') {
      return `<svg width="${sz}" height="${sz}" viewBox="0 0 40 40" fill="none" aria-label="Sözlü Rozeti" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="famPromG1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fb7185"/><stop offset="100%" stop-color="#e11d48"/></linearGradient>
          <linearGradient id="famPromG2" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fda4af"/><stop offset="100%" stop-color="#f43f5e"/></linearGradient>
        </defs>
        <path d="M16 28.5C16 28.5 7 22.8 7 15.8C7 12.6 9.5 10.2 12.5 10.2C14.3 10.2 15.8 11.1 16.7 12.5C17.6 11.1 19.1 10.2 20.9 10.2C23.9 10.2 26.4 12.6 26.4 15.8C26.4 22.8 16 28.5 16 28.5Z" fill="url(#famPromG1)" opacity="0.92"/>
        <path d="M24 31.5C24 31.5 16.5 26.8 16.5 21C16.5 18.4 18.6 16.4 21.1 16.4C22.6 16.4 23.8 17.2 24.5 18.3C25.2 17.2 26.4 16.4 27.9 16.4C30.4 16.4 32.5 18.4 32.5 21C32.5 26.8 24 31.5 24 31.5Z" fill="url(#famPromG2)" stroke="#fff" stroke-width="1.2"/>
      </svg>`;
    }
    if (kind === 'engaged') {
      return `<svg width="${sz}" height="${sz}" viewBox="0 0 40 40" fill="none" aria-label="Nişanlı Rozeti" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="famEngRing" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#e2e8f0"/><stop offset="50%" stop-color="#94a3b8"/><stop offset="100%" stop-color="#f8fafc"/></linearGradient>
          <linearGradient id="famEngGem" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#67e8f9"/><stop offset="55%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#a78bfa"/></linearGradient>
        </defs>
        <circle cx="20" cy="24.5" r="10" stroke="url(#famEngRing)" stroke-width="3.6"/>
        <polygon points="20,5 26.5,11.5 20,16.5 13.5,11.5" fill="url(#famEngGem)" stroke="#fff" stroke-width="1"/>
        <path d="M20 2V4.5M10 9L12 10.5M30 9L28 10.5" stroke="#fef08a" stroke-width="1.8" stroke-linecap="round"/>
      </svg>`;
    }
    if (kind === 'married') {
      return `<svg width="${sz}" height="${sz}" viewBox="0 0 40 40" fill="none" aria-label="Evli Rozeti" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="famMarG1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fef08a"/><stop offset="50%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#b45309"/></linearGradient>
          <linearGradient id="famMarG2" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fde68a"/><stop offset="50%" stop-color="#eab308"/><stop offset="100%" stop-color="#d97706"/></linearGradient>
        </defs>
        <circle cx="15" cy="21" r="9" stroke="url(#famMarG1)" stroke-width="3.8"/>
        <circle cx="25" cy="21" r="9" stroke="url(#famMarG2)" stroke-width="3.8"/>
        <path d="M20 6L21.6 10.2L26 10.6L22.5 13.2L23.6 17.5L20 15L16.4 17.5L17.5 13.2L14 10.6L18.4 10.2L20 6Z" fill="#fef08a"/>
      </svg>`;
    }
    if (kind === 'vip') {
      return `<svg width="${sz}" height="${sz}" viewBox="0 0 40 40" fill="none" aria-label="VIP Rozeti" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="vipCrownG" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fef08a"/><stop offset="50%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#b45309"/></linearGradient>
          <linearGradient id="vipBgG" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#3b2606"/><stop offset="100%" stop-color="#1e1405"/></linearGradient>
        </defs>
        <circle cx="20" cy="20" r="17" fill="url(#vipBgG)" stroke="url(#vipCrownG)" stroke-width="2.2"/>
        <path d="M10.5 24.5L9 13.5L15.5 18.5L20 11L24.5 18.5L31 13.5L29.5 24.5H10.5Z" fill="url(#vipCrownG)" stroke="#fef9c3" stroke-width="1" stroke-linejoin="round"/>
        <rect x="11" y="26.5" width="18" height="3" rx="1.5" fill="url(#vipCrownG)"/>
      </svg>`;
    }
    return '';
  }

  /* ── State Initialization ──────────────────────────────────────────────── */
  function ensureFamilyState() {
    if (!window.state) return;
    if (!Array.isArray(window.state.familyRelationships)) window.state.familyRelationships = [];
    if (!Array.isArray(window.state.familyProposals)) window.state.familyProposals = [];
    if (!Array.isArray(window.state.familyDivorceRequests)) window.state.familyDivorceRequests = [];
    if (!Array.isArray(window.state.userRings)) window.state.userRings = [];
    if (!Array.isArray(window.state.ringTransactions)) window.state.ringTransactions = [];
    if (!window.state.relationshipAuraStats || typeof window.state.relationshipAuraStats !== 'object') {
      window.state.relationshipAuraStats = {};
    }
    if (!Array.isArray(window.state.familyNotifications)) window.state.familyNotifications = [];
    if (!Array.isArray(window.state.coupleAchievements)) window.state.coupleAchievements = [];
    if (!Array.isArray(window.state.relationshipHistory)) window.state.relationshipHistory = [];
    if (!window.state.vipHiddenFamily || typeof window.state.vipHiddenFamily !== 'object') {
      window.state.vipHiddenFamily = { historyIds: [], ringIds: [] };
    }
    if (!Array.isArray(window.state.vipHiddenFamily.historyIds)) window.state.vipHiddenFamily.historyIds = [];
    if (!Array.isArray(window.state.vipHiddenFamily.ringIds)) window.state.vipHiddenFamily.ringIds = [];
    if (!window.state.familyBadges || typeof window.state.familyBadges !== 'object') {
      window.state.familyBadges = {}; // uid -> [{ id, kind, label, earnedAtMs, relationshipId }]
    }
  }

  /* ── Notifications (deduplicated) ──────────────────────────────────────── */
  function pushFamilyNotif({ eventKey, type, recipientId, senderId, text }) {
    ensureFamilyState();
    const key = eventKey || `${type}:${senderId}:${recipientId}`;
    if (window.state.familyNotifications.some(n => n && n.eventKey === key)) return false;
    const t = new Date(nowMs()).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    const entry = {
      id: 'fn_' + nowMs() + '_' + Math.random().toString(36).slice(2, 6),
      eventKey: key,
      type,
      recipientId,
      senderId,
      text,
      ts: t,
      time: t,
      createdAtMs: nowMs(),
      read: false,
    };
    window.state.familyNotifications.unshift(entry);
    window.state.notifications = Array.isArray(window.state.notifications) ? window.state.notifications : [];
    window.state.notifications.unshift({
      id: entry.id,
      type: 'family_' + type,
      recipientId,
      senderId,
      text,
      ts: t,
      time: t,
      createdAtMs: entry.createdAtMs,
      read: false,
    });
    return true;
  }

  /* ── Badge Awarding (idempotent, preserved after divorce) ──────────────── */
  function awardFamilyBadge(uid, kind, relationshipId) {
    ensureFamilyState();
    const map = {
      promised: { id: 'b_promised', label: 'Sözlü Rozeti' },
      engaged: { id: 'b_engaged', label: 'Nişanlı Rozeti' },
      married: { id: 'b_married', label: 'Evli Rozeti' },
    };
    const meta = map[kind];
    if (!uid || !meta) return false;
    window.state.familyBadges[uid] = Array.isArray(window.state.familyBadges[uid]) ? window.state.familyBadges[uid] : [];
    const exists = window.state.familyBadges[uid].some(b => b && b.id === meta.id && b.relationshipId === relationshipId);
    if (!exists) {
      window.state.familyBadges[uid].unshift({
        id: meta.id,
        kind,
        label: meta.label,
        relationshipId: relationshipId || '',
        earnedAtMs: nowMs(),
      });
    }
    const u = getUserSafe(uid);
    if (u) {
      u.badges = Array.isArray(u.badges) ? u.badges : [];
      if (!u.badges.includes(meta.label)) u.badges.push(meta.label);
    }
    if (!exists) {
      pushFamilyNotif({
        eventKey: `badge:${uid}:${meta.id}:${relationshipId}`,
        type: 'badge_earned',
        recipientId: uid,
        senderId: 'system',
        text: `Yeni rozet kazandın: ${meta.label}!`,
      });
    }
    return !exists;
  }

  /* ── Mutual Relationship Aura ──────────────────────────────────────────── */
  function recordMutualAura(uidA, uidB, delta) {
    ensureFamilyState();
    const amt = Math.max(0, Math.round(Number(delta) || 0));
    if (!uidA || !uidB || uidA === uidB || amt <= 0) return 0;
    const pk = pairKey(uidA, uidB);
    const stat = window.state.relationshipAuraStats[pk] || { pairKey: pk, users: [uidA, uidB].sort(), aToB: 0, bToA: 0, total: 0 };
    const [first] = stat.users;
    if (uidA === first) stat.aToB = (Number(stat.aToB) || 0) + amt;
    else stat.bToA = (Number(stat.bToA) || 0) + amt;
    stat.total = (Number(stat.aToB) || 0) + (Number(stat.bToA) || 0);
    stat.updatedAtMs = nowMs();
    window.state.relationshipAuraStats[pk] = stat;
    return stat.total;
  }

  function getMutualAura(uidA, uidB) {
    ensureFamilyState();
    if (!uidA || !uidB || uidA === uidB) return 0;
    const pk = pairKey(uidA, uidB);
    const stat = window.state.relationshipAuraStats[pk];
    let total = stat ? (Number(stat.total) || ((Number(stat.aToB) || 0) + (Number(stat.bToA) || 0))) : 0;
    // Also integrate existing DM aura bond score for backward compatibility
    const me = getMeSafe();
    if (me && (uidA === me.id || uidB === me.id) && window.state.dmAuraBonds) {
      const other = uidA === me.id ? uidB : uidA;
      const bond = Math.max(0, Math.round(Number(window.state.dmAuraBonds[other]) || 0));
      if (bond > total) total = bond;
    }
    return total;
  }

  function getMutualAuraRanking(uid) {
    ensureFamilyState();
    const me = uid ? getUserSafe(uid) : getMeSafe();
    if (!me) return [];
    const others = (window.state.users || []).filter(u => u && u.id !== me.id);
    return others
      .map(u => ({ user: u, mutualAura: getMutualAura(me.id, u.id) }))
      .sort((a, b) => b.mutualAura - a.mutualAura);
  }

  /* ── Active Relationship Lookups ───────────────────────────────────────── */
  function getActiveRelationshipForUser(uid) {
    ensureFamilyState();
    return window.state.familyRelationships.find(r =>
      r && ['promised', 'engaged', 'married'].includes(r.status) && Array.isArray(r.users) && r.users.includes(uid)
    ) || null;
  }

  function getPartnerId(rel, uid) {
    if (!rel || !Array.isArray(rel.users)) return '';
    return rel.users.find(id => id !== uid) || '';
  }

  function getUserRings(uid, includeHiddenForMe = true) {
    ensureFamilyState();
    const me = getMeSafe();
    const isMeVip = me && me.id === uid && isUserVip(me);
    const hidden = (isMeVip && !includeHiddenForMe) ? (window.state.vipHiddenFamily.ringIds || []) : [];
    return window.state.userRings.filter(r => r && r.ownerId === uid && !hidden.includes(r.id));
  }

  function getAvailableMarriageRings(uid) {
    return getUserRings(uid, true).filter(r =>
      r.status === 'available' && !r.isDivorceRing && !r.locked
    );
  }

  /* ── Ring Store Purchase (real balance deduction + ledger) ─────────────── */
  function buyMarriageRing(ringDefId) {
    ensureFamilyState();
    const me = getMeSafe();
    if (!me) return { ok: false, reason: 'no_user' };
    const def = getRingCatalog().find(r => r.id === ringDefId);
    if (!def) { toast('Yüzük bulunamadı.'); return { ok: false, reason: 'not_found' }; }
    if ((Number(me.orbs) || 0) < def.cost) {
      toast(`⚠️ Yetersiz Loby Gold (${def.cost.toLocaleString('tr-TR')} gerekli).`);
      return { ok: false, reason: 'insufficient_gold' };
    }
    const txId = 'rtx_' + nowMs() + '_' + Math.random().toString(36).slice(2, 6);
    const ringInstId = 'ur_' + nowMs() + '_' + Math.random().toString(36).slice(2, 6);
    me.orbs -= def.cost;
    const tx = {
      id: txId,
      buyerId: me.id,
      ringDefId: def.id,
      ringInstanceId: ringInstId,
      ringName: def.name,
      costGold: def.cost,
      createdAtMs: nowMs(),
    };
    window.state.ringTransactions.unshift(tx);
    window.state.userRings.unshift({
      id: ringInstId,
      ringDefId: def.id,
      name: def.name,
      icon: def.icon || '💍',
      tier: def.tier || 'Özel',
      ownerId: me.id,
      originalBuyerId: me.id,
      purchaseTxId: txId,
      ownershipType: 'purchased',
      status: 'available', // available | reserved | paired_married | divorce_locked
      isDivorceRing: false,
      locked: false,
      relationshipId: '',
      transferHistory: [{ action: 'purchased', by: me.id, atMs: nowMs(), txId }],
      createdAtMs: nowMs(),
    });
    if (typeof window.addTx === 'function') {
      window.addTx(`Evlilik Yüzüğü: ${def.name}`, -def.cost, 'spend');
    }
    saveSafe();
    rerender();
    toast(`💍 ${def.name} envanterine eklendi!`);
    return { ok: true, ringInstanceId: ringInstId, txId };
  }

  /* ── Proposals: Promise (4000) & Marriage (5000 + Ring) ────────────────── */
  function sendPromiseProposal(targetUid) {
    ensureFamilyState();
    const me = getMeSafe();
    const target = getUserSafe(targetUid);
    if (!me || !target) return { ok: false, reason: 'invalid_user' };
    if (target.id === me.id) { toast('⛔ Kendine söz teklifi gönderemezsin.'); return { ok: false, reason: 'self_proposal' }; }
    const myRel = getActiveRelationshipForUser(me.id);
    if (myRel) { toast('⛔ Zaten aktif bir ilişkin bulunuyor.'); return { ok: false, reason: 'already_in_relationship' }; }
    if (getActiveRelationshipForUser(target.id)) { toast('⛔ Bu kullanıcının zaten aktif bir ilişkisi var.'); return { ok: false, reason: 'target_busy' }; }
    const mutual = getMutualAura(me.id, target.id);
    if (mutual < PROMISE_AURA_THRESHOLD) {
      toast(`✨ Söz teklifi için en az ${PROMISE_AURA_THRESHOLD.toLocaleString('tr-TR')} karşılıklı Aura gerekli (Mevcut: ${mutual.toLocaleString('tr-TR')}).`);
      return { ok: false, reason: 'insufficient_aura' };
    }
    const dup = window.state.familyProposals.some(p =>
      p && p.status === 'pending' && p.type === 'promise'
      && p.fromUserId === me.id && p.toUserId === target.id
    );
    if (dup) { toast('📨 Zaten bekleyen bir söz teklifin var.'); return { ok: false, reason: 'duplicate' }; }
    const prop = {
      id: 'fp_' + nowMs() + '_' + Math.random().toString(36).slice(2, 6),
      type: 'promise',
      fromUserId: me.id,
      toUserId: target.id,
      mutualAuraAtProposal: mutual,
      ringInstanceId: '',
      status: 'pending',
      createdAtMs: nowMs(),
      respondedAtMs: 0,
    };
    window.state.familyProposals.unshift(prop);
    pushFamilyNotif({
      eventKey: `prop:${prop.id}`,
      type: 'promise_proposal',
      recipientId: target.id,
      senderId: me.id,
      text: `${me.name} sana söz teklifi gönderdi.`,
    });
    saveSafe();
    rerender();
    toast(`💌 ${target.name} kişisine söz teklifi gönderildi!`);
    return { ok: true, proposalId: prop.id };
  }

  function respondPromiseProposal(proposalId, accept) {
    ensureFamilyState();
    const prop = window.state.familyProposals.find(p => p && p.id === proposalId && p.type === 'promise');
    if (!prop || prop.status !== 'pending') return { ok: false, reason: 'not_pending' };
    const fromU = getUserSafe(prop.fromUserId);
    const toU = getUserSafe(prop.toUserId);
    prop.respondedAtMs = nowMs();
    if (!accept) {
      prop.status = 'rejected';
      pushFamilyNotif({
        eventKey: `prop_rej:${prop.id}`,
        type: 'promise_rejected',
        recipientId: prop.fromUserId,
        senderId: prop.toUserId,
        text: `${toU?.name || 'Kullanıcı'} söz teklifini reddetti.`,
      });
      saveSafe();
      rerender();
      toast('Söz teklifi reddedildi.');
      return { ok: true, status: 'rejected' };
    }
    if (getActiveRelationshipForUser(prop.fromUserId) || getActiveRelationshipForUser(prop.toUserId)) {
      prop.status = 'cancelled';
      saveSafe();
      rerender();
      toast('⛔ Taraflardan birinin zaten aktif bir ilişkisi var.');
      return { ok: false, reason: 'already_in_relationship' };
    }
    prop.status = 'accepted';
    const relId = 'rel_' + nowMs() + '_' + Math.random().toString(36).slice(2, 6);
    const rel = {
      id: relId,
      users: [prop.fromUserId, prop.toUserId].sort(),
      status: 'promised',
      promisedAtMs: nowMs(),
      engagedAtMs: 0,
      engagementApprovals: [],
      marriedAtMs: 0,
      ringInstanceId: '',
      ringDefId: '',
      ringName: '',
      ringIcon: '',
      createdAtMs: nowMs(),
      updatedAtMs: nowMs(),
    };
    window.state.familyRelationships.unshift(rel);
    awardFamilyBadge(prop.fromUserId, 'promised', relId);
    awardFamilyBadge(prop.toUserId, 'promised', relId);
    pushFamilyNotif({
      eventKey: `prop_acc:${prop.id}`,
      type: 'promise_accepted',
      recipientId: prop.fromUserId,
      senderId: prop.toUserId,
      text: `${toU?.name || 'Kullanıcı'} söz teklifini kabul etti! Artık sözlüsünüz.`,
    });
    saveSafe();
    rerender();
    toast(`💗 Tebrikler! ${fromU?.name || 'Partner'} ile sözlü oldunuz!`);
    return { ok: true, status: 'accepted', relationshipId: relId };
  }

  /* ── Engagement (Dual Approval required) ───────────────────────────────── */
  function confirmEngagement(relId, actorUid) {
    ensureFamilyState();
    const me = actorUid ? getUserSafe(actorUid) : getMeSafe();
    const rel = window.state.familyRelationships.find(r => r && r.id === relId);
    if (!me || !rel || rel.status !== 'promised') return { ok: false, reason: 'invalid_stage' };
    if (!rel.users.includes(me.id)) return { ok: false, reason: 'unauthorized' };
    rel.engagementApprovals = Array.isArray(rel.engagementApprovals) ? rel.engagementApprovals : [];
    if (!rel.engagementApprovals.includes(me.id)) {
      rel.engagementApprovals.push(me.id);
    }
    const partnerId = getPartnerId(rel, me.id);
    if (rel.engagementApprovals.length >= 2) {
      rel.status = 'engaged';
      rel.engagedAtMs = nowMs();
      rel.updatedAtMs = nowMs();
      awardFamilyBadge(rel.users[0], 'engaged', rel.id);
      awardFamilyBadge(rel.users[1], 'engaged', rel.id);
      window.state.coupleAchievements.unshift({
        id: 'ca_' + nowMs(),
        relationshipId: rel.id,
        title: 'Nişan Resmiyet Kazandı',
        desc: 'İki tarafın onayıyla nişanlı aşamasına geçildi.',
        earnedAtMs: nowMs(),
      });
      pushFamilyNotif({
        eventKey: `eng_done:${rel.id}`,
        type: 'engagement_confirmed',
        recipientId: partnerId,
        senderId: me.id,
        text: 'İki tarafın onayı tamamlandı! Artık nişanlısınız.',
      });
      saveSafe();
      rerender();
      toast('💎 Nişan iki tarafça onaylandı! Artık nişanlısınız.');
      return { ok: true, status: 'engaged' };
    }
    pushFamilyNotif({
      eventKey: `eng_req:${rel.id}:${me.id}`,
      type: 'engagement_approval',
      recipientId: partnerId,
      senderId: me.id,
      text: `${me.name} nişan aşamasını onayladı. Senin onayın bekleniyor.`,
    });
    saveSafe();
    rerender();
    toast('💎 Nişan onayın kaydedildi. Partnerinin onayı bekleniyor.');
    return { ok: true, status: 'awaiting_partner' };
  }

  /* ── Marriage Proposal (5000 Aura + Owned Available Ring) ──────────────── */
  function sendMarriageProposal(targetUid, ringInstanceId) {
    ensureFamilyState();
    const me = getMeSafe();
    const target = getUserSafe(targetUid);
    if (!me || !target) return { ok: false, reason: 'invalid_user' };
    if (target.id === me.id) { toast('⛔ Kendine evlilik teklifi gönderemezsin.'); return { ok: false, reason: 'self_proposal' }; }
    const myRel = getActiveRelationshipForUser(me.id);
    if (myRel && myRel.status === 'married') { toast('⛔ Zaten evlisin.'); return { ok: false, reason: 'already_married' }; }
    const tRel = getActiveRelationshipForUser(target.id);
    if (tRel && tRel.status === 'married') { toast('⛔ Bu kullanıcı zaten evli.'); return { ok: false, reason: 'target_married' }; }
    const mutual = getMutualAura(me.id, target.id);
    if (mutual < MARRIAGE_AURA_THRESHOLD) {
      toast(`💍 Evlilik teklifi için en az ${MARRIAGE_AURA_THRESHOLD.toLocaleString('tr-TR')} karşılıklı Aura gerekli (Mevcut: ${mutual.toLocaleString('tr-TR')}).`);
      return { ok: false, reason: 'insufficient_aura' };
    }
    const ring = window.state.userRings.find(r => r && r.id === ringInstanceId && r.ownerId === me.id);
    if (!ring) { toast('💍 Evlilik teklifi için mağazadan bir yüzük seçmelisin.'); return { ok: false, reason: 'ring_required' }; }
    if (ring.isDivorceRing || ring.locked || ring.status !== 'available') {
      toast('⛔ Bu yüzük kullanılamaz veya kilitli (Boşanma Yüzüğü / rezerve).');
      return { ok: false, reason: 'ring_locked' };
    }
    const dup = window.state.familyProposals.some(p =>
      p && p.status === 'pending' && p.type === 'marriage' && p.fromUserId === me.id && p.toUserId === target.id
    );
    if (dup) { toast('📨 Zaten bekleyen bir evlilik teklifin var.'); return { ok: false, reason: 'duplicate' }; }
    ring.status = 'reserved';
    const prop = {
      id: 'fm_' + nowMs() + '_' + Math.random().toString(36).slice(2, 6),
      type: 'marriage',
      fromUserId: me.id,
      toUserId: target.id,
      mutualAuraAtProposal: mutual,
      ringInstanceId: ring.id,
      ringDefId: ring.ringDefId,
      ringName: ring.name,
      ringIcon: ring.icon || '💍',
      status: 'pending',
      createdAtMs: nowMs(),
      respondedAtMs: 0,
    };
    window.state.familyProposals.unshift(prop);
    pushFamilyNotif({
      eventKey: `mprop:${prop.id}`,
      type: 'marriage_proposal',
      recipientId: target.id,
      senderId: me.id,
      text: `${me.name} sana ${ring.name} ile evlilik teklifi gönderdi!`,
    });
    saveSafe();
    rerender();
    toast(`💍 ${target.name} kişisine ${ring.name} ile evlilik teklifi gönderildi!`);
    return { ok: true, proposalId: prop.id };
  }

  function respondMarriageProposal(proposalId, accept) {
    ensureFamilyState();
    const prop = window.state.familyProposals.find(p => p && p.id === proposalId && p.type === 'marriage');
    if (!prop || prop.status !== 'pending') return { ok: false, reason: 'not_pending' };
    const senderRing = window.state.userRings.find(r => r && r.id === prop.ringInstanceId);
    const toU = getUserSafe(prop.toUserId);
    prop.respondedAtMs = nowMs();

    if (!accept) {
      prop.status = 'rejected';
      // Refund ring back to sender for reuse
      if (senderRing && senderRing.status === 'reserved') {
        senderRing.status = 'available';
        senderRing.transferHistory.push({ action: 'proposal_rejected_refund', by: prop.toUserId, atMs: nowMs() });
      }
      pushFamilyNotif({
        eventKey: `mprop_rej:${prop.id}`,
        type: 'marriage_rejected',
        recipientId: prop.fromUserId,
        senderId: prop.toUserId,
        text: `${toU?.name || 'Kullanıcı'} evlilik teklifini reddetti. Yüzüğün envanterine iade edildi.`,
      });
      saveSafe();
      rerender();
      toast('Evlilik teklifi reddedildi. Yüzük gönderene iade edildi.');
      return { ok: true, status: 'rejected' };
    }

    const fromRel = getActiveRelationshipForUser(prop.fromUserId);
    const toRel = getActiveRelationshipForUser(prop.toUserId);
    if ((fromRel && fromRel.status === 'married') || (toRel && toRel.status === 'married')) {
      prop.status = 'cancelled';
      if (senderRing && senderRing.status === 'reserved') senderRing.status = 'available';
      saveSafe();
      rerender();
      toast('⛔ Taraflardan biri zaten evli.');
      return { ok: false, reason: 'already_married' };
    }

    // Reuse existing promised/engaged relationship between same pair or create new
    let rel = window.state.familyRelationships.find(r =>
      r && ['promised', 'engaged'].includes(r.status)
      && r.users.includes(prop.fromUserId) && r.users.includes(prop.toUserId)
    );
    if (!rel) {
      rel = {
        id: 'rel_' + nowMs() + '_' + Math.random().toString(36).slice(2, 6),
        users: [prop.fromUserId, prop.toUserId].sort(),
        status: 'married',
        promisedAtMs: 0,
        engagedAtMs: 0,
        engagementApprovals: [],
        createdAtMs: nowMs(),
      };
      window.state.familyRelationships.unshift(rel);
    }
    rel.status = 'married';
    rel.marriedAtMs = nowMs();
    rel.updatedAtMs = nowMs();
    rel.ringInstanceId = senderRing ? senderRing.id : prop.ringInstanceId;
    rel.ringDefId = prop.ringDefId;
    rel.ringName = prop.ringName;
    rel.ringIcon = prop.ringIcon || '💍';
    prop.status = 'accepted';

    // Single-purchase paired ring ownership — NO second purchase transaction!
    if (senderRing) {
      senderRing.status = 'paired_married';
      senderRing.relationshipId = rel.id;
      senderRing.pairedWithUserId = prop.toUserId;
      senderRing.transferHistory.push({ action: 'married_paired', with: prop.toUserId, atMs: nowMs(), relationshipId: rel.id });

      const pairedCopyId = 'ur_pair_' + rel.id;
      if (!window.state.userRings.some(r => r && r.id === pairedCopyId)) {
        window.state.userRings.unshift({
          id: pairedCopyId,
          ringDefId: senderRing.ringDefId,
          name: senderRing.name,
          icon: senderRing.icon || '💍',
          tier: senderRing.tier || 'Özel',
          ownerId: prop.toUserId,
          originalBuyerId: senderRing.originalBuyerId,
          purchaseTxId: senderRing.purchaseTxId, // links to ORIGINAL single purchase
          ownershipType: 'paired_gift',
          sourceRingId: senderRing.id,
          status: 'paired_married',
          isDivorceRing: false,
          locked: false,
          relationshipId: rel.id,
          pairedWithUserId: prop.fromUserId,
          charged: false,
          transferHistory: [{ action: 'paired_received', from: prop.fromUserId, atMs: nowMs(), relationshipId: rel.id }],
          createdAtMs: nowMs(),
        });
      }
    }

    awardFamilyBadge(prop.fromUserId, 'married', rel.id);
    awardFamilyBadge(prop.toUserId, 'married', rel.id);
    window.state.coupleAchievements.unshift({
      id: 'ca_' + nowMs(),
      relationshipId: rel.id,
      title: 'Evlilik Gerçekleşti',
      desc: `${prop.ringName} ile ömür boyu birliktelik başladı.`,
      earnedAtMs: nowMs(),
    });
    pushFamilyNotif({
      eventKey: `mprop_acc:${prop.id}`,
      type: 'marriage_accepted',
      recipientId: prop.fromUserId,
      senderId: prop.toUserId,
      text: `${toU?.name || 'Kullanıcı'} evlilik teklifini kabul etti! Tebrikler, artık evlisiniz.`,
    });
    saveSafe();
    rerender();
    toast(`💍 Tebrikler! Evlilik tamamlandı — ortak yüzüğünüz: ${prop.ringName}!`);
    return { ok: true, status: 'married', relationshipId: rel.id };
  }

  /* ── Divorce (immediate accept OR 7-day auto-divorce) ──────────────────── */
  function completeDivorceInternal(req, mode) {
    if (!req || req.status === 'completed') return { ok: false, reason: 'already_completed' };
    const rel = window.state.familyRelationships.find(r => r && r.id === req.relationshipId);
    if (!rel || rel.status !== 'married') {
      req.status = 'completed';
      req.completedAtMs = nowMs();
      req.completionMode = mode || 'auto';
      return { ok: false, reason: 'not_married' };
    }

    const initiatorId = req.initiatorId;
    const otherSpouseId = req.recipientId;
    const completedAt = nowMs();

    // Transfer initiator's ring to the other spouse as permanently locked "Boşanma Yüzüğü"
    const initiatorRing = window.state.userRings.find(r =>
      r && r.relationshipId === rel.id && r.ownerId === initiatorId && !r.isDivorceRing
    );
    const otherRing = window.state.userRings.find(r =>
      r && r.relationshipId === rel.id && r.ownerId === otherSpouseId && !r.isDivorceRing
    );

    if (initiatorRing) {
      initiatorRing.ownerId = otherSpouseId;
      initiatorRing.isDivorceRing = true;
      initiatorRing.locked = true;
      initiatorRing.status = 'divorce_locked';
      initiatorRing.displayLabel = 'Boşanma Yüzüğü';
      initiatorRing.transferredAtMs = completedAt;
      initiatorRing.transferHistory.push({
        action: 'divorce_transfer_locked',
        from: initiatorId,
        to: otherSpouseId,
        atMs: completedAt,
        relationshipId: rel.id,
      });
    }
    if (otherRing) {
      otherRing.status = 'archived_divorced';
      otherRing.locked = true;
      otherRing.transferHistory.push({
        action: 'divorce_archived',
        atMs: completedAt,
        relationshipId: rel.id,
      });
    }

    rel.status = 'divorced';
    rel.divorcedAtMs = completedAt;
    rel.updatedAtMs = completedAt;
    req.status = 'completed';
    req.completedAtMs = completedAt;
    req.completionMode = mode;

    window.state.relationshipHistory.unshift({
      id: 'rh_' + completedAt + '_' + Math.random().toString(36).slice(2, 5),
      relationshipId: rel.id,
      users: [...rel.users],
      marriedAtMs: rel.marriedAtMs || 0,
      divorcedAtMs: completedAt,
      initiatorId,
      ringName: rel.ringName || '',
      ringIcon: rel.ringIcon || '💍',
      completionMode: mode,
      mutualAura: getMutualAura(rel.users[0], rel.users[1]),
    });

    const msgText = mode === 'auto_7d'
      ? '7 günlük süre dolduğu için otomatik boşanma tamamlandı.'
      : 'Boşanma teklifi kabul edildi ve evlilik sona erdi.';
    pushFamilyNotif({
      eventKey: `div_done:${req.id}:${initiatorId}`,
      type: mode === 'auto_7d' ? 'divorce_auto' : 'divorce_accepted',
      recipientId: initiatorId,
      senderId: 'system',
      text: msgText,
    });
    pushFamilyNotif({
      eventKey: `div_done:${req.id}:${otherSpouseId}`,
      type: mode === 'auto_7d' ? 'divorce_auto' : 'divorce_accepted',
      recipientId: otherSpouseId,
      senderId: 'system',
      text: `${msgText} Yüzük envanterinde "Boşanma Yüzüğü" olarak kaydedildi.`,
    });
    return { ok: true, status: 'completed', completionMode: mode };
  }

  function requestDivorce(relId, actorUid) {
    ensureFamilyState();
    const me = actorUid ? getUserSafe(actorUid) : getMeSafe();
    const rel = window.state.familyRelationships.find(r => r && r.id === relId && r.status === 'married');
    if (!me || !rel || !rel.users.includes(me.id)) return { ok: false, reason: 'invalid_marriage' };
    const existing = window.state.familyDivorceRequests.find(d => d && d.relationshipId === rel.id && d.status === 'pending');
    if (existing) { toast('Zaten bekleyen bir boşanma talebi var.'); return { ok: false, reason: 'duplicate' }; }
    const otherId = getPartnerId(rel, me.id);
    const createdAt = nowMs();
    const req = {
      id: 'fd_' + createdAt + '_' + Math.random().toString(36).slice(2, 6),
      relationshipId: rel.id,
      users: [...rel.users],
      initiatorId: me.id,
      recipientId: otherId,
      status: 'pending',
      recipientDeclined: false,
      createdAtMs: createdAt,
      scheduledDivorceAtMs: createdAt + AUTO_DIVORCE_MS,
      completedAtMs: 0,
      completionMode: '',
    };
    window.state.familyDivorceRequests.unshift(req);
    pushFamilyNotif({
      eventKey: `div_req:${req.id}`,
      type: 'divorce_proposal',
      recipientId: otherId,
      senderId: me.id,
      text: `${me.name} boşanma teklifi gönderdi. Kabul edersen hemen, aksi halde 7 gün sonra otomatik tamamlanır.`,
    });
    saveSafe();
    rerender();
    toast('⚠️ Boşanma talebi gönderildi. 7 gün içinde yanıtlanmazsa backend tarafından otomatik tamamlanır.');
    return { ok: true, requestId: req.id, scheduledDivorceAtMs: req.scheduledDivorceAtMs };
  }

  function respondDivorce(requestId, accept) {
    ensureFamilyState();
    const req = window.state.familyDivorceRequests.find(d => d && d.id === requestId && d.status === 'pending');
    if (!req) return { ok: false, reason: 'not_pending' };
    if (accept) {
      const res = completeDivorceInternal(req, 'accepted');
      saveSafe();
      rerender();
      toast('Boşanma tamamlandı.');
      return res;
    }
    // Rejecting MUST NOT stop or reset the 7-day countdown!
    req.recipientDeclined = true;
    req.declinedAtMs = nowMs();
    saveSafe();
    rerender();
    toast('Boşanma reddedildi ancak 7 günlük otomatik boşanma süresi durmaz.');
    return { ok: true, status: 'pending', countdownContinues: true };
  }

  function processExpiredDivorces(referenceNowMs) {
    ensureFamilyState();
    const t = Number(referenceNowMs) > 0 ? Number(referenceNowMs) : nowMs();
    let count = 0;
    for (const req of window.state.familyDivorceRequests) {
      if (req && req.status === 'pending' && Number(req.scheduledDivorceAtMs) <= t) {
        const res = completeDivorceInternal(req, 'auto_7d');
        if (res.ok) count++;
      }
    }
    if (count > 0) saveSafe();
    return count;
  }

  /* ── VIP History Management (non-destructive!) ─────────────────────────── */
  function toggleVipHideHistory(historyId) {
    ensureFamilyState();
    const me = getMeSafe();
    if (!isUserVip(me)) {
      toast('🔒 Geçmişimi Yönet özelliği yalnızca VIP üyelere özeldir.');
      return { ok: false, reason: 'not_vip' };
    }
    const arr = window.state.vipHiddenFamily.historyIds;
    const idx = arr.indexOf(historyId);
    if (idx >= 0) arr.splice(idx, 1);
    else arr.push(historyId);
    saveSafe();
    rerender();
    return { ok: true, hidden: idx < 0 };
  }

  function toggleVipHideRing(ringId) {
    ensureFamilyState();
    const me = getMeSafe();
    if (!isUserVip(me)) {
      toast('🔒 Bu özellik yalnızca VIP üyelere özeldir.');
      return { ok: false, reason: 'not_vip' };
    }
    const arr = window.state.vipHiddenFamily.ringIds;
    const idx = arr.indexOf(ringId);
    if (idx >= 0) arr.splice(idx, 1);
    else arr.push(ringId);
    saveSafe();
    rerender();
    return { ok: true, hidden: idx < 0 };
  }

  function hideDivorceTracePermanently(ringId, relationshipId = '') {
    ensureFamilyState();
    const me = getMeSafe();
    if (!isUserVip(me)) {
      toast('🔒 Boşanma yüzüklerini ve izlerini gizleme özelliği yalnızca VIP üyelere özeldir.');
      return { ok: false, reason: 'not_vip' };
    }
    const rArr = window.state.vipHiddenFamily.ringIds;
    if (ringId && !rArr.includes(ringId)) rArr.push(ringId);
    const hArr = window.state.vipHiddenFamily.historyIds;
    const relHist = (window.state.relationshipHistory || []).filter(h =>
      h && ((relationshipId && (h.relationshipId === relationshipId || h.id === relationshipId)) || (ringId && h.ringInstanceId === ringId))
    );
    relHist.forEach(h => {
      if (h.id && !hArr.includes(h.id)) hArr.push(h.id);
    });
    if (Array.isArray(window.state.giftHistory) && (ringId || relationshipId)) {
      window.state.giftHistory = window.state.giftHistory.filter(gh => {
        if (!gh) return false;
        if (ringId && gh.ringInstanceId === ringId) return false;
        if (relationshipId && gh.relationshipId === relationshipId && gh.kind === 'divorce') return false;
        return true;
      });
    }
    saveSafe();
    rerender();
    if (typeof window.renderApp === 'function') window.renderApp();
    toast('✅ Boşanma yüzüğü ve boşanma izleri profilinden kalıcı olarak gizlendi.');
    return { ok: true };
  }

  /* ── UI Actions & Renderers ────────────────────────────────────────────── */
  function openFamilyHub(tab) {
    ensureFamilyState();
    window.ui.familyTab = tab || window.ui.familyTab || 'overview';
    window.openModal('family_hub');
  }

  function setFamilyTab(tab) {
    window.ui.familyTab = tab;
    if (typeof window.renderOverlays === 'function') window.renderOverlays();
  }

  function openMarriageProposalSheet(targetUid) {
    window.openModal('family_marry_select', targetUid);
  }

  function renderActiveRelationshipSummaryHtml(uid) {
    ensureFamilyState();
    const rel = getActiveRelationshipForUser(uid);
    if (!rel) return '';
    const partner = getUserSafe(getPartnerId(rel, uid));
    const partnerName = partner?.name || 'Kullanıcı';
    const stageMeta = rel.status === 'married'
      ? { label: 'Evli', kind: 'married', color: '#fde047', bg: 'rgba(245,158,11,0.16)', border: 'rgba(251,191,36,0.55)' }
      : rel.status === 'engaged'
        ? { label: 'Nişanlı', kind: 'engaged', color: '#7dd3fc', bg: 'rgba(56,189,248,0.16)', border: 'rgba(125,211,252,0.55)' }
        : { label: 'Sözlü', kind: 'promised', color: '#fda4af', bg: 'rgba(244,63,94,0.16)', border: 'rgba(251,113,133,0.55)' };
    return `
      <div class="list-card" role="button" tabindex="0" onclick="${partner ? `window.openUserProfileModal('${escAttr(partner.id)}')` : ''}" style="cursor:${partner ? 'pointer' : 'default'};padding:10px 12px;border:1px solid ${stageMeta.border};background:${stageMeta.bg};gap:10px;">
        ${renderFamilyBadgeSvg(stageMeta.kind, 32)}
        <div style="flex:1;min-width:0;">
          <div style="font-size:12px;font-weight:800;color:${stageMeta.color};">${stageMeta.label} • ${esc(partnerName)}</div>
          <div style="font-size:10.5px;color:#e2e8f0;">
            ${rel.status === 'married' && rel.ringName ? `${esc(rel.ringIcon || '💍')} ${esc(rel.ringName)} • ` : ''}
            Karşılıklı Aura: ✨ ${getMutualAura(rel.users[0], rel.users[1]).toLocaleString('tr-TR')}
            ${rel.marriedAtMs ? ` • ${formatDateTR(rel.marriedAtMs)}` : ''}
          </div>
        </div>
        ${partner ? window.renderUserAvatar(partner, 34, true) : ''}
      </div>`;
  }

  function renderFamilyScreen() {
    ensureFamilyState();
    const me = getMeSafe();
    if (!me) return '';
    const tab = window.ui.familyTab || 'overview';
    const rel = getActiveRelationshipForUser(me.id);
    const partner = rel ? getUserSafe(getPartnerId(rel, me.id)) : null;
    const pendingDiv = rel ? window.state.familyDivorceRequests.find(d => d && d.relationshipId === rel.id && d.status === 'pending') : null;
    const incomingProps = window.state.familyProposals.filter(p => p && p.toUserId === me.id && p.status === 'pending');
    const outgoingProps = window.state.familyProposals.filter(p => p && p.fromUserId === me.id && p.status === 'pending');
    const ranking = getMutualAuraRanking(me.id);
    const closeFriends = (window.state.closeFriends || []).map(id => getUserSafe(id)).filter(Boolean);
    const myRings = getUserRings(me.id, true);
    const isVip = isUserVip(me);
    const hiddenHist = isVip ? (window.state.vipHiddenFamily.historyIds || []) : [];
    const hiddenRings = isVip ? (window.state.vipHiddenFamily.ringIds || []) : [];
    const myHistory = window.state.relationshipHistory.filter(h => h && Array.isArray(h.users) && h.users.includes(me.id));
    const visibleHistory = myHistory.filter(h => !hiddenHist.includes(h.id));
    const myBadges = (window.state.familyBadges[me.id] || []);
    const catalog = getRingCatalog();

    return `
      <div style="display:flex;flex-direction:column;height:100%;overflow:hidden;">
        <div class="sheet-header" style="margin:0;padding:12px 14px 8px;flex-shrink:0;border-bottom:1px solid var(--border-subtle);background:rgba(9,13,31,0.96);">
          <button type="button" class="icon-btn" aria-label="Geri" onclick="window.closeModal()">←</button>
          <div class="sheet-title" style="flex:1;margin-left:8px;color:#fda4af;">👨‍👩‍👧 Ailem</div>
          <span class="badge-pill amber" style="font-size:10.5px;">${(me.orbs || 0).toLocaleString('tr-TR')} Gold</span>
        </div>

        <div class="pill-tabs" style="padding:8px 12px 4px;margin:0;flex-shrink:0;overflow-x:auto;">
          <button type="button" class="pill-tab ${tab === 'overview' ? 'active' : ''}" onclick="window.setFamilyTab('overview')">Genel</button>
          <button type="button" class="pill-tab ${tab === 'proposals' ? 'active' : ''}" onclick="window.setFamilyTab('proposals')">Teklifler${incomingProps.length ? ` (${incomingProps.length})` : ''}</button>
          <button type="button" class="pill-tab ${tab === 'rings' ? 'active' : ''}" onclick="window.setFamilyTab('rings')">Yüzükler (${myRings.length})</button>
          <button type="button" class="pill-tab ${tab === 'history' ? 'active' : ''}" onclick="window.setFamilyTab('history')">Geçmiş</button>
          <button type="button" class="pill-tab ${tab === 'vip' ? 'active' : ''}" onclick="window.setFamilyTab('vip')">VIP</button>
        </div>

        <div style="flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:12px 14px 28px;display:flex;flex-direction:column;gap:12px;">
          ${tab === 'overview' ? `
            ${window.GROWTH && typeof window.GROWTH.renderWeeklyCouplesRankingHtml === 'function' ? window.GROWTH.renderWeeklyCouplesRankingHtml() : ''}
            ${rel ? `
              <div class="fam-hero-card fam-stage-${rel.status}">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                  <div style="display:flex;align-items:center;gap:8px;">
                    ${renderFamilyBadgeSvg(rel.status, 36)}
                    <div>
                      <div style="font-size:15px;font-weight:800;color:#fff;">${rel.status === 'married' ? 'Eşim' : rel.status === 'engaged' ? 'Nişanlım' : 'Sözlüm'}</div>
                      <div style="font-size:11px;color:#e2e8f0;">Ortak Aura: ✨ ${getMutualAura(rel.users[0], rel.users[1]).toLocaleString('tr-TR')}</div>
                    </div>
                  </div>
                  ${rel.marriedAtMs ? `<span class="badge-pill amber" style="font-size:10px;">${formatDateTR(rel.marriedAtMs)}</span>` : ''}
                </div>
                <div style="display:flex;align-items:center;justify-content:center;gap:14px;padding:8px 0;">
                  <div style="display:flex;flex-direction:column;align-items:center;gap:4px;">${window.renderUserAvatar(me, 52, true)}<span style="font-size:11px;font-weight:700;color:#fff;">${esc(me.name)}</span></div>
                  <div style="font-size:20px;">${rel.status === 'married' ? (rel.ringIcon || '💍') : rel.status === 'engaged' ? '💎' : '💗'}</div>
                  <div style="display:flex;flex-direction:column;align-items:center;gap:4px;cursor:pointer;" onclick="${partner ? `window.openUserProfileModal('${escAttr(partner.id)}')` : ''}">${partner ? window.renderUserAvatar(partner, 52, true) : ''}<span style="font-size:11px;font-weight:700;color:#fff;">${esc(partner?.name || 'Partner')}</span></div>
                </div>
                ${rel.status === 'married' && rel.ringName ? `<div style="text-align:center;font-size:11.5px;color:#fde68a;font-weight:700;">Ortak Evlilik Yüzüğü: ${esc(rel.ringIcon || '💍')} ${esc(rel.ringName)}</div>` : ''}
                ${rel.status === 'promised' ? `
                  <button type="button" class="btn-primary" style="width:100%;padding:10px;" onclick="window.FAMILY.confirmEngagement('${escAttr(rel.id)}')">
                    💎 ${(rel.engagementApprovals || []).includes(me.id) ? 'Nişan Onaylandı (Partner Bekleniyor)' : 'Nişanı Onayla'}
                  </button>` : ''}
                ${rel.status === 'married' && !pendingDiv ? `
                  <button type="button" class="btn-danger" style="width:100%;padding:9px;font-size:12px;" onclick="window.openModal('family_divorce_confirm','${escAttr(rel.id)}')">Boşanma Teklifi Gönder</button>` : ''}
                ${pendingDiv ? `
                  <div style="background:rgba(244,63,94,0.14);border:1px solid rgba(244,63,94,0.5);border-radius:12px;padding:10px;display:flex;flex-direction:column;gap:6px;">
                    <div style="font-size:12px;font-weight:800;color:#fecdd3;">⚠️ Boşanma Süreci Başladı</div>
                    <div style="font-size:11px;color:#e2e8f0;">Otomatik boşanmaya kalan: <b>${formatRemainingTR(pendingDiv.scheduledDivorceAtMs)}</b></div>
                    <div style="font-size:10px;color:#cbd5e1;">Bu süre sunucu tarafından takip edilir; reddetmek sayacı durdurmaz.</div>
                    ${pendingDiv.recipientId === me.id ? `
                      <div class="grid-2" style="gap:8px;">
                        <button type="button" class="btn-danger" style="padding:8px;font-size:11.5px;" onclick="window.FAMILY.respondDivorce('${escAttr(pendingDiv.id)}', true)">Kabul Et</button>
                        <button type="button" class="btn-secondary" style="padding:8px;font-size:11.5px;" onclick="window.FAMILY.respondDivorce('${escAttr(pendingDiv.id)}', false)">Reddet</button>
                      </div>` : ''}
                  </div>` : ''}
              </div>
            ` : `<div class="list-card" style="padding:12px;"><span style="font-size:12px;color:var(--text-secondary);">Aktif sözlü, nişanlı veya eş durumun yok. Karşılıklı Aura ile teklif gönderebilirsin.</span></div>`}

            <div style="font-size:12.5px;font-weight:800;color:#fff;">🏅 İlişki Rozetlerim (${myBadges.length})</div>
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;">
              ${['promised', 'engaged', 'married'].map(kind => {
                const earned = myBadges.some(b => b.kind === kind);
                const lbl = kind === 'promised' ? 'Sözlü' : kind === 'engaged' ? 'Nişanlı' : 'Evli';
                return `<div class="list-card" style="flex-direction:column;align-items:center;padding:10px 6px;gap:4px;opacity:${earned ? '1' : '0.42'};">
                  ${renderFamilyBadgeSvg(kind, 32)}
                  <span style="font-size:10.5px;font-weight:800;color:${earned ? '#fde68a' : '#94a3b8'};">${lbl}</span>
                </div>`;
              }).join('')}
            </div>

            <div style="font-size:12.5px;font-weight:800;color:#fff;">💚 Yakın Arkadaşlarım (${closeFriends.length})</div>
            ${closeFriends.length ? closeFriends.map(u => `
              <div class="list-card" style="padding:9px 11px;">
                <div class="list-card-left" style="cursor:pointer;" onclick="window.openUserProfileModal('${escAttr(u.id)}')">
                  ${window.renderUserAvatar(u, 38, true)}
                  <div><div class="list-card-title" style="font-size:12.5px;">${esc(u.name)}</div><div class="list-card-sub" style="font-size:10.5px;">Karşılıklı Aura: ✨ ${getMutualAura(me.id, u.id).toLocaleString('tr-TR')}</div></div>
                </div>
              </div>`).join('') : `<div class="list-card"><span style="font-size:11.5px;color:var(--text-secondary);">Henüz yakın arkadaşın yok.</span></div>`}

            <div style="font-size:12.5px;font-weight:800;color:#fff;">✨ En Yüksek Karşılıklı İlişki Aurası</div>
            ${ranking.slice(0, 10).map((item, idx) => {
              const canPromise = item.mutualAura >= PROMISE_AURA_THRESHOLD;
              const canMarry = item.mutualAura >= MARRIAGE_AURA_THRESHOLD;
              return `
              <div class="list-card" style="padding:9px 11px;gap:8px;">
                <div class="list-card-left" style="flex:1;min-width:0;cursor:pointer;" onclick="window.openUserProfileModal('${escAttr(item.user.id)}')">
                  <span style="font-size:11.5px;font-weight:800;color:#fde68a;min-width:22px;">#${idx + 1}</span>
                  ${window.renderUserAvatar(item.user, 38, true)}
                  <div style="min-width:0;">
                    <div class="list-card-title" style="font-size:12.5px;">${esc(item.user.name)}</div>
                    <div class="list-card-sub" style="font-size:10.5px;color:#fbbf24;">✨ ${item.mutualAura.toLocaleString('tr-TR')} karşılıklı Aura</div>
                  </div>
                </div>
                <div style="display:flex;gap:5px;flex-shrink:0;">
                  ${(!rel && canPromise) ? `<button type="button" class="btn-secondary" style="padding:5px 8px;font-size:10px;" onclick="window.FAMILY.sendPromiseProposal('${escAttr(item.user.id)}')">💗 Söz</button>` : ''}
                  ${((!rel || rel.status !== 'married') && canMarry) ? `<button type="button" class="btn-gold" style="padding:5px 8px;font-size:10px;" onclick="window.FAMILY.openMarriageProposalSheet('${escAttr(item.user.id)}')">💍 Evlen</button>` : ''}
                </div>
              </div>`;
            }).join('')}
          ` : tab === 'proposals' ? `
            <div style="font-size:12.5px;font-weight:800;color:#fff;">📥 Gelen Teklifler (${incomingProps.length})</div>
            ${incomingProps.length ? incomingProps.map(p => {
              const fu = getUserSafe(p.fromUserId);
              const isMarry = p.type === 'marriage';
              return `
              <div class="list-card" style="flex-direction:column;align-items:stretch;gap:8px;padding:11px;">
                <div class="list-card-left">
                  ${fu ? window.renderUserAvatar(fu, 40, true) : ''}
                  <div>
                    <div class="list-card-title" style="font-size:13px;">${esc(fu?.name || 'Kullanıcı')}</div>
                    <div class="list-card-sub" style="font-size:11px;">${isMarry ? `💍 ${esc(p.ringName || 'Yüzük')} ile Evlilik Teklifi` : '💗 Söz Teklifi'}</div>
                  </div>
                </div>
                <div class="grid-2" style="gap:8px;">
                  <button type="button" style="background:#10b981;color:#fff;border:none;border-radius:10px;padding:8px;font-size:12px;font-weight:800;cursor:pointer;" onclick="${isMarry ? `window.FAMILY.respondMarriageProposal('${escAttr(p.id)}', true)` : `window.FAMILY.respondPromiseProposal('${escAttr(p.id)}', true)`}">Kabul Et</button>
                  <button type="button" style="background:#ef4444;color:#fff;border:none;border-radius:10px;padding:8px;font-size:12px;font-weight:800;cursor:pointer;" onclick="${isMarry ? `window.FAMILY.respondMarriageProposal('${escAttr(p.id)}', false)` : `window.FAMILY.respondPromiseProposal('${escAttr(p.id)}', false)`}">Reddet</button>
                </div>
              </div>`;
            }).join('') : `<div class="list-card"><span style="font-size:12px;color:var(--text-secondary);">Gelen teklifin bulunmuyor.</span></div>`}

            <div style="font-size:12.5px;font-weight:800;color:#fff;margin-top:6px;">📤 Gönderilen Teklifler (${outgoingProps.length})</div>
            ${outgoingProps.length ? outgoingProps.map(p => {
              const tu = getUserSafe(p.toUserId);
              return `<div class="list-card" style="padding:10px 12px;"><div><div class="list-card-title" style="font-size:12.5px;">${esc(tu?.name || 'Kullanıcı')}</div><div class="list-card-sub" style="font-size:11px;">${p.type === 'marriage' ? `💍 ${esc(p.ringName || 'Yüzük')} • ` : '💗 Söz • '}Beklemede</div></div></div>`;
            }).join('') : `<div class="list-card"><span style="font-size:12px;color:var(--text-secondary);">Gönderdiğin bekleyen teklif yok.</span></div>`}
          ` : tab === 'rings' ? `
            <div style="font-size:12.5px;font-weight:800;color:#fff;">💍 Yüzüklerim (${myRings.length})</div>
            ${myRings.length ? myRings.map(r => {
              const isHidden = hiddenRings.includes(r.id);
              const badgeTxt = r.isDivorceRing ? 'Boşanma Yüzüğü (Kilitli)' : r.status === 'paired_married' ? 'Ortak Evlilik Yüzüğü' : r.status === 'reserved' ? 'Teklifte Rezerve' : 'Kullanıma Hazır';
              return `
              <div class="list-card" style="padding:10px 12px;gap:8px;opacity:${isHidden ? '0.55' : '1'};">
                <div class="list-card-left"><span style="font-size:24px;">${esc(r.icon || '💍')}</span><div><div class="list-card-title" style="font-size:12.5px;">${esc(r.displayLabel || r.name)}</div><div class="list-card-sub" style="font-size:10.5px;">${badgeTxt}</div></div></div>
                ${isVip && r.isDivorceRing ? `<button type="button" class="btn-secondary" style="padding:5px 8px;font-size:10px;" onclick="window.FAMILY.toggleVipHideRing('${escAttr(r.id)}')">${isHidden ? 'Göster' : 'Gizle'}</button>` : ''}
              </div>`;
            }).join('') : `<div class="list-card"><span style="font-size:12px;color:var(--text-secondary);">Envanterinde henüz yüzük yok.</span></div>`}

            <div style="font-size:12.5px;font-weight:800;color:#fff;margin-top:6px;">🛍️ Evlilik Yüzüğü Mağazası</div>
            <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;">
              ${catalog.map(r => `
                <div class="store-card" style="padding:10px;gap:5px;">
                  <div style="font-size:28px;">${esc(r.icon || '💍')}</div>
                  <div style="font-size:11.5px;font-weight:700;color:#fff;">${esc(r.name)}</div>
                  <div class="store-price-tag">${r.cost.toLocaleString('tr-TR')} Gold</div>
                  <button type="button" class="btn-gold" style="width:100%;padding:6px;font-size:11px;" onclick="window.FAMILY.buyMarriageRing('${escAttr(r.id)}')">Satın Al</button>
                </div>`).join('')}
            </div>
          ` : tab === 'history' ? `
            <div style="font-size:12.5px;font-weight:800;color:#fff;">📜 İlişki Geçmişim (${visibleHistory.length})</div>
            ${visibleHistory.length ? visibleHistory.map(h => {
              const exId = (h.users || []).find(id => id !== me.id);
              const ex = getUserSafe(exId);
              return `
              <div class="list-card" style="padding:10px 12px;">
                <div>
                  <div class="list-card-title" style="font-size:12.5px;">${esc(ex?.name || 'Kullanıcı')} • ${h.completionMode === 'auto_7d' ? 'Otomatik Boşanma (7 gün)' : 'Boşanma'}</div>
                  <div class="list-card-sub" style="font-size:10.5px;">${formatDateTR(h.marriedAtMs)} → ${formatDateTR(h.divorcedAtMs)} • ${esc(h.ringName || 'Yüzük')}</div>
                </div>
              </div>`;
            }).join('') : `<div class="list-card"><span style="font-size:12px;color:var(--text-secondary);">Görüntülenecek ilişki geçmişi yok.</span></div>`}

            <div style="font-size:12.5px;font-weight:800;color:#fff;margin-top:6px;">🏆 Ortak Başarımlar</div>
            ${window.state.coupleAchievements.length ? window.state.coupleAchievements.map(ca => `
              <div class="list-card" style="padding:9px 11px;"><div><div class="list-card-title" style="font-size:12px;">${esc(ca.title)}</div><div class="list-card-sub" style="font-size:10.5px;">${esc(ca.desc)} • ${formatDateTR(ca.earnedAtMs)}</div></div></div>`).join('') : `<div class="list-card"><span style="font-size:12px;color:var(--text-secondary);">Henüz ortak başarım yok.</span></div>`}
          ` : `
            <div style="font-size:12.5px;font-weight:800;color:#fde047;">👑 VIP Geçmişimi Yönet</div>
            ${isVip ? `
              <p style="font-size:11.5px;color:#cbd5e1;margin:0;">Eski evlilik ve boşanma yüzüklerini yalnızca kendi profil görünümünde gizleyebilirsin. Gerçek kayıtlar, satın alma ve diğer eşin geçmişi kesinlikle silinmez.</p>
              <div style="font-size:12px;font-weight:700;color:#fff;">Evlilik Geçmişi (${myHistory.length})</div>
              ${myHistory.length ? myHistory.map(h => {
                const isH = hiddenHist.includes(h.id);
                const ex = getUserSafe((h.users || []).find(id => id !== me.id));
                return `<div class="list-card" style="padding:9px 11px;"><span style="font-size:12px;">${esc(ex?.name || 'Kullanıcı')} • ${formatDateTR(h.divorcedAtMs)}</span><div style="display:flex;gap:5px;flex-shrink:0;"><button type="button" class="btn-secondary" style="padding:5px 9px;font-size:10.5px;" onclick="window.FAMILY.toggleVipHideHistory('${escAttr(h.id)}')">${isH ? 'Göster' : 'Gizle'}</button>${!isH ? `<button type="button" class="btn-danger" style="padding:5px 9px;font-size:10.5px;" onclick="window.FAMILY.hideDivorceTracePermanently('${escAttr(h.ringInstanceId || '')}','${escAttr(h.relationshipId || h.id || '')}')">Kalıcı Gizle</button>` : ''}</div></div>`;
              }).join('') : `<div class="list-card"><span style="font-size:12px;color:var(--text-secondary);">Kayıt yok.</span></div>`}
              ${(() => {
                const divorcedRings = getUserRings(me.id, true).filter(r => r && r.status === 'archived_divorced' && !hiddenRings.includes(r.id));
                return `
                  <div style="font-size:12px;font-weight:700;color:#fff;margin-top:6px;">Boşanma Yüzükleri (${divorcedRings.length})</div>
                  ${divorcedRings.length ? divorcedRings.map(r => `
                    <div class="list-card" style="padding:9px 11px;gap:8px;align-items:center;">
                      <span style="font-size:12px;flex:1;min-width:0;">${r.icon || '💍'} ${esc(r.name || 'Yüzük')} <span style="font-size:10.5px;color:var(--text-secondary);">(Boşanma)</span></span>
                      <button type="button" class="btn-danger" style="padding:5px 9px;font-size:10.5px;flex-shrink:0;" onclick="window.FAMILY.hideDivorceTracePermanently('${escAttr(r.id)}','${escAttr(r.relationshipId || '')}')">Kalıcı Gizle</button>
                    </div>`).join('') : `<div class="list-card"><span style="font-size:12px;color:var(--text-secondary);">Görünür boşanma yüzüğü yok.</span></div>`}`;
              })()}
            ` : `<div class="list-card" style="flex-direction:column;gap:8px;padding:12px;"><span style="font-size:12px;color:#fde68a;">Bu özellik yalnızca aktif VIP üyelere özeldir.</span><button type="button" class="btn-gold" style="width:100%;" onclick="window.closeAllModals();window.state.activeTab='store';window.state.storeTab='vip';window.renderApp();">VIP Üyelik Sayfasına Git</button></div>`}
          `}
        </div>
      </div>`;
  }

  window.FAMILY = {
    PROMISE_AURA_THRESHOLD,
    MARRIAGE_AURA_THRESHOLD,
    AUTO_DIVORCE_MS,
    ensureFamilyState,
    getRingCatalog,
    renderFamilyBadgeSvg,
    recordMutualAura,
    getMutualAura,
    getMutualAuraRanking,
    getActiveRelationshipForUser,
    getPartnerId,
    getUserRings,
    getAvailableMarriageRings,
    buyMarriageRing,
    sendPromiseProposal,
    respondPromiseProposal,
    confirmEngagement,
    sendMarriageProposal,
    respondMarriageProposal,
    requestDivorce,
    respondDivorce,
    processExpiredDivorces,
    toggleVipHideHistory,
    toggleVipHideRing,
    hideDivorceTracePermanently,
    openFamilyHub,
    setFamilyTab,
    openMarriageProposalSheet,
    renderActiveRelationshipSummaryHtml,
    renderFamilyScreen,
  };
  window.renderFamilyBadgeSvg = renderFamilyBadgeSvg;
  window.renderFamilyScreen = renderFamilyScreen;
})();
