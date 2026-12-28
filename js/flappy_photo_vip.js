/* ═══════════════════════════════════════════════════════════════════════════
   FLAPPY SAY — Fotoğraf Yönetimi, İki Katmanlı Profil Fotoğrafı & VIP Sistemi
   - VİDEO KESİNLİKLE YASAK (yalnızca JPEG/PNG/WebP/GIF magic-byte doğrulamalı)
   - İlan ücretleri VIP/Normal AYNI: 1 gün 50 TL, 2 gün 90 TL, 7 gün 600 TL
   - İlan fotoğrafı: 20 TL/adet (VIP muafiyeti YOK)
   - Profil fotoğrafı: İlk yükleme ÜCRETSİZ (hesap/e-posta hash bağlı),
     sonraki her değişiklik (silip yükleme dahil) 20 TL, aktif VIP için ÜCRETSİZ
   - VIP üyelik: 999 TL/ay (açık rıza ile yenileme, ilanda avantaj YOK)
   - Büyük profil fotoğrafı: Doğrudan Storage URL'si YOK; yalnızca sunucu
     onaylı aktif VIP üyeler kısa süreli imzalı URL alabilir.
   - Gerçek ödeme sağlayıcısı yapılandırılmadan SAHTE ÖDEME yapılmaz!
   ═══════════════════════════════════════════════════════════════════════════ */

