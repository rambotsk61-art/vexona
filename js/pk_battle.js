/* LOBIYOGO — PK / AURA BATTLE System
 * - Independent center-mounted 2-side battle panel (unaffected by 8/10/12 seat count)
 * - Minimum 8 total seat capacity required to start (cannot shrink below 8 during active PK)
 * - 3-minute battle with 3X (min 1) -> 2X (min 2) -> 1X (min 3) multiplier
 * - Uses existing Aura & Gift systems (never creates a duplicate gift economy)
 * - Preserves BOTH winner and loser gifts + normal profile aura balances permanently
 * - Deduplicated unique txId protection against double-counting
 * - Multi-step owner start flow & red X early stop confirmation
 * - Server-ready state schema (room.pkBattle) for future real-time Firestore sync
 */
(function () {
  'use strict';

  const MIN_PK_SEATS = 8;
  const PK_DURATION_MS = 3 * 60 * 1000; // 180 seconds
  let _tickTimer = null;
  let _flyCounter = 0;

  function esc(s) {
    return typeof window.esc === 'function'
      ? window.esc(s)
      : String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function toast(msg) {
    if (typeof window.showToast === 'function') window.showToast(msg);
  }
  function getMe() {
    return typeof window.getMe === 'function' ? window.getMe() : null;
  }
  function getUser(id) {
    if (typeof window.getUser === 'function') return window.getUser(id);
    return (window.state?.users || []).find(u => u.id === id) || null;
  }
  function getRoom(roomId) {
    return (window.state?.rooms || []).find(r => r.id === roomId) || null;
  }
  function save() {
    if (typeof window.saveVexonaState === 'function') window.saveVexonaState();
  }
  function rerenderRoom() {
    if (typeof window.renderOverlays === 'function') window.renderOverlays();
  }
  function getRoomCapacity(room) {
    if (!room) return 0;
    return Math.max(Number(room.maxUsers) || 0, Array.isArray(room.seats) ? room.seats.length : 0);
  }
  function getUserLevel(u) {
    if (!u) return 1;
    if (typeof u.level === 'number' && u.level > 0) return u.level;
    const pop = Number(u.popularity) || 0;
    return Math.max(1, Math.floor(Math.sqrt(pop / 25)) + 1);
  }
  function renderAvatar(u, size) {
    if (typeof window.renderUserAvatar === 'function' && u) {
      return window.renderUserAvatar(u, size, false);
    }
    return `<div style="width:${size}px;height:${size}px;border-radius:50%;background:#1e293b;display:inline-flex;align-items:center;justify-content:center;font-size:${Math.round(size * 0.45)}px;">👤</div>`;
  }

  /* ── Multiplier & Time Helpers (Server-Ready Deterministic Logic) ──────── */
  function getRemainingSec(pk, nowMs = Date.now()) {
    if (!pk || pk.status !== 'active') return 0;
    return Math.max(0, Math.ceil((Number(pk.endsAtMs) - nowMs) / 1000));
  }

  function getMultiplierForRemaining(remSec) {
    if (remSec > 120) return 2;   // 3:00 → 2:01 left (2 katı)
    if (remSec > 60) return 1.5;  // 2:00 → 1:01 left (1,5 katı)
    return 1;                     // 1:00 → 0:00 left (normal)
  }

  function formatCountdown(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function getGiftSizePx(cost) {
    const c = Number(cost) || 0;
    if (c >= 250) return 32; // Expensive / special
    if (c >= 50) return 26;  // Medium
    return 20;               // Cheap
  }

  function makeTxId(prefix = 'pk') {
    const rand = Math.random().toString(36).slice(2, 8);
    return `${prefix}_${Date.now()}_${rand}`;
  }

  /* ── Sub-overlay Helper ─────────────────────────────────────────────────── */
  function closeOverlay(id) {
    if (typeof document === 'undefined') return;
    const el = document.getElementById(id);
    if (el) el.remove();
  }

  function openOverlay(id, html) {
    if (typeof document === 'undefined') return;
    closeOverlay(id);
    const wrap = document.createElement('div');
    wrap.id = id;
    wrap.className = 'pk-modal-overlay';
    wrap.onclick = (e) => { if (e.target === wrap) closeOverlay(id); };
    wrap.innerHTML = html;
    document.body.appendChild(wrap);
  }

  /* ── State Guards ───────────────────────────────────────────────────────── */
  function isReadyPk(room) {
    return Boolean(room && room.pkBattle && room.pkBattle.status === 'ready');
  }

  function isActivePk(room) {
    return Boolean(room && room.pkBattle && room.pkBattle.status === 'active');
  }

  function hasVisiblePk(room) {
    return Boolean(room && room.pkBattle && (room.pkBattle.status === 'ready' || room.pkBattle.status === 'active' || room.pkBattle.status === 'ended'));
  }

  function canShrinkSeats(room, targetCount) {
    if ((isActivePk(room) || isReadyPk(room)) && Number(targetCount) < MIN_PK_SEATS) {
      return { ok: false, reason: `Aktif PK sırasında koltuk sayısı ${MIN_PK_SEATS}'in altına düşürülemez.` };
    }
    return { ok: true };
  }

  /* ── PK Test Bots (3 bots auto-seeded for BR-9T3PGW) ────────────────────── */
  const TARGET_TEST_ROOM_CODE = 'BR-9T3PGW';
  const TEST_BOTS = [
    {
      id: 'bot_pk_test_1',
      profileId: 'VX-PKBOT1',
      name: 'PK Test Bot',
      username: '@pktestbot',
      bio: 'PK / Aura Battle test bot hesabı 1',
      gender: 'male',
      level: 7,
      popularity: 420,
      protection: 80,
      orbs: 10000,
    },
    {
      id: 'bot_pk_test_2',
      profileId: 'VX-PKBOT2',
      name: 'Arena Bot 2',
      username: '@arenabot2',
      bio: 'PK / Aura Battle test bot hesabı 2',
      gender: 'female',
      level: 9,
      popularity: 680,
      protection: 120,
      orbs: 10000,
    },
    {
      id: 'bot_pk_test_3',
      profileId: 'VX-PKBOT3',
      name: 'Star Bot 3',
      username: '@starbot3',
      bio: 'PK / Aura Battle test bot hesabı 3',
      gender: 'male',
      level: 6,
      popularity: 310,
      protection: 60,
      orbs: 10000,
    },
  ];
  const TEST_BOT_IDS = new Set(TEST_BOTS.map(b => b.id));

  function normCode(c) {
    return String(c || '').trim().toUpperCase();
  }

  function ensureTestBotUser(def) {
    window.state = window.state || {};
    if (!Array.isArray(window.state.users)) window.state.users = [];
    let bot = window.state.users.find(u => u && u.id === def.id);
    if (!bot) {
      bot = {
        ...def,
        giftsReceived: 0,
        giftCollection: {},
        isBot: true,
        online: true,
      };
      window.state.users.push(bot);
    }
    return bot;
  }

  function addTestBotToRoom(roomId, silent = false) {
    const room = getRoom(roomId);
    if (!room) return { ok: false, reason: 'Oda bulunamadı.' };
    if (!Array.isArray(room.seats)) room.seats = [];
    const added = [];
    const isTargetRoom = normCode(room.roomCode) === TARGET_TEST_ROOM_CODE;

    for (const def of TEST_BOTS) {
      const bot = ensureTestBotUser(def);
      if (room.seats.some(s => s && s.userId === bot.id)) continue;
      const emptyIdx = room.seats.findIndex(s => !s);
      if (emptyIdx < 0) break;
      room.seats[emptyIdx] = {
        userId: bot.id,
        micOn: false,
        muted: false,
        speaking: false,
        isBot: true,
      };
      added.push({ bot, seatIdx: emptyIdx });
      if (!isTargetRoom) break;
    }

    if (added.length) {
      if (Array.isArray(room.messages)) {
        const names = added.map(x => `${x.bot.name} (K${x.seatIdx + 1})`).join(', ');
        room.messages.push({
          id: 'bot_join_' + Date.now(),
          type: 'system',
          text: `🤖 PK test botları odaya oturdu: ${names}`,
        });
      }
      save();
      rerenderRoom();
      if (!silent) toast(`🤖 ${added.length} test botu odaya eklendi!`);
      return { ok: true, added, seatIdx: added[0].seatIdx, bot: added[0].bot };
    }

    const anySeated = room.seats.some(s => s && TEST_BOT_IDS.has(s.userId));
    if (anySeated) {
      if (!silent) toast('🤖 Test botları zaten bu odada koltuklarda oturuyor.');
      return { ok: true, alreadySeated: true };
    }
    if (!silent) toast('⚠️ Odada boş koltuk yok.');
    return { ok: false, reason: 'Boş koltuk yok.' };
  }

  function removeTestBotFromRoom(roomId) {
    const room = getRoom(roomId);
    if (!room || !Array.isArray(room.seats)) return false;
    let removed = false;
    for (let i = 0; i < room.seats.length; i++) {
      if (room.seats[i] && TEST_BOT_IDS.has(room.seats[i].userId)) {
        room.seats[i] = null;
        removed = true;
      }
    }
    if (removed) {
      save();
      rerenderRoom();
      toast('🤖 PK test botları odadan çıkarıldı.');
    }
    return removed;
  }

  /* ── Owner Start Flow (Self vs Opponent OR Match Any 2 Seated Users) ───── */
  let _pairLeftId = '';

  function openStartFlow(roomId, mode = 'self', pickStep = 1) {
    const room = getRoom(roomId);
    const me = getMe();
    if (!room || !me) return;
    if (room.ownerId !== me.id) {
      toast('⛔ PK savaşını yalnızca oda sahibi başlatabilir.');
      return;
    }
    if (isActivePk(room)) {
      toast('⚔️ Bu odada zaten aktif bir PK savaşı var.');
      return;
    }
    const cap = getRoomCapacity(room);
    if (cap < MIN_PK_SEATS) {
      openOverlay('pk-cap-warn', `
        <div class="pk-dialog-card">
          <div style="font-size:28px;">⚠️</div>
          <div style="font-size:14px;font-weight:800;color:#fde68a;line-height:1.4;">PK başlatmak için odanın toplam koltuk kapasitesi en az 8 olmalıdır.</div>
          <div style="font-size:12px;color:#94a3b8;">Mevcut oda kapasitesi: <b>${cap} koltuk</b>. (8, 10 veya 12 koltuklu odalarda başlatılabilir.)</div>
          <button type="button" class="btn-primary" style="width:100%;padding:10px;font-weight:800;" onclick="window.PK_BATTLE.closeOverlay('pk-cap-warn')">Tamam</button>
        </div>`);
      return;
    }

    // Auto-seat all 3 PK test bots specifically for BR-9T3PGW
    if (normCode(room.roomCode) === TARGET_TEST_ROOM_CODE) {
      addTestBotToRoom(room.id, true);
    }

    if (mode !== 'pair') _pairLeftId = '';

    // Seated users excluding owner
    const seatedOthers = [];
    const seen = new Set();
    for (const s of (room.seats || [])) {
      if (!s || !s.userId || s.userId === me.id || seen.has(s.userId)) continue;
      const u = getUser(s.userId);
      if (u) {
        seen.add(u.id);
        seatedOthers.push(u);
      }
    }

    const minNeeded = mode === 'pair' ? 2 : 1;
    if (seatedOthers.length < minNeeded) {
      openOverlay('pk-no-opp', `
        <div class="pk-dialog-card">
          <div style="font-size:28px;">💺</div>
          <div style="font-size:14px;font-weight:800;color:#fff;line-height:1.4;">${mode === 'pair' ? '2 kişi eşleştirmek için koltuklarda en az 2 farklı kullanıcı olmalı.' : 'Koltuklarda rakip olarak seçebileceğin başka bir kullanıcı yok.'}</div>
          <div style="font-size:11.5px;color:#94a3b8;">İzleyiciler rakip olarak seçilemez; önce kullanıcıların koltuğa oturması gerekir.</div>
          <div style="display:flex;gap:8px;width:100%;">
            <button type="button" class="btn-gold" style="flex:1;padding:10px;font-weight:800;font-size:12px;" onclick="window.PK_BATTLE.closeOverlay('pk-no-opp');window.PK_BATTLE.addTestBotToRoom('${esc(room.id)}');window.PK_BATTLE.openStartFlow('${esc(room.id)}','${mode}');">🤖 Test Botu Ekle</button>
            <button type="button" class="btn-secondary" style="padding:10px 14px;font-weight:800;" onclick="window.PK_BATTLE.closeOverlay('pk-no-opp')">Tamam</button>
          </div>
        </div>`);
      return;
    }

    const list = (mode === 'pair' && pickStep === 2)
      ? seatedOthers.filter(u => u.id !== _pairLeftId)
      : seatedOthers;
    const titleText = mode === 'pair'
      ? (pickStep === 1 ? '1. PK oyuncusunu seçin (Sol Taraf)' : '2. PK oyuncusunu seçin (Sağ Taraf)')
      : 'PK yapmak istediğiniz kullanıcıyı seçin';

    openOverlay('pk-select-opponent', `
      <div class="pk-dialog-card" style="max-height:84vh;display:flex;flex-direction:column;gap:8px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div style="font-size:13.5px;font-weight:800;color:#fff;text-align:left;">${titleText}</div>
          <button type="button" class="icon-btn" onclick="window.PK_BATTLE.closeOverlay('pk-select-opponent')">✕</button>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
          <button type="button" class="${mode === 'self' ? 'btn-primary' : 'btn-secondary'}" style="padding:7px 6px;font-size:11px;font-weight:800;" onclick="window.PK_BATTLE.openStartFlow('${esc(room.id)}','self',1)">Ben vs Rakip</button>
          <button type="button" class="${mode === 'pair' ? 'btn-primary' : 'btn-secondary'}" style="padding:7px 6px;font-size:11px;font-weight:800;" onclick="window.PK_BATTLE.openStartFlow('${esc(room.id)}','pair',1)">2 Kişiyi Eşleştir</button>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;overflow-y:auto;">
          ${list.map(u => {
            const clickFn = mode === 'pair'
              ? (pickStep === 1
                ? `window.PK_BATTLE.selectPairLeft('${esc(room.id)}','${esc(u.id)}')`
                : `window.PK_BATTLE.confirmOpponent('${esc(room.id)}','${esc(u.id)}','pair')`)
              : `window.PK_BATTLE.confirmOpponent('${esc(room.id)}','${esc(u.id)}','self')`;
            return `
            <button type="button" class="pk-opp-row" onclick="${clickFn}">
              ${renderAvatar(u, 40)}
              <div style="flex:1;text-align:left;min-width:0;">
                <div style="font-size:13px;font-weight:800;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(u.name)}</div>
                <div style="font-size:10.5px;color:#94a3b8;">Sv. ${getUserLevel(u)} • Aura: ${(Number(u.popularity) || 0).toLocaleString('tr-TR')}</div>
              </div>
              <span class="btn-gold" style="padding:5px 10px;font-size:11px;font-weight:800;border-radius:8px;">Seç</span>
            </button>`;
          }).join('')}
        </div>
      </div>`);
  }

  function selectPairLeft(roomId, leftUserId) {
    _pairLeftId = leftUserId;
    openStartFlow(roomId, 'pair', 2);
  }

  function confirmOpponent(roomId, rightUserId, mode = 'self') {
    const room = getRoom(roomId);
    const me = getMe();
    const isPair = mode === 'pair' && _pairLeftId;
    const leftId = isPair ? _pairLeftId : (me ? me.id : '');
    const leftU = getUser(leftId);
    const rightU = getUser(rightUserId);
    if (!room || !me || !leftU || !rightU || leftU.id === rightU.id) return;
    closeOverlay('pk-select-opponent');
    openOverlay('pk-confirm-opponent', `
      <div class="pk-dialog-card">
        <div style="display:flex;justify-content:center;align-items:center;gap:10px;">
          ${isPair ? `${renderAvatar(leftU, 46)}<span style="font-weight:900;color:#fde047;">VS</span>` : ''}
          ${renderAvatar(rightU, isPair ? 46 : 56)}
        </div>
        <div style="font-size:14px;font-weight:800;color:#fff;line-height:1.4;">${isPair ? 'Bu iki kullanıcıyı PK için seçmek istediğinizden emin misiniz?' : 'Bu kullanıcıyı PK rakibiniz olarak seçmek istediğinizden emin misiniz?'}</div>
        <div style="font-size:12.5px;color:#67e8f9;font-weight:700;">${isPair ? `${esc(leftU.name)} vs ${esc(rightU.name)}` : `${esc(rightU.name)} (Sv. ${getUserLevel(rightU)})`}</div>
        <div style="display:flex;gap:10px;width:100%;">
          <button type="button" class="btn-secondary" style="flex:1;padding:10px;font-weight:800;" onclick="window.PK_BATTLE.closeOverlay('pk-confirm-opponent');window.PK_BATTLE.openStartFlow('${esc(roomId)}','${isPair ? 'pair' : 'self'}',1);">Vazgeç</button>
          <button type="button" class="btn-primary" style="flex:1;padding:10px;font-weight:800;" onclick="window.PK_BATTLE.prepareReadyBattle('${esc(roomId)}','${esc(leftId)}','${esc(rightUserId)}')">Evet, Seç</button>
        </div>
      </div>`);
  }

  function prepareReadyBattle(roomId, leftUserId, rightUserId) {
    const room = getRoom(roomId);
    const me = getMe();
    const leftU = getUser(leftUserId);
    const rightU = getUser(rightUserId);
    if (!room || !me || !leftU || !rightU) return { ok: false, reason: 'Oda veya kullanıcı bulunamadı.' };
    if (room.ownerId !== me.id) {
      toast('⛔ Yetkisiz işlem.');
      return { ok: false, reason: 'Yetkisiz.' };
    }
    if (leftUserId === rightUserId) {
      toast('⛔ İki farklı kullanıcı seçilmelidir.');
      return { ok: false, reason: 'Aynı kullanıcı seçilemez.' };
    }
    if (getRoomCapacity(room) < MIN_PK_SEATS) {
      toast(`⚠️ En az ${MIN_PK_SEATS} koltuk kapasitesi gerekli.`);
      return { ok: false, reason: 'Kapasite yetersiz.' };
    }
    const leftSeated = (room.seats || []).some(s => s && s.userId === leftUserId);
    const rightSeated = (room.seats || []).some(s => s && s.userId === rightUserId);
    if (!leftSeated || !rightSeated) {
      toast('⚠️ Seçilen kullanıcılar koltukta oturmalıdır.');
      return { ok: false, reason: 'Koltukta değil.' };
    }
    if (isActivePk(room)) {
      toast('⚠️ Zaten aktif bir PK savaşı var.');
      return { ok: false, reason: 'Zaten aktif.' };
    }

    _pairLeftId = '';
    room.pkBattle = {
      id: makeTxId('battle'),
      roomId: room.id,
      status: 'ready',
      startedAtMs: 0,
      endsAtMs: 0,
      endedAtMs: 0,
      leftUserId: leftU.id,
      leftSnapshot: { name: leftU.name, level: getUserLevel(leftU) },
      rightUserId: rightU.id,
      rightSnapshot: { name: rightU.name, level: getUserLevel(rightU) },
      leftScore: 0,
      rightScore: 0,
      leftGifts: {},
      rightGifts: {},
      processedTxIds: [],
      winnerSide: null,
    };

    closeOverlay('pk-confirm-opponent');
    closeOverlay('pk-select-opponent');
    if (typeof window.closeAllModals === 'function') window.closeAllModals();
    else if (typeof window.closeModal === 'function') window.closeModal();
    save();
    rerenderRoom();
    toast(`⚔️ PK hazır: ${leftU.name} vs ${rightU.name}! Başlatmak için "PK'yı Başlat" butonuna dokun.`);
    return { ok: true, battle: room.pkBattle };
  }

  function cancelReadyBattle(roomId) {
    const room = getRoom(roomId);
    const me = getMe();
    if (!room || !me || !isReadyPk(room)) return;
    if (room.ownerId !== me.id) {
      toast('⛔ Yetkisiz işlem.');
      return;
    }
    room.pkBattle = null;
    save();
    rerenderRoom();
    toast('PK hazırlığı iptal edildi.');
  }

  function confirmStartBattle(roomId, opponentId = '') {
    closeOverlay('pk-confirm-opponent');
    const actionFn = opponentId
      ? `window.PK_BATTLE.startBattle('${esc(roomId)}','${esc(opponentId)}')`
      : `window.PK_BATTLE.startReadyBattle('${esc(roomId)}')`;
    openOverlay('pk-confirm-start', `
      <div class="pk-dialog-card">
        <div style="font-size:28px;">⚔️</div>
        <div style="font-size:14.5px;font-weight:800;color:#fff;line-height:1.4;">PK savaşını başlatmak istediğinizden emin misiniz?</div>
        <div style="font-size:11.5px;color:#cbd5e1;">Süre: <b>3 dk</b> • 1. dk <b>3X</b> • 2. dk <b>2X</b> • 3. dk <b>1X</b></div>
        <div style="display:flex;gap:10px;width:100%;">
          <button type="button" class="btn-secondary" style="flex:1;padding:10px;font-weight:800;" onclick="window.PK_BATTLE.closeOverlay('pk-confirm-start')">Vazgeç</button>
          <button type="button" class="btn-gold" style="flex:1;padding:10px;font-weight:900;" onclick="${actionFn}">PK Başlat</button>
        </div>
      </div>`);
  }

  function startReadyBattle(roomId) {
    const room = getRoom(roomId);
    const me = getMe();
    if (!room || !me || !isReadyPk(room)) return { ok: false, reason: 'Hazır PK bulunamadı.' };
    if (room.ownerId !== me.id) {
      toast('⛔ Yetkisiz işlem.');
      return { ok: false, reason: 'Yetkisiz.' };
    }
    const pk = room.pkBattle;
    const now = Date.now();
    pk.status = 'active';
    pk.startedAtMs = now;
    pk.endsAtMs = now + PK_DURATION_MS;
    closeOverlay('pk-confirm-start');
    const leftName = (getUser(pk.leftUserId)?.name) || pk.leftSnapshot?.name || 'Sol';
    const rightName = (getUser(pk.rightUserId)?.name) || pk.rightSnapshot?.name || 'Sağ';
    if (Array.isArray(room.messages)) {
      room.messages.push({
        id: 'pk_sys_' + now,
        type: 'system',
        text: `⚔️ AURA BATTLE başladı! ${leftName} vs ${rightName} (3 dk • İlk dk 3X!)`,
      });
    }
    save();
    ensureTickLoop();
    rerenderRoom();
    if (typeof window.renderApp === 'function') window.renderApp();
    toast(`⚔️ PK Başladı: ${leftName} vs ${rightName}!`);
    return { ok: true, battle: pk };
  }

  function startBattle(roomId, opponentId, customLeftId = '') {
    const me = getMe();
    const leftId = customLeftId || (me ? me.id : '');
    const prep = prepareReadyBattle(roomId, leftId, opponentId);
    if (!prep.ok) return prep;
    return startReadyBattle(roomId);
  }

  /* ── Stop / End PK Flow (Locked Until Countdown Ends) ───────────────────── */
  function openStopConfirm(roomId) {
    const room = getRoom(roomId);
    if (!room || !isActivePk(room)) return;
    const remSec = getRemainingSec(room.pkBattle);
    if (remSec > 0) {
      toast('⛔ PK bitmeden bu ekran kapatılamaz.');
      openOverlay('pk-stop-confirm', `
        <div class="pk-dialog-card">
          <div style="font-size:15px;font-weight:800;color:#fca5a5;line-height:1.4;">⛔ PK bitmeden bu ekran kapatılamaz.</div>
          <div style="font-size:11.5px;color:#cbd5f5;line-height:1.45;">Oda sahibi odadan çıksa bile PK devam eder. Kalan süre: <b>${formatCountdown(remSec)}</b></div>
          <button type="button" class="btn-primary" style="width:100%;padding:10px;font-weight:800;" onclick="window.PK_BATTLE.closeOverlay('pk-stop-confirm')">Tamam</button>
        </div>`);
      return;
    }
    finishBattle(roomId, false);
  }

  function finishBattle(roomId, endedEarly = false) {
    const room = getRoom(roomId);
    if (!room || !room.pkBattle || room.pkBattle.status !== 'active') return null;
    if (endedEarly || getRemainingSec(room.pkBattle) > 0) {
      toast('⛔ PK bitmeden bu ekran kapatılamaz.');
      return null;
    }
    closeOverlay('pk-stop-confirm');
    const pk = room.pkBattle;
    pk.status = 'ended';
    pk.endedAtMs = Date.now();
    pk.endedEarly = false;
    if (pk.leftScore > pk.rightScore) pk.winnerSide = 'left';
    else if (pk.rightScore > pk.leftScore) pk.winnerSide = 'right';
    else pk.winnerSide = 'draw';

    const leftU = getUser(pk.leftUserId);
    const rightU = getUser(pk.rightUserId);
    const leftName = (leftU && leftU.name) || pk.leftSnapshot?.name || 'Sol';
    const rightName = (rightU && rightU.name) || pk.rightSnapshot?.name || 'Sağ';
    const resultMsg = pk.winnerSide === 'draw'
      ? `🤝 AURA BATTLE berabere bitti! (${leftName} ${pk.leftScore} - ${pk.rightScore} ${rightName})`
      : `🏆 AURA BATTLE bitti! Kazanan: ${pk.winnerSide === 'left' ? leftName : rightName} (${pk.leftScore} - ${pk.rightScore})`;
    if (Array.isArray(room.messages)) {
      room.messages.push({ id: 'pk_end_' + Date.now(), type: 'system', text: resultMsg });
    }
    save();
    rerenderRoom();
    if (typeof window.renderApp === 'function') window.renderApp();
    toast(resultMsg);
    return pk;
  }

  function dismissResult(roomId) {
    const room = getRoom(roomId);
    if (!room || !room.pkBattle || room.pkBattle.status !== 'ended') return;
    room.pkBattle = null;
    save();
    rerenderRoom();
  }

  /* ── Gift & Aura Integration (Deduplicated, Both Sides Preserved) ───────── */
  function recordGift(payload) {
    const { roomId, senderId, targetId, gift, baseAuraValue, txId } = payload || {};
    const room = getRoom(roomId);
    if (!room || !isActivePk(room) || !gift) return { ok: false, skipped: true };
    const pk = room.pkBattle;

    // Self-support blocked
    if (!senderId || !targetId || senderId === targetId) {
      return { ok: false, reason: 'Kullanıcı kendisine destek gönderemez.' };
    }

    const side = targetId === pk.leftUserId ? 'left' : (targetId === pk.rightUserId ? 'right' : null);
    if (!side) return { ok: false, skipped: true };

    const uniqueTx = String(txId || makeTxId('pkgift'));
    if (!Array.isArray(pk.processedTxIds)) pk.processedTxIds = [];
    if (pk.processedTxIds.includes(uniqueTx)) {
      return { ok: false, reason: 'Mükerrer işlem engellendi.' };
    }

    const remSec = getRemainingSec(pk);
    const mult = getMultiplierForRemaining(remSec);
    const baseVal = Math.max(0, Number(baseAuraValue ?? gift.cost ?? 0));
    const addedPoints = Math.round(baseVal * mult);

    pk.processedTxIds.push(uniqueTx);
    if (pk.processedTxIds.length > 500) pk.processedTxIds.shift();

    if (side === 'left') pk.leftScore = (pk.leftScore || 0) + addedPoints;
    else pk.rightScore = (pk.rightScore || 0) + addedPoints;

    const bag = side === 'left' ? (pk.leftGifts = pk.leftGifts || {}) : (pk.rightGifts = pk.rightGifts || {});
    const gid = String(gift.id || gift.name || 'gift');
    if (!bag[gid]) {
      bag[gid] = {
        id: gid,
        name: String(gift.name || 'Hediye'),
        icon: gift.icon || '🎁',
        img: gift.img || '',
        cost: Number(gift.cost) || baseVal || 1,
        count: 0,
      };
    }
    bag[gid].count += 1;

    save();
    spawnGiftFlyAnim(side, gift, addedPoints, mult);
    syncLivePkDom(room);
    return { ok: true, side, addedPoints, multiplier: mult, txId: uniqueTx };
  }

  function spawnGiftFlyAnim(side, gift, pts, mult) {
    if (typeof document === 'undefined') return;
    const panel = document.querySelector('.pk-battle-panel');
    if (!panel) return;
    _flyCounter += 1;
    const el = document.createElement('div');
    el.className = `pk-gift-fly pk-gift-fly-${side}`;
    el.style.setProperty('--pk-fly-offset', `${((_flyCounter % 3) - 1) * 14}px`);
    const iconHtml = gift.img
      ? `<img src="${esc(gift.img)}" alt="" style="width:24px;height:24px;object-fit:contain;" />`
      : `<span>${esc(gift.icon || '🎁')}</span>`;
    el.innerHTML = `${iconHtml}<b>+${pts}</b>${mult > 1 ? `<small>${mult}X</small>` : ''}`;
    panel.appendChild(el);
    setTimeout(() => el.remove(), 1450);
  }

  function openSendSupport(roomId, targetUserId) {
    const me = getMe();
    const room = getRoom(roomId);
    if (!me || !room || !isActivePk(room)) return;
    if (me.id === targetUserId) {
      toast('⛔ Kendinize destek gönderemezsiniz.');
      return;
    }
    window.ui._giftTargetId = targetUserId;
    if (typeof window.openModal === 'function') {
      window.openModal('send_gift', { roomId, targetUserId });
    }
  }

  /* ── Rendering Helpers ──────────────────────────────────────────────────── */
  function renderGiftsStripHtml(bag) {
    const list = Object.values(bag || {}).sort((a, b) => (Number(b.cost) || 0) - (Number(a.cost) || 0));
    if (!list.length) {
      return `<div class="pk-gifts-empty">Henüz hediye yok</div>`;
    }
    return list.map(g => {
      const sz = getGiftSizePx(g.cost);
      const media = g.img
        ? `<img src="${esc(g.img)}" alt="${esc(g.name)}" style="width:${sz}px;height:${sz}px;object-fit:contain;" />`
        : `<span style="font-size:${Math.round(sz * 0.85)}px;line-height:1;">${esc(g.icon || '🎁')}</span>`;
      return `<div class="pk-gift-chip" title="${esc(g.name)}">${media}<span class="pk-gift-qty">×${g.count}</span></div>`;
    }).join('');
  }

  function renderPanelHtml(room) {
    if (!hasVisiblePk(room)) return '';
    const pk = room.pkBattle;
    const me = getMe();
    const isOwner = Boolean(me && room.ownerId === me.id);
    const leftU = getUser(pk.leftUserId) || { id: pk.leftUserId, name: pk.leftSnapshot?.name || 'Sol', level: pk.leftSnapshot?.level || 1 };
    const rightU = getUser(pk.rightUserId) || { id: pk.rightUserId, name: pk.rightSnapshot?.name || 'Sağ', level: pk.rightSnapshot?.level || 1 };
    const leftScore = Number(pk.leftScore) || 0;
    const rightScore = Number(pk.rightScore) || 0;
    const total = Math.max(1, leftScore + rightScore);
    const leftPct = Math.round((leftScore / total) * 100);
    const rightPct = 100 - leftPct;

    if (pk.status === 'ready') {
      return `
        <div class="pk-battle-panel pk-ready-mode" data-pk-room="${esc(room.id)}">
          <div class="pk-panel-top" style="position:relative;z-index:6;">
            <span class="pk-mult-pill mult-3">HAZIR</span>
            <span class="pk-timer" style="font-size:11px;color:#fde68a;">03:00</span>
            ${isOwner ? `<button type="button" class="pk-stop-x" onclick="window.PK_BATTLE.cancelReadyBattle('${esc(room.id)}')" title="İptal Et" aria-label="İptal Et">✕</button>` : '<span style="width:20px;"></span>'}
          </div>
          <div class="pk-sides" style="opacity:0.9;">
            <div class="pk-side pk-side-left" style="cursor:default;">
              ${renderAvatar(leftU, 42)}
              <div class="pk-side-name">${esc(leftU.name)}</div>
              <div class="pk-side-lvl">Sv. ${getUserLevel(leftU)}</div>
            </div>
            <div class="pk-side pk-side-right" style="cursor:default;">
              ${renderAvatar(rightU, 42)}
              <div class="pk-side-name">${esc(rightU.name)}</div>
              <div class="pk-side-lvl">Sv. ${getUserLevel(rightU)}</div>
            </div>
          </div>
          <div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(2,6,23,0.46);z-index:5;padding:10px;pointer-events:none;">
            ${isOwner
              ? `<button type="button" class="btn-gold" style="pointer-events:auto;padding:11px 18px;font-size:13px;font-weight:900;border-radius:12px;box-shadow:0 6px 20px rgba(245,158,11,0.5);" onclick="window.PK_BATTLE.confirmStartBattle('${esc(room.id)}')">⚔️ PK'yı Başlat</button>`
              : `<div style="background:rgba(15,23,42,0.9);border:1px solid rgba(251,191,36,0.45);color:#fde68a;font-size:11px;font-weight:800;padding:8px 12px;border-radius:10px;">Oda sahibi PK'yı başlatabilir</div>`}
          </div>
        </div>`;
    }

    if (pk.status === 'ended') {
      const isDraw = pk.winnerSide === 'draw';
      const winSide = pk.winnerSide === 'right' ? 'right' : 'left';
      const winU = winSide === 'left' ? leftU : rightU;
      const winScore = winSide === 'left' ? leftScore : rightScore;
      const winGifts = winSide === 'left' ? pk.leftGifts : pk.rightGifts;
      const loseU = winSide === 'left' ? rightU : leftU;
      const loseScore = winSide === 'left' ? rightScore : leftScore;
      const loseGifts = winSide === 'left' ? pk.rightGifts : pk.leftGifts;
      const auraIco = (sz = 11) => `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l2.3 6.2L20.5 10.5l-6.2 2.3L12 19l-2.3-6.2L3.5 10.5l6.2-2.3L12 2z"/></svg>`;

      return `
        <div class="pk-battle-panel pk-result-mode" data-pk-room="${esc(room.id)}">
          <div class="pk-panel-top">
            <span class="pk-result-tag">${isDraw ? '🤝 BERABERLİK' : '🏆 PK SONUCU'}</span>
            <button type="button" class="pk-close-x" onclick="window.PK_BATTLE.dismissResult('${esc(room.id)}')" aria-label="Kapat">✕</button>
          </div>
          <div class="pk-result-winner${isDraw ? ' is-draw' : ''}">
            <div class="pk-winner-crown">${isDraw ? '🤝' : '🏆 1.'}</div>
            ${renderAvatar(winU, 46)}
            <div class="pk-side-name">${esc(winU.name)}</div>
            <div class="pk-side-lvl">Sv. ${getUserLevel(winU)}</div>
            <div class="pk-side-score pk-score-aura">${winScore.toLocaleString('tr-TR')} <span class="pk-aura-unit">${auraIco(11)} Aura</span></div>
            <div class="pk-gifts-title">Hediyelerim</div>
            <div class="pk-gifts-strip">${renderGiftsStripHtml(winGifts)}</div>
          </div>
          <div class="pk-result-loser">
            <div class="pk-result-loser-info">
              ${renderAvatar(loseU, 30)}
              <div style="min-width:0;text-align:left;">
                <div class="pk-side-name" style="font-size:10.5px;color:#fff;">${isDraw ? '🤝 ' : ''}${esc(loseU.name)}</div>
                <div class="pk-side-lvl" style="color:#fecdd3;">Sv. ${getUserLevel(loseU)}</div>
                <div class="pk-loser-aura">${loseScore.toLocaleString('tr-TR')} <span class="pk-aura-unit">${auraIco(9)} Aura</span></div>
              </div>
            </div>
            <div class="pk-result-loser-gifts">
              <div class="pk-gifts-title" style="color:#fecdd3;text-align:right;width:100%;">Hediyelerim</div>
              <div class="pk-gifts-strip pk-loser-gifts-strip">${renderGiftsStripHtml(loseGifts)}</div>
            </div>
          </div>
        </div>`;
    }

    const remSec = getRemainingSec(pk);
    const mult = getMultiplierForRemaining(remSec);
    const urgentCls = remSec <= 10 ? ' is-critical' : (remSec <= 30 ? ' is-urgent' : '');

    return `
      <div class="pk-battle-panel${urgentCls}" data-pk-room="${esc(room.id)}">
        <div class="pk-panel-top">
          <span class="pk-mult-pill mult-${String(mult).replace('.', '_')}" id="pk-mult-pill">${mult}X</span>
          <span class="pk-timer${urgentCls}" id="pk-timer-val">${formatCountdown(remSec)}</span>
          ${isOwner ? `<button type="button" class="pk-stop-x" onclick="window.PK_BATTLE.openStopConfirm('${esc(room.id)}')" title="PK Sonlandır" aria-label="PK Sonlandır">✕</button>` : '<span style="width:20px;"></span>'}
        </div>
        <div class="pk-tug-bar">
          <div class="pk-tug-left" id="pk-tug-left" style="width:${leftScore === 0 && rightScore === 0 ? 50 : leftPct}%;"></div>
          <div class="pk-tug-right" id="pk-tug-right" style="width:${leftScore === 0 && rightScore === 0 ? 50 : rightPct}%;"></div>
        </div>
        <div class="pk-sides">
          <div class="pk-side pk-side-left" onclick="window.PK_BATTLE.openSendSupport('${esc(room.id)}','${esc(leftU.id)}')">
            ${renderAvatar(leftU, 38)}
            <div class="pk-side-name">${esc(leftU.name)}</div>
            <div class="pk-side-lvl">Sv. ${getUserLevel(leftU)}</div>
            <div class="pk-side-score" id="pk-score-left">${leftScore.toLocaleString('tr-TR')}</div>
            <button type="button" class="pk-aura-btn" onclick="event.stopPropagation();window.PK_BATTLE.openSendSupport('${esc(room.id)}','${esc(leftU.id)}')">Aura Gönder</button>
            <div class="pk-gifts-title">Hediyelerim</div>
            <div class="pk-gifts-strip" id="pk-gifts-left">${renderGiftsStripHtml(pk.leftGifts)}</div>
          </div>
          <div class="pk-side pk-side-right" onclick="window.PK_BATTLE.openSendSupport('${esc(room.id)}','${esc(rightU.id)}')">
            ${renderAvatar(rightU, 38)}
            <div class="pk-side-name">${esc(rightU.name)}</div>
            <div class="pk-side-lvl">Sv. ${getUserLevel(rightU)}</div>
            <div class="pk-side-score" id="pk-score-right">${rightScore.toLocaleString('tr-TR')}</div>
            <button type="button" class="pk-aura-btn pk-aura-btn-right" onclick="event.stopPropagation();window.PK_BATTLE.openSendSupport('${esc(room.id)}','${esc(rightU.id)}')">Aura Gönder</button>
            <div class="pk-gifts-title">Hediyelerim</div>
            <div class="pk-gifts-strip" id="pk-gifts-right">${renderGiftsStripHtml(pk.rightGifts)}</div>
          </div>
        </div>
      </div>`;
  }

  /* ── In-Place Live DOM Sync (Zero Flicker) ──────────────────────────────── */
  function syncLivePkDom(room) {
    if (typeof document === 'undefined' || !room || !isActivePk(room)) return;
    const panel = document.querySelector(`.pk-battle-panel[data-pk-room="${room.id}"]`);
    if (!panel) return;
    const pk = room.pkBattle;
    const remSec = getRemainingSec(pk);
    const mult = getMultiplierForRemaining(remSec);
    const leftScore = Number(pk.leftScore) || 0;
    const rightScore = Number(pk.rightScore) || 0;
    const total = Math.max(1, leftScore + rightScore);
    const leftPct = (leftScore === 0 && rightScore === 0) ? 50 : Math.round((leftScore / total) * 100);
    const rightPct = 100 - leftPct;

    panel.classList.toggle('is-urgent', remSec <= 30 && remSec > 10);
    panel.classList.toggle('is-critical', remSec <= 10);

    const timerEl = document.getElementById('pk-timer-val');
    if (timerEl) {
      timerEl.textContent = formatCountdown(remSec);
      timerEl.classList.toggle('is-urgent', remSec <= 30 && remSec > 10);
      timerEl.classList.toggle('is-critical', remSec <= 10);
    }
    const multEl = document.getElementById('pk-mult-pill');
    if (multEl) {
      multEl.textContent = `${mult}X`;
      multEl.className = `pk-mult-pill mult-${String(mult).replace('.', '_')}`;
    }
    const lBar = document.getElementById('pk-tug-left');
    const rBar = document.getElementById('pk-tug-right');
    if (lBar) lBar.style.width = `${leftPct}%`;
    if (rBar) rBar.style.width = `${rightPct}%`;
    const lScore = document.getElementById('pk-score-left');
    const rScore = document.getElementById('pk-score-right');
    if (lScore) lScore.textContent = leftScore.toLocaleString('tr-TR');
    if (rScore) rScore.textContent = rightScore.toLocaleString('tr-TR');
    const lGifts = document.getElementById('pk-gifts-left');
    const rGifts = document.getElementById('pk-gifts-right');
    if (lGifts) lGifts.innerHTML = renderGiftsStripHtml(pk.leftGifts);
    if (rGifts) rGifts.innerHTML = renderGiftsStripHtml(pk.rightGifts);
  }

  function ensureTickLoop() {
    if (_tickTimer) return;
    _tickTimer = setInterval(() => {
      const rooms = window.state?.rooms || [];
      let anyActive = false;
      for (const room of rooms) {
        if (!isActivePk(room)) continue;
        anyActive = true;
        const rem = getRemainingSec(room.pkBattle);
        if (rem <= 0) {
          finishBattle(room.id, false);
        } else if (window.ui?.activeRoomId === room.id) {
          syncLivePkDom(room);
        }
      }
      if (!anyActive && _tickTimer) {
        clearInterval(_tickTimer);
        _tickTimer = null;
      }
    }, 1000);
  }

  window.PK_BATTLE = {
    MIN_PK_SEATS,
    PK_DURATION_MS,
    getRemainingSec,
    getMultiplierForRemaining,
    formatCountdown,
    getGiftSizePx,
    isReadyPk,
    isActivePk,
    hasVisiblePk,
    canShrinkSeats,
    openStartFlow,
    selectPairLeft,
    confirmOpponent,
    prepareReadyBattle,
    cancelReadyBattle,
    confirmStartBattle,
    startReadyBattle,
    startBattle,
    openStopConfirm,
    finishBattle,
    dismissResult,
    recordGift,
    openSendSupport,
    renderPanelHtml,
    syncLivePkDom,
    ensureTickLoop,
    addTestBotToRoom,
    removeTestBotFromRoom,
    closeOverlay,
  };
})();
