/* LOBIYOGO Growth, Monetization & Engagement Suite
 * 1. Welcome First-Topup Pack (19 TL -> 2x Bonus Gold + 3-Day Mini VIP)
 * 2. 3-Tier VIP System (Bronze 79 TL / Gold 249 TL / Royal 999 TL)
 * 3. Timed Cosmetics Store (Entry Effects, Avatar Frames, Chat Bubbles — 7d / 30d)
 * 4. Room PK Duels (5-minute live duel bar + countdown + winner crown)
 * 5. Monthly Loby Pass (149 TL Season Track, levels 1–10)
 * 6. Weekly Couples Ranking & Wedding Room Package (AİLEM expansion)
 * 7. Creator / Room Owner Economy Card
 * 8. Guest Preview Onboarding (explore before login)
 *
 * NOTE: Live payments/Play Billing, Firebase deploy & live audio are intentionally
 * deferred — all purchase/activation flows run in safe local/MVP mode.
 */
(function () {
  'use strict';

  const DAY_MS = 24 * 60 * 60 * 1000;

  /* ── 1. 3-Tier VIP Plans ───────────────────────────────────────────────── */
  const VIP_TIERS = [
    {
      id: 'bronze',
      name: 'VIP Bronze',
      priceText: '79,00 ₺',
      priceMinor: 7900,
      auraMult: 1,
      badgeColor: '#cd7f32',
      tag: 'Başlangıç',
      perks: [
        'VIP üyelere özel VIP rozeti',
        'Özel isim rengi ve giriş yazısı',
        'Boşanma yüzüklerini / izlerini kalıcı gizleme',
      ],
    },
    {
      id: 'gold',
      name: 'VIP Gold',
      priceText: '249,00 ₺',
      priceMinor: 24900,
      auraMult: 1.2,
      badgeColor: '#f59e0b',
      tag: 'En Popüler',
      perks: [
        'Bronze ayrıcalıklarının tamamı',
        'Sınırsız büyük profil fotoğrafı görüntüleme',
        'Sınırsız profil fotoğrafı değiştirme',
        'Profil üzerinde ışıldama efekti',
        '%20 bonus Aura çarpanı',
      ],
    },
    {
      id: 'royal',
      name: 'VIP Royal',
      priceText: '999,00 ₺',
      priceMinor: 99900,
      auraMult: 2,
      badgeColor: '#a855f7',
      tag: 'Maksimum Prestij',
      perks: [
        'Gold ayrıcalıklarının tamamı',
        'Gönderilen & alınan hediyelerde ve günlük Aurada 2 katı Aura',
        'Odalara lüks giriş animasyonu',
        'Özel Royal taç parıltısı',
      ],
    },
  ];

  /* ── 2. Timed Cosmetics Catalog (7 / 30 days) ──────────────────────────── */
  const COSMETICS_CATALOG = [
    { id: 'cos_entry_gold', slot: 'entry', name: 'Altın Kraliyet Girişi', icon: '👑', desc: 'Odaya girerken altın şerit duyurusu', price7: 250, price30: 750, color: '#fbbf24' },
    { id: 'cos_entry_neon', slot: 'entry', name: 'Neon Yıldırım Girişi', icon: '⚡', desc: 'Mor-mavi hızlı giriş efekti', price7: 200, price30: 600, color: '#22d3ee' },
    { id: 'cos_entry_rose', slot: 'entry', name: 'Gül Yaprağı Girişi', icon: '🌹', desc: 'Pembe-kırmızı romantik giriş', price7: 220, price30: 680, color: '#fb7185' },
    { id: 'cos_frame_fire', slot: 'frame', name: 'Altın Ateş Çerçeve', icon: '🔥', desc: 'Avatar etrafında parlayan altın halka', price7: 180, price30: 540, color: '#f59e0b' },
    { id: 'cos_frame_cyber', slot: 'frame', name: 'Siber Neon Çerçeve', icon: '💠', desc: 'Elektrik mavi-mor çerçeve', price7: 160, price30: 480, color: '#38bdf8' },
    { id: 'cos_frame_diamond', slot: 'frame', name: 'Elmas Kristal Çerçeve', icon: '💎', desc: 'Parlak kristal avatar çerçevesi', price7: 320, price30: 950, color: '#c084fc' },
    { id: 'cos_bubble_gold', slot: 'bubble', name: 'Altın Mesaj Balonu', icon: '💬', desc: 'Sohbette altın kenarlı mesaj kutusu', price7: 140, price30: 420, color: '#fde047' },
    { id: 'cos_bubble_emerald', slot: 'bubble', name: 'Zümrüt Mesaj Balonu', icon: '🟢', desc: 'Parlak zümrüt mesaj stili', price7: 140, price30: 420, color: '#10b981' },
    { id: 'cos_bubble_purple', slot: 'bubble', name: 'Galaksi Mesaj Balonu', icon: '🌌', desc: 'Koyu mor ışıldayan mesaj kutusu', price7: 170, price30: 510, color: '#a855f7' },
  ];

  /* ── 3. Loby Pass 10-Level Reward Track ────────────────────────────────── */
  const LOBY_PASS_REWARDS = [
    { lvl: 1, xp: 50, free: { type: 'gold', amt: 25, label: '25 Gold' }, pass: { type: 'gold', amt: 150, label: '150 Gold' } },
    { lvl: 2, xp: 120, free: { type: 'gold', amt: 30, label: '30 Gold' }, pass: { type: 'gold', amt: 200, label: '200 Gold' } },
    { lvl: 3, xp: 200, free: { type: 'gold', amt: 40, label: '40 Gold' }, pass: { type: 'cosmetic', id: 'cos_bubble_gold', days: 7, label: '7G Altın Balon' } },
    { lvl: 4, xp: 300, free: { type: 'gold', amt: 50, label: '50 Gold' }, pass: { type: 'gold', amt: 300, label: '300 Gold' } },
    { lvl: 5, xp: 420, free: { type: 'gold', amt: 60, label: '60 Gold' }, pass: { type: 'cosmetic', id: 'cos_frame_cyber', days: 7, label: '7G Siber Çerçeve' } },
    { lvl: 6, xp: 560, free: { type: 'gold', amt: 75, label: '75 Gold' }, pass: { type: 'gold', amt: 400, label: '400 Gold' } },
    { lvl: 7, xp: 720, free: { type: 'gold', amt: 90, label: '90 Gold' }, pass: { type: 'cosmetic', id: 'cos_entry_neon', days: 7, label: '7G Neon Giriş' } },
    { lvl: 8, xp: 900, free: { type: 'gold', amt: 100, label: '100 Gold' }, pass: { type: 'gold', amt: 500, label: '500 Gold' } },
    { lvl: 9, xp: 1100, free: { type: 'gold', amt: 120, label: '120 Gold' }, pass: { type: 'cosmetic', id: 'cos_frame_diamond', days: 7, label: '7G Elmas Çerçeve' } },
    { lvl: 10, xp: 1350, free: { type: 'gold', amt: 200, label: '200 Gold' }, pass: { type: 'gold', amt: 1000, label: '1.000 Gold + Rozet' } },
  ];

  /* ── Helpers ───────────────────────────────────────────────────────────── */
  function esc(s) {
    return typeof window.esc === 'function' ? window.esc(s) : String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function toast(msg) {
    if (typeof window.showToast === 'function') window.showToast(msg);
  }
  function getMe() {
    return typeof window.getMe === 'function' ? window.getMe() : null;
  }
  function save() {
    if (typeof window.saveVexonaState === 'function') window.saveVexonaState();
  }
  function rerender() {
    if (typeof window.renderApp === 'function') window.renderApp();
    if (typeof window.renderOverlays === 'function') window.renderOverlays();
  }

  function ensureGrowthState() {
    window.state = window.state || {};
    if (!window.state.ownedCosmetics || typeof window.state.ownedCosmetics !== 'object') {
      window.state.ownedCosmetics = {}; // { [cosId]: { expiresAtMs, slot } }
    }
    if (!window.state.equippedCosmetics || typeof window.state.equippedCosmetics !== 'object') {
      window.state.equippedCosmetics = { entry: '', frame: '', bubble: '' };
    }
    if (!window.state.lobyPass || typeof window.state.lobyPass !== 'object') {
      window.state.lobyPass = {
        active: false,
        expiresAtMs: 0,
        xp: 120,
        claimedFree: [],
        claimedPass: [],
      };
    }
    if (!Array.isArray(window.state.lobyPass.claimedFree)) window.state.lobyPass.claimedFree = [];
    if (!Array.isArray(window.state.lobyPass.claimedPass)) window.state.lobyPass.claimedPass = [];
    if (!window.state.creatorMilestones || typeof window.state.creatorMilestones !== 'object') {
      window.state.creatorMilestones = {};
    }
    if (!window.state.roomPkDuels || typeof window.state.roomPkDuels !== 'object') {
      window.state.roomPkDuels = {};
    }
    window.ui = window.ui || {};
  }

  /* ── Legal Pre-Purchase Disclosure Modal (6502 TKHK) ───────────────────── */
  function formatTrDate(ms) {
    try {
      const d = new Date(ms);
      return String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + d.getFullYear();
    } catch {
      return '';
    }
  }
  function openLegalPurchaseConfirm({ title, priceText, periodText, durationDays, onConfirm }) {
    const old = document.getElementById('legal-purchase-confirm');
    if (old) old.remove();
    const endDateStr = durationDays ? formatTrDate(Date.now() + durationDays * DAY_MS) : '';
    const wrap = document.createElement('div');
    wrap.id = 'legal-purchase-confirm';
    wrap.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(2,6,23,0.82);display:flex;align-items:center;justify-content:center;padding:18px;';
    wrap.onclick = (e) => { if (e.target === wrap) wrap.remove(); };
    wrap.innerHTML = `
      <div role="alertdialog" aria-modal="true" style="width:100%;max-width:360px;background:#0f172a;border:1px solid rgba(251,191,36,0.45);border-radius:18px;padding:16px;display:flex;flex-direction:column;gap:10px;color:#f8fafc;box-shadow:0 20px 50px rgba(0,0,0,0.6);">
        <div style="font-size:15px;font-weight:800;color:#fde68a;">💳 Ön Bilgilendirme &amp; Onay</div>
        <div style="background:rgba(30,41,59,0.85);border-radius:11px;padding:10px 12px;font-size:12px;line-height:1.5;display:flex;flex-direction:column;gap:3px;">
          <div><b>Ürün:</b> ${esc(title)}</div>
          <div><b>Toplam Fiyat (KDV Dâhil):</b> <span style="color:#fde047;font-weight:800;">${esc(priceText)}</span></div>
          <div><b>Süre / Yenileme:</b> ${esc(periodText)}${endDateStr ? ` (Bitiş: <b>${endDateStr}</b>)` : ''} • <b>Otomatik yenileme yapılmaz</b></div>
        </div>
        <div style="font-size:10.5px;color:#cbd5f5;line-height:1.45;">
          Mesafeli Sözleşmeler Yön. m.15/ğ uyarınca anında ifa edilen dijital içeriklerde cayma hakkı kullanılamaz. Süre bitiminde ücret çekilmez. Hatalı işlem/iade ve satıcı künyesi için <a href="legal/distance-sales.html" style="color:#67e8f9;">Mesafeli Satış &amp; İade Politikası</a>'nı inceleyin. <em>(Demo modda gerçek ödeme alınmaz.)</em>
        </div>
        <label style="display:flex;align-items:flex-start;gap:8px;font-size:11px;color:#e2e8f0;line-height:1.4;cursor:pointer;">
          <input id="lpc-consent" type="checkbox" style="margin-top:2px;accent-color:#f59e0b;" />
          <span><a href="legal/distance-sales.html" style="color:#67e8f9;">Ön Bilgilendirme Formu ve Mesafeli Satış Sözleşmesi</a>'ni okudum, onaylıyorum.</span>
        </label>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:2px;">
          <button type="button" id="lpc-cancel" class="btn-secondary" style="padding:10px;font-weight:700;">Vazgeç</button>
          <button type="button" id="lpc-ok" class="btn-gold" style="padding:10px;font-weight:800;">Onaylıyorum</button>
        </div>
      </div>`;
    document.body.appendChild(wrap);
    const cancelBtn = wrap.querySelector('#lpc-cancel');
    const okBtn = wrap.querySelector('#lpc-ok');
    const consentEl = wrap.querySelector('#lpc-consent');
    if (cancelBtn) cancelBtn.onclick = () => wrap.remove();
    if (okBtn) okBtn.onclick = () => {
      if (consentEl && !consentEl.checked) {
        toast('Lütfen Ön Bilgilendirme ve Mesafeli Satış onay kutusunu işaretleyin.');
        return;
      }
      wrap.remove();
      if (typeof onConfirm === 'function') onConfirm();
    };
  }

  /* ── 1. Welcome Pack (19 TL -> 2x Bonus Gold + 3-Day Mini VIP) ─────────── */
  function claimWelcomePack(confirmed = false) {
    ensureGrowthState();
    const me = getMe();
    if (!me) return;
    if (me.welcomePackClaimed) {
      toast('ℹ️ Hoş Geldin İlk Yükleme Paketini zaten kullandın.');
      return;
    }
    if (!confirmed) {
      openLegalPurchaseConfirm({
        title: 'Hoş Geldin İlk Yükleme Paketi (+1.000 Loby Gold + 3G Mini VIP)',
        priceText: '19,00 ₺',
        periodText: 'Tek seferlik (3 gün Mini VIP)',
        durationDays: 3,
        onConfirm: () => claimWelcomePack(true),
      });
      return;
    }
    me.welcomePackClaimed = true;
    me.orbs = (Number(me.orbs) || 0) + 1000;
    me.vipActive = true;
    me.vipTier = me.vipTier && me.vipTier !== 'none' ? me.vipTier : 'bronze';
    me.vipExpiresAtMs = Math.max(Number(me.vipExpiresAtMs) || 0, Date.now() + 3 * DAY_MS);
    me.isVip = true;
    if (typeof window.addTx === 'function') window.addTx('Hoş Geldin İlk Yükleme Paketi (19 TL • 2x Bonus)', +1000, 'reward');
    save();
    rerender();
    toast('🎉 Hoş Geldin Paketi aktif! +1.000 Loby Gold ve 3 günlük Mini VIP eklendi.');
  }

  function renderWelcomePackBanner() {
    ensureGrowthState();
    const me = getMe();
    if (!me || me.welcomePackClaimed) return '';
    return `
      <div class="growth-welcome-card">
        <div class="growth-welcome-badge">TEK SEFERLİK</div>
        <div class="growth-welcome-title">🚀 Hoş Geldin İlk Yükleme Paketi</div>
        <div class="growth-welcome-sub"><b>19,00 ₺</b> karşılığında <b>2 katı Loby Gold (+1.000)</b> + <b>3 Günlük Mini VIP</b></div>
        <button type="button" class="btn-gold" style="width:100%;padding:9px;font-weight:800;" onclick="window.GROWTH.claimWelcomePack()">Paketi Aktifleştir — 19,00 ₺</button>
      </div>`;
  }

  /* ── 2. 3-Tier VIP Activation & Query ──────────────────────────────────── */
  function getUserVipTier(user) {
    if (!user) return 'none';
    const isAct = typeof window.flappyIsUserVipActive === 'function' ? window.flappyIsUserVipActive(user) : Boolean(user.vipActive && Number(user.vipExpiresAtMs) > Date.now());
    if (!isAct) return 'none';
    const t = String(user.vipTier || 'royal').toLowerCase();
    return ['bronze', 'gold', 'royal'].includes(t) ? t : 'royal';
  }

  function activateVipTier(tierId, confirmed = false) {
    ensureGrowthState();
    const me = getMe();
    const tier = VIP_TIERS.find(t => t.id === tierId);
    if (!me || !tier) return;
    if (!confirmed) {
      openLegalPurchaseConfirm({
        title: `${tier.name} Üyeliği`,
        priceText: tier.priceText,
        periodText: '1 ay (30 gün) tek dönemlik',
        durationDays: 30,
        onConfirm: () => activateVipTier(tierId, true),
      });
      return;
    }
    me.vipActive = true;
    me.isVip = true;
    me.vipTier = tier.id;
    me.vipExpiresAtMs = Date.now() + 30 * DAY_MS;
    if (typeof window.addLog === 'function') window.addLog(`${me.name}: ${tier.name} aktif edildi (30 gün)`);
    save();
    rerender();
    toast(`👑 ${tier.name} (30 gün) aktif edildi! (Demo mod — ödeme bağlantısı sonra eklenecek)`);
  }

  function renderVipTiersHtml() {
    ensureGrowthState();
    const me = getMe();
    const activeTier = getUserVipTier(me);
    return `
      <div class="vip-tiers-stack">
        ${VIP_TIERS.map(t => {
          const isCurrent = activeTier === t.id;
          return `
            <div class="vip-tier-card${isCurrent ? ' is-active' : ''}" style="--tier-color:${t.badgeColor};">
              <div class="vip-tier-head">
                <div>
                  <span class="vip-tier-tag" style="background:${t.badgeColor}28;color:${t.badgeColor};">${esc(t.tag)}</span>
                  <div class="vip-tier-name">${esc(t.name)}</div>
                </div>
                <div class="vip-tier-price">${esc(t.priceText)}<span>/ay</span></div>
              </div>
              <ul class="vip-tier-perks">
                ${t.perks.map(p => `<li>${esc(p)}</li>`).join('')}
              </ul>
              <button type="button" class="${t.id === 'royal' ? 'btn-gold' : (t.id === 'gold' ? 'btn-primary' : 'btn-secondary')}" style="width:100%;padding:9px;font-weight:800;" onclick="window.GROWTH.activateVipTier('${t.id}')">
                ${isCurrent ? `${t.name} Aktif ✓` : `${t.name} Seç — ${t.priceText}`}
              </button>
            </div>`;
        }).join('')}
        <div style="font-size:11px;color:#cbd5f5;text-align:center;line-height:1.45;">
          1 aylık (30 gün) tek dönemlik üyelik olarak alınır. Otomatik yenileme yapılmaz; süre bitince dilediğiniz kademeyi tekrar alabilirsiniz.
        </div>
      </div>`;
  }

  /* ── 3. Timed Cosmetics Store (7d / 30d) ───────────────────────────────── */
  function isCosmeticOwned(cosId) {
    ensureGrowthState();
    const rec = window.state.ownedCosmetics[cosId];
    return Boolean(rec && Number(rec.expiresAtMs) > Date.now());
  }

  function buyCosmetic(cosId, days) {
    ensureGrowthState();
    const me = getMe();
    const item = COSMETICS_CATALOG.find(c => c.id === cosId);
    if (!me || !item) return;
    const dur = days === 30 ? 30 : 7;
    const price = dur === 30 ? item.price30 : item.price7;
    if ((Number(me.orbs) || 0) < price) {
      toast(`⚠️ Yetersiz Loby Gold! Gerekli: ${price} Loby Gold`);
      return;
    }
    me.orbs = (Number(me.orbs) || 0) - price;
    const baseMs = isCosmeticOwned(cosId) ? Number(window.state.ownedCosmetics[cosId].expiresAtMs) : Date.now();
    window.state.ownedCosmetics[cosId] = { slot: item.slot, expiresAtMs: baseMs + dur * DAY_MS };
    window.state.equippedCosmetics[item.slot] = cosId;
    if (typeof window.addTx === 'function') window.addTx(`${item.name} (${dur} gün)`, -price, 'spend');
    save();
    rerender();
    toast(`✨ ${item.name} (${dur} gün) alındı ve kuşandı!`);
  }

  function equipCosmetic(cosId) {
    ensureGrowthState();
    const item = COSMETICS_CATALOG.find(c => c.id === cosId);
    if (!item || !isCosmeticOwned(cosId)) {
      toast('⚠️ Bu kozmetiğe sahip değilsin veya süresi doldu.');
      return;
    }
    window.state.equippedCosmetics[item.slot] = window.state.equippedCosmetics[item.slot] === cosId ? '' : cosId;
    save();
    rerender();
    toast(window.state.equippedCosmetics[item.slot] ? `✨ ${item.name} aktif edildi!` : `Kozmetik çıkarıldı.`);
  }

  function renderCosmeticsSection() {
    ensureGrowthState();
    const slotLabels = { entry: 'Giriş Efekti', frame: 'Çerçeve', bubble: 'Mesaj Balonu' };
    return `
      <div class="cosmetics-section">
        <div style="font-size:13px;font-weight:800;color:#fff;margin-top:8px;">✨ Süreli Kozmetikler (7 / 30 Gün)</div>
        <div class="grid-2" style="gap:9px;margin-top:6px;">
          ${COSMETICS_CATALOG.map(c => {
            const owned = isCosmeticOwned(c.id);
            const equipped = window.state.equippedCosmetics[c.slot] === c.id;
            const daysLeft = owned ? Math.max(1, Math.ceil((Number(window.state.ownedCosmetics[c.id].expiresAtMs) - Date.now()) / DAY_MS)) : 0;
            return `
              <div class="store-card" style="padding:10px;border-color:${equipped ? c.color : 'rgba(148,163,184,0.22)'};">
                <span class="badge-pill" style="font-size:9px;align-self:flex-start;background:${c.color}25;color:${c.color};">${slotLabels[c.slot]}</span>
                <div style="font-size:28px;margin-top:4px;">${c.icon}</div>
                <div style="font-size:11.5px;font-weight:800;color:#fff;">${esc(c.name)}</div>
                <div style="font-size:9.5px;color:#94a3b8;line-height:1.25;">${esc(c.desc)}</div>
                ${owned ? `
                  <div style="font-size:10px;color:#6ee7b7;font-weight:700;">${daysLeft} gün kaldı</div>
                  <button type="button" class="${equipped ? 'btn-secondary' : 'btn-primary'}" style="width:100%;padding:5px;font-size:10.5px;" onclick="window.GROWTH.equipCosmetic('${c.id}')">${equipped ? 'Çıkar' : 'Kullan'}</button>
                ` : `
                  <div style="display:flex;gap:5px;width:100%;margin-top:auto;">
                    <button type="button" class="btn-secondary" style="flex:1;padding:5px 3px;font-size:9.5px;" onclick="window.GROWTH.buyCosmetic('${c.id}',7)">7G • ${c.price7}</button>
                    <button type="button" class="btn-gold" style="flex:1;padding:5px 3px;font-size:9.5px;" onclick="window.GROWTH.buyCosmetic('${c.id}',30)">30G • ${c.price30}</button>
                  </div>
                `}
              </div>`;
          }).join('')}
        </div>
      </div>`;
  }

  function showRoomEntryBanner(roomId, user) {
    ensureGrowthState();
    if (!user) return;
    const entryId = window.state.equippedCosmetics.entry;
    const item = entryId && isCosmeticOwned(entryId) ? COSMETICS_CATALOG.find(c => c.id === entryId) : null;
    const isRoyal = getUserVipTier(user) === 'royal';
    if (!item && !isRoyal) return;
    const label = item ? `${item.icon} ${esc(user.name)} odaya girdi! (${esc(item.name)})` : `👑 Royal VIP ${esc(user.name)} odaya girdi!`;
    const color = item ? item.color : '#fde047';
    window.ui.roomEntryBanner = { roomId, label, color, expiresAtMs: Date.now() + 3600 };
    setTimeout(() => {
      if (window.ui.roomEntryBanner && Date.now() >= window.ui.roomEntryBanner.expiresAtMs - 100) {
        window.ui.roomEntryBanner = null;
        if (typeof window.renderOverlays === 'function') window.renderOverlays();
      }
    }, 3700);
  }

  function renderRoomEntryBannerHtml(roomId) {
    const b = window.ui && window.ui.roomEntryBanner;
    if (!b || b.roomId !== roomId || Date.now() > b.expiresAtMs) return '';
    return `<div class="room-entry-lux-banner" style="border-color:${b.color};color:${b.color};">${b.label}</div>`;
  }

  /* ── 4. Room PK Duels (5-Minute Live Duel) ─────────────────────────────── */
  function startRoomPkDuel(roomId) {
    ensureGrowthState();
    const room = (window.state.rooms || []).find(r => r && r.id === roomId);
    const me = getMe();
    if (!room || !me || room.ownerId !== me.id) {
      toast('⚠️ PK Düellosunu yalnızca oda sahibi başlatabilir.');
      return;
    }
    const rivalRoom = (window.state.rooms || []).find(r => r && r.id !== roomId) || { id: 'rival', name: 'Rakip Oda' };
    window.state.roomPkDuels[roomId] = {
      leftName: room.name,
      rightName: rivalRoom.name,
      leftScore: 0,
      rightScore: 0,
      endsAtMs: Date.now() + 5 * 60 * 1000,
      active: true,
      winner: '',
    };
    save();
    if (typeof window.closeModal === 'function') window.closeModal();
    rerender();
    toast(`⚔️ 5 dakikalık PK Düellosu başladı! ${room.name} vs ${rivalRoom.name}`);
  }

  function supportPkSide(roomId, side, points = 50) {
    ensureGrowthState();
    const duel = window.state.roomPkDuels[roomId];
    if (!duel || !duel.active) return;
    if (Date.now() >= duel.endsAtMs) {
      finishPkDuel(roomId);
      return;
    }
    const me = getMe();
    if (!me || (Number(me.orbs) || 0) < points) {
      toast(`⚠️ Destek için ${points} Loby Gold gerekli.`);
      return;
    }
    me.orbs -= points;
    if (side === 'left') duel.leftScore += points;
    else duel.rightScore += points;
    if (typeof window.addLobyPassXp === 'function') window.addLobyPassXp(15);
    save();
    rerender();
    toast(`🔥 ${side === 'left' ? duel.leftName : duel.rightName} tarafına +${points} PK puanı!`);
  }

  function finishPkDuel(roomId) {
    ensureGrowthState();
    const duel = window.state.roomPkDuels[roomId];
    if (!duel || !duel.active) return;
    duel.active = false;
    duel.winner = duel.leftScore >= duel.rightScore ? duel.leftName : duel.rightName;
    save();
    rerender();
    toast(`🏆 PK Düellosu bitti! Kazanan: ${duel.winner}`);
  }

  function renderRoomPkBarHtml(roomId) {
    ensureGrowthState();
    const duel = window.state.roomPkDuels[roomId];
    if (!duel) return '';
    if (duel.active && Date.now() >= duel.endsAtMs) {
      duel.active = false;
      duel.winner = duel.leftScore >= duel.rightScore ? duel.leftName : duel.rightName;
    }
    const total = Math.max(1, duel.leftScore + duel.rightScore);
    const leftPct = Math.round((duel.leftScore / total) * 100);
    const remSec = Math.max(0, Math.ceil((duel.endsAtMs - Date.now()) / 1000));
    const mm = String(Math.floor(remSec / 60)).padStart(2, '0');
    const ss = String(remSec % 60).padStart(2, '0');
    return `
      <div class="pk-duel-bar">
        <div class="pk-duel-top">
          <span class="pk-side-lbl left">${esc(duel.leftName)} <b>${duel.leftScore}</b></span>
          <span class="pk-timer">${duel.active ? `⚔️ ${mm}:${ss}` : `🏆 ${esc(duel.winner)}`}</span>
          <span class="pk-side-lbl right"><b>${duel.rightScore}</b> ${esc(duel.rightName)}</span>
        </div>
        <div class="pk-progress"><div class="pk-fill-left" style="width:${leftPct}%;"></div></div>
        ${duel.active ? `
          <div class="pk-actions">
            <button type="button" onclick="window.GROWTH.supportPkSide('${roomId}','left',50)">+50 Destek</button>
            <button type="button" onclick="window.GROWTH.supportPkSide('${roomId}','right',50)">+50 Rakip</button>
          </div>` : ''}
      </div>`;
  }

  /* ── 5. Monthly Loby Pass (149 TL Season Track) ────────────────────────── */
  function addLobyPassXp(amount) {
    ensureGrowthState();
    window.state.lobyPass.xp = (Number(window.state.lobyPass.xp) || 0) + Math.max(0, Number(amount) || 0);
  }
  window.addLobyPassXp = addLobyPassXp;

  function activateLobyPass(confirmed = false) {
    ensureGrowthState();
    if (!confirmed) {
      openLegalPurchaseConfirm({
        title: 'Aylık Loby Pass',
        priceText: '149,00 ₺',
        periodText: '1 ay (30 gün) tek dönemlik',
        durationDays: 30,
        onConfirm: () => activateLobyPass(true),
      });
      return;
    }
    window.state.lobyPass.active = true;
    window.state.lobyPass.expiresAtMs = Date.now() + 30 * DAY_MS;
    save();
    rerender();
    toast('🎟️ Loby Pass (149 TL • 30 gün) aktif edildi! Tüm ödül hattı açıldı.');
  }

  function claimPassReward(lvl, track) {
    ensureGrowthState();
    const row = LOBY_PASS_REWARDS.find(r => r.lvl === lvl);
    const me = getMe();
    if (!row || !me) return;
    if ((Number(window.state.lobyPass.xp) || 0) < row.xp) {
      toast(`🔒 Bu seviye için ${row.xp} XP gerekiyor.`);
      return;
    }
    if (track === 'pass' && !window.state.lobyPass.active) {
      toast('🔒 Bu ödül Loby Pass sahiplerine özeldir.');
      return;
    }
    const list = track === 'pass' ? window.state.lobyPass.claimedPass : window.state.lobyPass.claimedFree;
    if (list.includes(lvl)) return;
    const reward = track === 'pass' ? row.pass : row.free;
    list.push(lvl);
    if (reward.type === 'gold') {
      me.orbs = (Number(me.orbs) || 0) + reward.amt;
      if (typeof window.addTx === 'function') window.addTx(`Loby Pass Sv.${lvl} (${track === 'pass' ? 'Pass' : 'Ücretsiz'})`, +reward.amt, 'reward');
    } else if (reward.type === 'cosmetic') {
      window.state.ownedCosmetics[reward.id] = {
        slot: (COSMETICS_CATALOG.find(c => c.id === reward.id) || {}).slot || 'frame',
        expiresAtMs: Date.now() + (reward.days || 7) * DAY_MS,
      };
    }
    save();
    rerender();
    toast(`🎁 Ödül alındı: ${reward.label}`);
  }

  function renderLobyPassModalHtml() {
    ensureGrowthState();
    const lp = window.state.lobyPass;
    const xp = Number(lp.xp) || 0;
    const maxXp = LOBY_PASS_REWARDS[LOBY_PASS_REWARDS.length - 1].xp;
    const pct = Math.min(100, Math.round((xp / maxXp) * 100));
    return `
      <div class="sheet-header">
        <div class="sheet-title">🎟️ Aylık Loby Pass</div>
        <button type="button" class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS?.close || '✕'}</button>
      </div>
      <div class="loby-pass-hero">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <b>XP: ${xp} / ${maxXp}</b>
          <span class="badge-pill ${lp.active ? 'emerald' : 'amber'}">${lp.active ? 'PASS AKTİF' : '149,00 ₺ / Ay'}</span>
        </div>
        <div class="lp-progress"><div class="lp-fill" style="width:${pct}%;"></div></div>
        ${!lp.active ? `<button type="button" class="btn-gold" style="width:100%;padding:9px;font-weight:800;" onclick="window.GROWTH.activateLobyPass()">Loby Pass Aç — 149,00 ₺</button>` : ''}
      </div>
      <div class="lp-track-list">
        ${LOBY_PASS_REWARDS.map(r => {
          const unlocked = xp >= r.xp;
          const freeClaimed = lp.claimedFree.includes(r.lvl);
          const passClaimed = lp.claimedPass.includes(r.lvl);
          return `
            <div class="lp-row${unlocked ? ' is-unlocked' : ''}">
              <div class="lp-lvl">Sv.${r.lvl}<br/><small>${r.xp} XP</small></div>
              <button type="button" class="lp-cell ${freeClaimed ? 'is-claimed' : ''}" ${!unlocked || freeClaimed ? 'disabled' : ''} onclick="window.GROWTH.claimPassReward(${r.lvl},'free')">
                <span>Ücretsiz</span><b>${esc(r.free.label)}</b>
              </button>
              <button type="button" class="lp-cell is-pass ${passClaimed ? 'is-claimed' : ''}" ${!unlocked || !lp.active || passClaimed ? 'disabled' : ''} onclick="window.GROWTH.claimPassReward(${r.lvl},'pass')">
                <span>Pass</span><b>${esc(r.pass.label)}</b>
              </button>
            </div>`;
        }).join('')}
      </div>`;
  }

  /* ── 6. Weekly Couples Ranking & Wedding Room Package ──────────────────── */
  function renderWeeklyCouplesRankingHtml() {
    ensureGrowthState();
    const rels = Array.isArray(window.state.relationships) ? window.state.relationships.filter(r => r && r.status !== 'divorced') : [];
    const ranked = rels.map(r => {
      const u1 = window.getUser ? window.getUser(r.users?.[0]) : null;
      const u2 = window.getUser ? window.getUser(r.users?.[1]) : null;
      const mutual = (window.FAMILY && typeof window.FAMILY.getMutualAura === 'function' && u1 && u2)
        ? window.FAMILY.getMutualAura(u1.id, u2.id)
        : 0;
      return { rel: r, u1, u2, mutual };
    }).sort((a, b) => b.mutual - a.mutual).slice(0, 5);
    const medals = ['🥇', '🥈', '🥉', '4.', '5.'];
    return `
      <div class="list-card" style="flex-direction:column;align-items:stretch;gap:8px;padding:12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <b style="font-size:12.5px;color:#fde68a;">🏆 Haftalık En İyi Çiftler</b>
          <button type="button" class="btn-gold" style="padding:5px 9px;font-size:10.5px;" onclick="window.GROWTH.triggerWeddingPackage()">💒 Düğün Paketi (499 ₺)</button>
        </div>
        ${ranked.length ? ranked.map((it, idx) => `
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;color:#e2e8f0;padding:4px 0;border-bottom:1px solid rgba(148,163,184,0.12);">
            <span>${medals[idx]} ${esc(it.u1?.name || 'Üye')} & ${esc(it.u2?.name || 'Üye')}</span>
            <b style="color:#fbbf24;">✨ ${it.mutual.toLocaleString('tr-TR')}</b>
          </div>`).join('') : `<div style="font-size:11.5px;color:#94a3b8;">Henüz sıralamada çift yok. İlk çift siz olun!</div>`}
      </div>`;
  }

  function triggerWeddingPackage(confirmed = false) {
    ensureGrowthState();
    const me = getMe();
    if (!me) return;
    if (!confirmed) {
      openLegalPurchaseConfirm({
        title: 'Düğün Odası Paketi (Sunucu Duyurusu & Kutlama)',
        priceText: '499,00 ₺',
        periodText: 'Tek seferlik',
        onConfirm: () => triggerWeddingPackage(true),
      });
      return;
    }
    window.state.notifications = Array.isArray(window.state.notifications) ? window.state.notifications : [];
    window.state.notifications.unshift({
      id: 'wed_' + Date.now(),
      type: 'wedding_announce',
      text: `💒 ${me.name} özel Düğün Odası Paketini başlattı! Kutlama başladı!`,
      time: typeof window.nowTime === 'function' ? window.nowTime() : 'Şimdi',
      createdAtMs: Date.now(),
      read: false,
    });
    save();
    rerender();
    toast('💒 Düğün Odası Paketi aktif! Sunucu duyurusu ve kutlama yayınlandı.');
  }

  /* ── 7. Creator / Room Owner Economy Card ──────────────────────────────── */
  function renderCreatorEconomyCard() {
    ensureGrowthState();
    const me = getMe();
    if (!me) return '';
    const myRooms = (window.state.rooms || []).filter(r => r && r.ownerId === me.id);
    const totalAura = Number(me.popularity) || 0;
    const tier = totalAura >= 10000 ? 'Elmas Yayıncı' : totalAura >= 2500 ? 'Altın Yayıncı' : totalAura >= 500 ? 'Gümüş Yayıncı' : 'Bronz Yayıncı';
    return `
      <div class="list-card" style="flex-direction:column;align-items:stretch;gap:6px;padding:12px;background:rgba(168,85,247,0.12);border-color:rgba(192,132,252,0.4);">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <b style="font-size:12.5px;color:#fff;">💬 Oda Sahibi Özeti</b>
          <span class="badge-pill amber" style="font-size:10px;">${tier}</span>
        </div>
        <div style="font-size:11.5px;color:#e2e8f0;display:flex;justify-content:space-between;">
          <span>Aktif Odan: <b>${myRooms.length}</b></span>
          <span>Toplam Aura: <b style="color:#fde047;">${totalAura.toLocaleString('tr-TR')}</b></span>
        </div>
        <div style="font-size:10.5px;color:#cbd5f5;">Aktif odalarındaki hediye etkileşiminle yayıncı seviyen ve bonusların yükselir.</div>
      </div>`;
  }

  /* ── 8. Guest Preview Onboarding ───────────────────────────────────────── */
  function enterGuestPreview() {
    window.state = window.state || {};
    window.state.authenticated = true;
    window.state.isGuestPreview = true;
    save();
    rerender();
    toast('👀 Misafir önizleme açıldı! İstediğin zaman giriş yapabilirsin.');
  }

  window.GROWTH = {
    VIP_TIERS,
    COSMETICS_CATALOG,
    LOBY_PASS_REWARDS,
    ensureGrowthState,
    claimWelcomePack,
    renderWelcomePackBanner,
    getUserVipTier,
    activateVipTier,
    renderVipTiersHtml,
    isCosmeticOwned,
    buyCosmetic,
    equipCosmetic,
    renderCosmeticsSection,
    showRoomEntryBanner,
    renderRoomEntryBannerHtml,
    startRoomPkDuel,
    supportPkSide,
    finishPkDuel,
    renderRoomPkBarHtml,
    addLobyPassXp,
    activateLobyPass,
    claimPassReward,
    renderLobyPassModalHtml,
    renderWeeklyCouplesRankingHtml,
    triggerWeddingPackage,
    renderCreatorEconomyCard,
    enterGuestPreview,
  };
})();