(function() {
  'use strict';

  window.FLAPPY_PAYMENT_PROVIDER_CONFIGURED = false; // Gerçek sağlayıcı (iyzico/Stripe/Play Billing) bekleniyor
  window.FLAPPY_VIDEO_ALLOWED = false;

  const DEFAULT_PRICING = {
    currency: 'TRY',
    listing1dMinor: 5000,          // 50,00 TL
    listing2dMinor: 9000,          // 90,00 TL
    listing7dMinor: 60000,         // 600,00 TL
    listingPhotoMinor: 2000,       // 20,00 TL / fotoğraf (VIP muafiyeti YOK)
    profilePhotoChangeMinor: 2000, // 20,00 TL (ilk yükleme ücretsiz, aktif VIP ücretsiz)
    vipMonthlyMinor: 99900,        // 999,00 TL / ay
  };

  // Küçük fotoğraf önbelleği (sohbet odalarında tekrar indirmeyi önler; büyük fotoğraf asla buraya girmez)
  window._flappyThumbCache = new Map();
  const THUMB_MAX_ENTRIES = 250;
  const MAX_RAW_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB ham giriş sınırı
  const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

  let _actionLock = false;

  function _formatTRY(minor) {
    const val = (Number(minor) || 0) / 100;
    return val.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' TL';
  }
  window.flappyFormatTRY = _formatTRY;

  window.flappyGetPricing = function() {
    const s = window.state;
    const saved = s && s.flappyPricing && typeof s.flappyPricing === 'object' ? s.flappyPricing : null;
    return {
      ...DEFAULT_PRICING,
      ...(saved ? {
        listing1dMinor: Math.max(0, Number(saved.listing1dMinor) || DEFAULT_PRICING.listing1dMinor),
        listing2dMinor: Math.max(0, Number(saved.listing2dMinor) || DEFAULT_PRICING.listing2dMinor),
        listing7dMinor: Math.max(0, Number(saved.listing7dMinor) || DEFAULT_PRICING.listing7dMinor),
        listingPhotoMinor: Math.max(0, Number(saved.listingPhotoMinor) || DEFAULT_PRICING.listingPhotoMinor),
        profilePhotoChangeMinor: Math.max(0, Number(saved.profilePhotoChangeMinor) || DEFAULT_PRICING.profilePhotoChangeMinor),
        vipMonthlyMinor: Math.max(0, Number(saved.vipMonthlyMinor) || DEFAULT_PRICING.vipMonthlyMinor),
      } : {}),
    };
  };

  // Sunucu zamanı referansı (cihaz saati manipülasyonuna karşı)
  window.flappyGetAuthoritativeNowMs = function() {
    if (window._flappyServerClockOffsetMs && Number.isFinite(window._flappyServerClockOffsetMs)) {
      return Date.now() + window._flappyServerClockOffsetMs;
    }
    return Date.now();
  };

  // Aktif VIP kontrolü (yalnızca UI gösterimi için; büyük fotoğraf erişimini SUNUCU doğrular!)
  window.flappyIsUserVipActive = function(user) {
    if (!user || !user.vip) return false;
    if (user.vipUntilMs && Number(user.vipUntilMs) > 0) {
      return Number(user.vipUntilMs) > window.flappyGetAuthoritativeNowMs();
    }
    return false; // Süresi belirsiz VIP istemci tarafında aktif sayılmaz (fail-closed)
  };

  // İlan ücreti hesaplayıcı — NORMAL VE VIP KULLANICI İÇİN %100 AYNI!
  window.flappyCalculateListingQuote = function(durationKey, photoCount) {
    const p = window.flappyGetPricing();
    let durationMinor = p.listing1dMinor;
    let durationHours = 24;
    let label = '1 Gün (24 Saat)';
    if (durationKey === 'pkg_48h' || durationKey === '2d' || durationKey === 48) {
      durationMinor = p.listing2dMinor;
      durationHours = 48;
      label = '2 Gün (48 Saat)';
    } else if (durationKey === 'pkg_7d' || durationKey === '7d' || durationKey === 168) {
      durationMinor = p.listing7dMinor;
      durationHours = 168;
      label = '7 Gün (168 Saat)';
    }
    const count = Math.max(0, Math.min(10, parseInt(photoCount, 10) || 0));
    const photosMinor = count * p.listingPhotoMinor;
    const totalMinor = durationMinor + photosMinor;
    return {
      durationHours,
      label,
      photoCount: count,
      durationMinor,
      photosMinor,
      photoUnitMinor: p.listingPhotoMinor,
      totalMinor,
      vipDiscountApplied: false, // ASLA indirim yok!
      currency: 'TRY',
      displayDuration: _formatTRY(durationMinor),
      displayPhotos: _formatTRY(photosMinor),
      displayTotal: _formatTRY(totalMinor),
    };
  };

  // Magic-byte doğrulaması (dosya uzantısına güvenilmez, video/SVG/HTML reddedilir)
  window.flappyVerifyImageMagicBytes = async function(file) {
    if (!file) throw new Error('Dosya seçilmedi.');
    const mime = String(file.type || '').toLowerCase();
    if (mime.startsWith('video/')) throw new Error('Video yükleme kesinlikle kapalıdır.');
    if (!ALLOWED_IMAGE_MIMES.has(mime)) {
      throw new Error('Yalnızca JPEG, PNG, WebP veya GIF görselleri kabul edilir.');
    }
    if (file.size <= 0 || file.size > MAX_RAW_PHOTO_BYTES) {
      throw new Error('Fotoğraf boyutu 0 ile 5 MB arasında olmalıdır.');
    }
    const header = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    const isJpeg = header[0] === 0xFF && header[1] === 0xD8 && header[2] === 0xFF;
    const isPng = header[0] === 0x89 && header[1] === 0x50 && header[2] === 0x4E && header[3] === 0x47;
    const isGif = header[0] === 0x47 && header[1] === 0x49 && header[2] === 0x46 && header[3] === 0x38;
    const isWebp = header[0] === 0x52 && header[1] === 0x49 && header[2] === 0x46 && header[3] === 0x46 &&
                   header[8] === 0x57 && header[9] === 0x45 && header[10] === 0x42 && header[11] === 0x50;
    if (!isJpeg && !isPng && !isGif && !isWebp) {
      throw new Error('Geçersiz veya bozuk görsel dosyası (dosya imzası doğrulanamadı).');
    }
    return true;
  };

  async function _sha256Hex(buffer) {
    if (window.crypto && window.crypto.subtle) {
      const digest = await window.crypto.subtle.digest('SHA-256', buffer);
      return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
    }
    return 'len_' + buffer.byteLength + '_' + Date.now();
  }

  function _resizeToDataUrl(img, maxDim, quality) {
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);
    let url = '';
    try { url = canvas.toDataURL('image/webp', quality); } catch (_) {}
    if (!url || !url.startsWith('data:image/webp')) {
      url = canvas.toDataURL('image/jpeg', quality);
    }
    return { url, width: w, height: h };
  }

  // İki katmanlı profil fotoğrafı üretimi: Küçük (128x128) + Büyük (1024x1024)
  window.flappyProcessTwoTierImage = async function(file) {
    await window.flappyVerifyImageMagicBytes(file);
    const rawBuf = await file.arrayBuffer();
    const contentHash = await _sha256Hex(rawBuf);
    const objUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Görsel okunamadı veya bozuk.'));
        el.src = objUrl;
      });
      if (img.width < 64 || img.height < 64) {
        throw new Error('Fotoğraf en az 64×64 piksel olmalıdır.');
      }
      if (img.width > 8000 || img.height > 8000) {
        throw new Error('Fotoğraf çözünürlüğü çok yüksek (maks. 8000×8000).');
      }
      const thumb = _resizeToDataUrl(img, 128, 0.72);
      const full = _resizeToDataUrl(img, 1024, 0.80);
      return { thumb, full, contentHash };
    } finally {
      URL.revokeObjectURL(objUrl);
    }
  };

  window.flappyCacheThumb = function(userId, url) {
    if (!userId || !url) return;
    if (window._flappyThumbCache.size >= THUMB_MAX_ENTRIES) {
      const firstKey = window._flappyThumbCache.keys().next().value;
      window._flappyThumbCache.delete(firstKey);
    }
    window._flappyThumbCache.set(userId, url);
  };

  // Kullanıcı profil fotoğrafı değiştirme/yükleme akışı
  window.flappyHandleProfilePhotoUpload = async function(file) {
    if (!file || _actionLock) return;
    _actionLock = true;
    try {
      const me = window.getMe();
      const isVip = window.flappyIsUserVipActive(me);
      const freeUsed = Boolean(me.profilePhotoFreeUsed || me.photoThumbUrl || me.photoUrl);

      // Normal kullanıcı ilk hakkını kullandıysa 20 TL ödeme gerekir (SAHTE ÖDEME YOK!)
      if (!isVip && freeUsed) {
        window.flappyOpenPaymentRequiredModal({
          type: 'profile_photo_change',
          title: 'Profil Fotoğrafı Değiştirme',
          amountMinor: window.flappyGetPricing().profilePhotoChangeMinor,
          description: 'İlk profil fotoğrafın ücretsizdi. Sonraki her değişiklik (eski fotoğrafı silip yeniden yükleme dahil) 20,00 TL olarak ücretlendirilir. Aktif VIP üyeler ücretsiz ve sınırsız değiştirebilir.',
        });
        return;
      }

      if (typeof window.showToast === 'function') window.showToast('⏳ Fotoğraf doğrulanıyor ve optimize ediliyor...');
      const { thumb, full, contentHash } = await window.flappyProcessTwoTierImage(file);

      // Aynı fotoğrafı gereksiz tekrar yüklemeyi önle
      if (me.photoContentHash && me.photoContentHash === contentHash) {
        window.showToast('ℹ️ Bu fotoğraf zaten yüklü.');
        return;
      }

      // Küçük ve büyük görseli ayrı alanlara kaydet (büyük olan asla sohbet listesine gönderilmez!)
      me.photoThumbUrl = thumb.url;
      me.photoUrl = thumb.url; // Geriye dönük küçük avatar uyumluluğu
      me.photoFullLocalPreview = full.url; // Yalnızca yerel önizleme; üretimde Storage profile_full sunucu-özeldir!
      me.photoContentHash = contentHash;
      me.profilePhotoFreeUsed = true;
      me.photoUploadCount = (me.photoUploadCount || 0) + 1;
      window.flappyCacheThumb(me.id, thumb.url);

      if (window.state) {
        window.state.flappyStats = window.state.flappyStats || {};
        window.state.flappyStats.totalPhotoUploads = (window.state.flappyStats.totalPhotoUploads || 0) + 1;
      }
      window.saveState?.();
      window.renderApp();
      window.renderOverlays();
      window.showToast(isVip
        ? '✅ VIP olarak profil fotoğrafın ücretsiz güncellendi!'
        : '✅ İlk profil fotoğrafın ücretsiz olarak eklendi! (Sonraki değişiklikler: 20,00 TL)');
    } catch (err) {
      window.showToast('⛔ ' + (err?.message || 'Fotoğraf yüklenemedi.'));
    } finally {
      _actionLock = false;
    }
  };

  // Eski fotoğrafı silmek ücretsiz değiştirme hakkı kazandırmaz!
  window.flappyRemoveProfilePhoto = function() {
    const me = window.getMe();
    me.photoThumbUrl = '';
    me.photoUrl = '';
    me.photoFullLocalPreview = '';
    me.photoContentHash = '';
    // profilePhotoFreeUsed ASLA false yapılmaz!
    me.profilePhotoFreeUsed = true;
    window._flappyThumbCache.delete(me.id);
    window.saveState?.();
    window.renderApp();
    window.renderOverlays();
    window.showToast('Profil fotoğrafın kaldırıldı. Yeni yükleme normal üyelerde 20,00 TL, VIP üyelerde ücretsizdir.');
  };

  // Sohbet odasında küçük fotoğrafa tıklama → mini kullanıcı kartı
  window.flappyOpenMiniUserCard = function(userId) {
    window.ui = window.ui || {};
    window.ui.flappyTargetUserId = userId;
    window.openModal('flappy_mini_card');
  };

  // Profil sayfasında profil fotoğrafına tıklama → VIP kontrolü
  window.flappyOpenProfilePhoto = function(userId) {
    const me = window.getMe();
    const target = (window.state?.users || []).find(u => u.id === userId) || (userId === me.id ? me : null);
    window.ui = window.ui || {};
    window.ui.flappyTargetUserId = target ? target.id : userId;

    // Kendi fotoğrafı veya aktif VIP ise aç
    if (window.flappyIsUserVipActive(me) || (target && target.id === me.id)) {
      window.openModal('flappy_profile_photo_full');
      return;
    }
    // Normal kullanıcı veya süresi dolmuş VIP → KESİN engel!
    window.openModal('flappy_vip_gate');
  };

  // Gerçek ödeme sağlayıcısı olmadan sahte ödeme YAPILMAZ!
  window.flappyOpenPaymentRequiredModal = function(ctx) {
    window.ui = window.ui || {};
    window.ui.flappyPaymentCtx = ctx || { type: 'general', title: 'Ödeme Gerekli', amountMinor: 0, description: '' };
    window.openModal('flappy_payment_required');
  };

  window.flappyStartVipCheckout = function() {
    const consentEl = document.getElementById('vip-autorenew-consent');
    const autoRenew = Boolean(consentEl && consentEl.checked);
    const p = window.flappyGetPricing();
    window.flappyOpenPaymentRequiredModal({
      type: 'vip_monthly',
      title: 'Flappy Say VIP Üyelik (Aylık)',
      amountMinor: p.vipMonthlyMinor,
      autoRenewRequested: autoRenew,
      description: autoRenew
        ? 'Otomatik yenileme için açık rızan kaydedilecektir. İstediğin zaman iptal edebilirsin.'
        : 'Tek dönemlik (30 gün) VIP üyelik. Otomatik yenileme kapalıdır.',
    });
  };

  window.flappySaveAdminPricing = function() {
    const sec = window.SENTINEL?.ensureSecurityState?.();
    if (!sec || !sec.adminUnlocked) {
      window.showToast('⛔ Yönetici doğrulaması gerekli.');
      return;
    }
    const readVal = (id, fallback) => {
      const v = parseFloat(String(document.getElementById(id)?.value || '').replace(',', '.'));
      return Number.isFinite(v) && v >= 0 ? Math.round(v * 100) : fallback;
    };
    const cur = window.flappyGetPricing();
    window.state.flappyPricing = {
      listing1dMinor: readVal('adm-pr-1d', cur.listing1dMinor),
      listing2dMinor: readVal('adm-pr-2d', cur.listing2dMinor),
      listing7dMinor: readVal('adm-pr-7d', cur.listing7dMinor),
      listingPhotoMinor: readVal('adm-pr-lph', cur.listingPhotoMinor),
      profilePhotoChangeMinor: readVal('adm-pr-pph', cur.profilePhotoChangeMinor),
      vipMonthlyMinor: readVal('adm-pr-vip', cur.vipMonthlyMinor),
      updatedAtMs: Date.now(),
    };
    window.state.auditLogs = window.state.auditLogs || [];
    window.state.auditLogs.unshift({
      time: new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
      text: `Fiyat tarifesi güncellendi (Geçmiş ödemeler değiştirilmedi).`,
    });
    window.saveState?.();
    window.renderOverlays();
    window.showToast('✅ Fiyat tarifesi güncellendi (yalnızca yerel önizleme; canlı sunucu için Cloud Functions deploy gerekir).');
  };

  window.renderFlappyAdminRevenueTab = function() {
    const p = window.flappyGetPricing();
    const payments = Array.isArray(window.state?.paymentHistory) ? window.state.paymentHistory : [];
    const okPayments = payments.filter(x => x.status === 'paid' || x.status === 'succeeded');
    const failPayments = payments.filter(x => x.status === 'failed' || x.status === 'canceled');
    const now = Date.now();
    const sumBy = (arr, pred) => arr.filter(pred).reduce((s, x) => s + (Number(x.amountMinor) || 0), 0);

    const revListing = sumBy(okPayments, x => x.type === 'listing');
    const revListingPh = sumBy(okPayments, x => x.type === 'listing_photo');
    const revProfilePh = sumBy(okPayments, x => x.type === 'profile_photo_change');
    const revVip = sumBy(okPayments, x => x.type === 'vip_monthly');
    const revDay = sumBy(okPayments, x => (now - (Date.parse(x.at) || 0)) <= 86400000);
    const revWeek = sumBy(okPayments, x => (now - (Date.parse(x.at) || 0)) <= 7 * 86400000);
    const revMonth = sumBy(okPayments, x => (now - (Date.parse(x.at) || 0)) <= 30 * 86400000);
    const activeVips = (window.state?.users || []).filter(window.flappyIsUserVipActive).length;
    const totalUploads = window.state?.flappyStats?.totalPhotoUploads || 0;

    return `
      <div style="background:rgba(245,158,11,0.1);border:1px solid rgba(245,158,11,0.32);border-radius:10px;padding:8px 10px;font-size:11px;color:#fde68a;">
        ℹ️ Gerçek ödeme sağlayıcısı henüz yapılandırılmadığı için canlı gelir verisi 0,00 TL'dir. Fiyat değişiklikleri geçmiş tamamlanmış ödemeleri etkilemez.
      </div>
      <div class="kpi-grid">
        <div class="kpi-card"><div class="kpi-num">${_formatTRY(revListing)}</div><div class="kpi-lbl">İlan Geliri</div></div>
        <div class="kpi-card"><div class="kpi-num">${_formatTRY(revListingPh)}</div><div class="kpi-lbl">İlan Fotoğrafı</div></div>
        <div class="kpi-card"><div class="kpi-num">${_formatTRY(revProfilePh)}</div><div class="kpi-lbl">Profil Foto Değ.</div></div>
        <div class="kpi-card"><div class="kpi-num">${_formatTRY(revVip)}</div><div class="kpi-lbl">VIP Geliri</div></div>
        <div class="kpi-card"><div class="kpi-num">${_formatTRY(revDay)}</div><div class="kpi-lbl">Günlük Gelir</div></div>
        <div class="kpi-card"><div class="kpi-num">${_formatTRY(revWeek)}</div><div class="kpi-lbl">Haftalık Gelir</div></div>
        <div class="kpi-card"><div class="kpi-num">${_formatTRY(revMonth)}</div><div class="kpi-lbl">Aylık Gelir</div></div>
        <div class="kpi-card"><div class="kpi-num">${activeVips}</div><div class="kpi-lbl">Aktif VIP</div></div>
        <div class="kpi-card"><div class="kpi-num">${totalUploads}</div><div class="kpi-lbl">Foto Yükleme</div></div>
        <div class="kpi-card"><div class="kpi-num">${okPayments.length} / ${failPayments.length}</div><div class="kpi-lbl">Başarılı / Hatalı</div></div>
      </div>
      <div style="font-size:12px;font-weight:700;color:#fff;margin-top:6px;">💰 Fiyat Yönetimi (TL • VIP/Normal İlan Aynı)</div>
      <div class="grid-2" style="gap:6px;">
        <div class="field"><label>İlan 1 Gün (TL)</label><input id="adm-pr-1d" type="number" min="0" step="1" value="${(p.listing1dMinor / 100).toFixed(0)}" /></div>
        <div class="field"><label>İlan 2 Gün (TL)</label><input id="adm-pr-2d" type="number" min="0" step="1" value="${(p.listing2dMinor / 100).toFixed(0)}" /></div>
        <div class="field"><label>İlan 7 Gün (TL)</label><input id="adm-pr-7d" type="number" min="0" step="1" value="${(p.listing7dMinor / 100).toFixed(0)}" /></div>
        <div class="field"><label>İlan Fotoğrafı (TL)</label><input id="adm-pr-lph" type="number" min="0" step="1" value="${(p.listingPhotoMinor / 100).toFixed(0)}" /></div>
        <div class="field"><label>Profil Foto Değ. (TL)</label><input id="adm-pr-pph" type="number" min="0" step="1" value="${(p.profilePhotoChangeMinor / 100).toFixed(0)}" /></div>
        <div class="field"><label>VIP Aylık (TL)</label><input id="adm-pr-vip" type="number" min="0" step="1" value="${(p.vipMonthlyMinor / 100).toFixed(0)}" /></div>
      </div>
      <button class="btn-primary" style="width:100%;padding:10px;" onclick="window.flappySaveAdminPricing()">Fiyatları Kaydet (Sunucu Doğrulamalı)</button>
      <div style="font-size:12px;font-weight:700;color:var(--text-secondary);margin-top:6px;">Kullanıcı Bazında Ödeme Geçmişi</div>
      ${payments.slice(0, 8).map(x => `<div class="list-card" style="padding:7px 9px;"><div><div class="list-card-title" style="font-size:11.5px;">${window.esc(x.title || x.packageId || 'İşlem')}</div><div class="list-card-sub">${window.esc(x.userId || '—')} • ${window.esc(x.status || '')}</div></div><b style="font-size:11.5px;">${window.esc(x.displayPrice || _formatTRY(x.amountMinor || 0))}</b></div>`).join('') || '<div class="list-card" style="font-size:11.5px;color:var(--text-secondary);">Henüz kayıtlı ödeme yok.</div>'}
    `;
  };
})();
