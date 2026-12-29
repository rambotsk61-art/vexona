/* ═══════════════════════════════════════════════════════════════════════════
   LOBIYOGO — Unified Real Voice Message Engine (Rooms & DMs)
   - Real MediaRecorder + getUserMedia (no fake simulation)
   - Dynamic MIME selection (opus/webm, mp4, ogg) — strictly AUDIO ONLY
   - Max duration: 60s • Max size: 2 MB
   - Single active recorder & single active Audio player (no overlap)
   - Clean cancel (discards chunks, releases mic tracks, creates no file)
   - Firebase Storage upload with progress & retry (graceful local fallback)
   - Safe resource & ObjectURL cleanup on exit/unmount/tab close
   ═══════════════════════════════════════════════════════════════════════════ */
(function() {
  const MAX_DURATION_SEC = 60;
  const MAX_FILE_BYTES = 2 * 1024 * 1024; // 2 MB
  const MAX_UPLOAD_RETRIES = 2;

  const MIME_CANDIDATES = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];

  const vState = {
    // Recorder
    recording: false,
    uploading: false,
    uploadProgress: 0,
    scope: null,      // 'dm' | 'room'
    targetId: null,   // peerUid or roomId
    mediaStream: null,
    recorder: null,
    mimeType: '',
    chunks: [],
    startedAtMs: 0,
    elapsedSec: 0,
    timerId: null,
    cancelRequested: false,
    lastError: null,

    // Player (single global instance)
    audioEl: null,
    playingId: null,
    loadingId: null,
    errorId: null,
    errorText: '',
    currentSec: 0,
    totalSec: 0,
    paused: true,
    rafId: null,

    // Object URL tracking for leak-free cleanup
    objectUrls: new Map(), // msgId -> blobUrl
  };

  function formatSec(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${String(r).padStart(2, '0')}`;
  }

  function pickSupportedMimeType() {
    if (typeof MediaRecorder === 'undefined') return '';
    if (typeof MediaRecorder.isTypeSupported !== 'function') return 'audio/webm';
    for (const mime of MIME_CANDIDATES) {
      try {
        if (MediaRecorder.isTypeSupported(mime)) return mime;
      } catch (_) {}
    }
    return '';
  }

  function mimeToExt(mime) {
    const m = String(mime || '').toLowerCase();
    if (m.includes('mp4') || m.includes('m4a') || m.includes('aac')) return 'm4a';
    if (m.includes('ogg')) return 'ogg';
    return 'webm';
  }

  function isSafeAudioUrl(url) {
    const s = String(url || '').trim();
    if (!s) return false;
    return /^(blob:|https:\/\/firebasestorage\.googleapis\.com\/|https:\/\/storage\.googleapis\.com\/)/i.test(s);
  }

  function stopMicStream() {
    if (vState.mediaStream) {
      try {
        vState.mediaStream.getTracks().forEach(t => {
          try { t.stop(); } catch (_) {}
        });
      } catch (_) {}
      vState.mediaStream = null;
    }
  }

  function clearRecordTimer() {
    if (vState.timerId) {
      clearInterval(vState.timerId);
      vState.timerId = null;
    }
  }

  function resetRecorderState() {
    clearRecordTimer();
    stopMicStream();
    vState.recorder = null;
    vState.recording = false;
    vState.chunks = [];
    vState.startedAtMs = 0;
    vState.elapsedSec = 0;
    vState.cancelRequested = false;
  }

  function safeRenderOverlays() {
    if (typeof window.renderOverlays === 'function') window.renderOverlays();
  }

  function safeToast(msg) {
    if (typeof window.showToast === 'function') window.showToast(msg);
  }

  function updateLiveTimerDom() {
    const el = document.getElementById('voice-rec-timer');
    if (el) el.textContent = formatSec(vState.elapsedSec);
    const bar = document.getElementById('voice-rec-progress');
    if (bar) bar.style.width = `${Math.min(100, Math.round((vState.elapsedSec / MAX_DURATION_SEC) * 100))}%`;
  }

  function mapMicError(err) {
    const name = err && err.name ? String(err.name) : '';
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
      return 'Mikrofon izni reddedildi. Lütfen cihaz/tarayıcı ayarlarından izin ver.';
    }
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      return 'Cihazda kullanılabilir bir mikrofon bulunamadı.';
    }
    if (name === 'NotReadableError' || name === 'TrackStartError') {
      return 'Mikrofon başka bir uygulama tarafından kullanılıyor.';
    }
    if (name === 'SecurityError') {
      return 'Ses kaydı için güvenli bağlantı (HTTPS) gerekiyor.';
    }
    return 'Ses kaydı başlatılamadı. Lütfen tekrar dene.';
  }

  function revokeObjectUrl(msgId) {
    if (!msgId) return;
    const u = vState.objectUrls.get(msgId);
    if (u) {
      try { URL.revokeObjectURL(u); } catch (_) {}
      vState.objectUrls.delete(msgId);
    }
  }

  function revokeAllObjectUrls() {
    for (const [, u] of vState.objectUrls.entries()) {
      try { URL.revokeObjectURL(u); } catch (_) {}
    }
    vState.objectUrls.clear();
  }

  function stopPlayer(silent = false) {
    if (vState.audioEl) {
      try {
        vState.audioEl.pause();
        vState.audioEl.removeAttribute('src');
        vState.audioEl.load();
      } catch (_) {}
      vState.audioEl = null;
    }
    vState.playingId = null;
    vState.loadingId = null;
    vState.currentSec = 0;
    vState.totalSec = 0;
    vState.paused = true;
    if (!silent) safeRenderOverlays();
  }

  function updatePlayerDom(msgId) {
    const root = document.querySelector(`[data-voice-player="${msgId}"]`);
    if (!root) return;
    const curEl = root.querySelector('.vp-cur-time');
    if (curEl) curEl.textContent = formatSec(vState.currentSec);
    const durEl = root.querySelector('.vp-dur-time');
    if (durEl && vState.totalSec > 0) durEl.textContent = formatSec(vState.totalSec);
    const seek = root.querySelector('.vp-seek');
    if (seek && vState.totalSec > 0) {
      const pct = Math.min(100, Math.max(0, (vState.currentSec / vState.totalSec) * 100));
      seek.value = String(pct);
    }
  }

  function getMessageById(msgId) {
    if (!window.state) return null;
    for (const c of (window.state.conversations || [])) {
      const m = (c.messages || []).find(x => x && x.id === msgId);
      if (m) return m;
    }
    for (const r of (window.state.rooms || [])) {
      const m = (r.messages || []).find(x => x && x.id === msgId);
      if (m) return m;
    }
    return null;
  }

  /* ── Recording API ─────────────────────────────────────────────────────── */
  async function startVoiceRecording(scope, targetId) {
    if (vState.recording || vState.uploading) {
      safeToast('⏳ Zaten devam eden bir ses kaydı veya yükleme var.');
      return false;
    }
    if (!scope || !targetId) return false;
    if (scope === 'dm' && typeof window.isDmBlockedBetween === 'function' && window.isDmBlockedBetween(targetId)) {
      safeToast('⛔ Bu kullanıcıyla mesajlaşma engellendi.');
      return false;
    }
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function' || typeof MediaRecorder === 'undefined') {
      vState.lastError = 'unsupported';
      safeToast('⚠️ Bu cihaz veya tarayıcı ses kaydını desteklemiyor.');
      return false;
    }

    stopPlayer(true);

    const mimeType = pickSupportedMimeType();
    if (!mimeType) {
      vState.lastError = 'unsupported_mime';
      safeToast('⚠️ Uygun ses kayıt formatı bulunamadı.');
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      vState.mediaStream = stream;
      vState.mimeType = mimeType;
      vState.scope = scope;
      vState.targetId = targetId;
      vState.chunks = [];
      vState.cancelRequested = false;
      vState.lastError = null;

      let recorder;
      try {
        recorder = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 32000 });
      } catch (_) {
        recorder = new MediaRecorder(stream);
        vState.mimeType = recorder.mimeType || mimeType;
      }

      vState.recorder = recorder;
      vState.recording = true;
      vState.startedAtMs = Date.now();
      vState.elapsedSec = 0;

      recorder.ondataavailable = (ev) => {
        if (ev && ev.data && ev.data.size > 0 && !vState.cancelRequested) {
          vState.chunks.push(ev.data);
        }
      };

      recorder.onerror = () => {
        vState.lastError = 'recorder_error';
        resetRecorderState();
        safeToast('⚠️ Ses kaydı sırasında hata oluştu.');
        safeRenderOverlays();
      };

      recorder.onstop = async () => {
        const wasCancelled = vState.cancelRequested;
        const durationSec = Math.max(1, Math.min(MAX_DURATION_SEC, Math.round((Date.now() - vState.startedAtMs) / 1000)));
        const recMime = (vState.recorder && vState.recorder.mimeType) || vState.mimeType || 'audio/webm';
        const finalChunks = vState.chunks.slice();
        const recScope = vState.scope;
        const recTargetId = vState.targetId;

        resetRecorderState();

        if (wasCancelled || !finalChunks.length) {
          vState.scope = null;
          vState.targetId = null;
          safeRenderOverlays();
          return;
        }

        const blob = new Blob(finalChunks, { type: recMime });
        if (blob.size <= 0) {
          safeToast('⚠️ Kayıt boş olduğu için gönderilmedi.');
          safeRenderOverlays();
          return;
        }
        if (blob.size > MAX_FILE_BYTES) {
          safeToast(`⚠️ Ses dosyası çok büyük (en fazla ${(MAX_FILE_BYTES / (1024 * 1024)).toFixed(0)} MB).`);
          safeRenderOverlays();
          return;
        }

        await finalizeAndSendVoiceBlob({
          blob,
          durationSec,
          mimeType: recMime,
          scope: recScope,
          targetId: recTargetId,
        });
      };

      recorder.start(250);
      clearRecordTimer();
      vState.timerId = setInterval(() => {
        if (!vState.recording) {
          clearRecordTimer();
          return;
        }
        vState.elapsedSec = Math.min(MAX_DURATION_SEC, Math.floor((Date.now() - vState.startedAtMs) / 1000));
        updateLiveTimerDom();
        if (vState.elapsedSec >= MAX_DURATION_SEC) {
          safeToast('⏱️ Maksimum 60 saniye kayda ulaşıldı, gönderiliyor...');
          stopAndSendVoiceRecording();
        }
      }, 250);

      if (typeof window.vibrateTap === 'function') window.vibrateTap(12);
      safeRenderOverlays();
      return true;
    } catch (err) {
      vState.lastError = err && err.name ? err.name : 'mic_error';
      resetRecorderState();
      safeToast(`🎤 ${mapMicError(err)}`);
      safeRenderOverlays();
      return false;
    }
  }

  function cancelVoiceRecording() {
    if (!vState.recording && !vState.recorder) return;
    vState.cancelRequested = true;
    const rec = vState.recorder;
    clearRecordTimer();
    if (rec && rec.state !== 'inactive') {
      try { rec.stop(); } catch (_) { resetRecorderState(); }
    } else {
      resetRecorderState();
    }
    safeToast('🗑️ Ses kaydı iptal edildi.');
    safeRenderOverlays();
  }

  function stopAndSendVoiceRecording() {
    if (!vState.recording || !vState.recorder) return;
    const rec = vState.recorder;
    vState.cancelRequested = false;
    clearRecordTimer();
    if (rec.state !== 'inactive') {
      try { rec.stop(); } catch (_) {
        resetRecorderState();
        safeToast('⚠️ Kayıt durdurulamadı.');
        safeRenderOverlays();
      }
    }
  }

  async function uploadWithRetry(blob, meta, onProgress) {
    if (!window.LOBI_FIREBASE || typeof window.LOBI_FIREBASE.uploadVoiceMessage !== 'function') {
      return { ok: false, reason: 'storage_unavailable' };
    }
    let lastRes = { ok: false, reason: 'unknown' };
    for (let attempt = 0; attempt <= MAX_UPLOAD_RETRIES; attempt++) {
      try {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          return { ok: false, reason: 'offline' };
        }
        const res = await window.LOBI_FIREBASE.uploadVoiceMessage(blob, meta, onProgress);
        if (res && res.ok) return res;
        lastRes = res || lastRes;
      } catch (err) {
        lastRes = { ok: false, reason: err instanceof Error ? err.message : String(err) };
      }
      if (attempt < MAX_UPLOAD_RETRIES) {
        await new Promise(r => setTimeout(r, 600 * (attempt + 1)));
      }
    }
    return lastRes;
  }

  async function finalizeAndSendVoiceBlob({ blob, durationSec, mimeType, scope, targetId }) {
    const msgId = `vn_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const ext = mimeToExt(mimeType);
    const durLabel = formatSec(durationSec);
    const me = typeof window.getMe === 'function' ? window.getMe() : { name: 'Oyuncu' };

    vState.uploading = true;
    vState.uploadProgress = 0;
    vState.scope = scope;
    vState.targetId = targetId;
    safeRenderOverlays();

    let audioUrl = '';
    let audioPath = '';
    let storageSynced = false;

    const upRes = await uploadWithRetry(
      blob,
      { msgId, ext, mimeType, scope, targetId, fileSize: blob.size },
      (pct) => {
        vState.uploadProgress = Math.max(0, Math.min(100, Math.round(pct)));
        const pEl = document.getElementById('voice-upload-pct');
        if (pEl) pEl.textContent = `${vState.uploadProgress}%`;
      }
    );

    if (upRes && upRes.ok && isSafeAudioUrl(upRes.url)) {
      audioUrl = upRes.url;
      audioPath = upRes.path || '';
      storageSynced = true;
    } else {
      // Fallback: local ObjectURL so playback genuinely works offline / pre-Blaze
      audioUrl = URL.createObjectURL(blob);
      vState.objectUrls.set(msgId, audioUrl);
      if (upRes && upRes.reason === 'offline') {
        safeToast('📡 Çevrimdışı: Ses kaydı yalnızca bu oturumda yerel olarak kaydedildi.');
      }
    }

    const msgObj = {
      id: msgId,
      from: 'me',
      author: me?.name || 'Oyuncu',
      type: 'voice',
      duration: durLabel,
      durationSec,
      audioUrl,
      audioPath,
      mimeType: String(mimeType || 'audio/webm').split(';')[0],
      fileSize: blob.size,
      storageSynced,
      text: `Sesli mesaj (${durLabel})`,
      time: typeof window.nowTime === 'function' ? window.nowTime() : '',
      createdAtMs: Date.now(),
    };

    if (scope === 'dm') {
      if (typeof window.isDmBlockedBetween === 'function' && window.isDmBlockedBetween(targetId)) {
        revokeObjectUrl(msgId);
        vState.uploading = false;
        vState.scope = null;
        vState.targetId = null;
        safeToast('⛔ Bu kullanıcıyla mesajlaşma engellendi.');
        safeRenderOverlays();
        return;
      }
      let conv = (window.state.conversations || []).find(c => c.userId === targetId);
      if (!conv) {
        conv = { id: 'c_' + targetId, userId: targetId, unread: 0, request: false, messages: [] };
        window.state.conversations.unshift(conv);
      }
      conv.request = false;
      if (!conv.messages.some(m => m && m.id === msgId)) {
        conv.messages.push(msgObj);
      }
      if (storageSynced && window.LOBI_FIREBASE && typeof window.LOBI_FIREBASE.sendDmMessageToFirestore === 'function') {
        await window.LOBI_FIREBASE.sendDmMessageToFirestore(targetId, msgObj);
      }
    } else if (scope === 'room') {
      const room = (window.state.rooms || []).find(r => r && r.id === targetId);
      if (room) {
        room.messages = Array.isArray(room.messages) ? room.messages : [];
        if (!room.messages.some(m => m && m.id === msgId)) {
          room.messages.push(msgObj);
        }
        if (storageSynced && window.LOBI_FIREBASE && typeof window.LOBI_FIREBASE.sendRoomMessageToFirestore === 'function') {
          await window.LOBI_FIREBASE.sendRoomMessageToFirestore(targetId, msgObj);
        }
      }
    }

    vState.uploading = false;
    vState.uploadProgress = 0;
    vState.scope = null;
    vState.targetId = null;
    if (typeof window.saveVexonaState === 'function') window.saveVexonaState();
    safeRenderOverlays();
    if (typeof window.vibrateTap === 'function') window.vibrateTap(14);
  }

  /* ── Player API (Single Global Audio Instance) ─────────────────────────── */
  function toggleVoicePlay(msgId) {
    if (!msgId) return;
    if (vState.playingId === msgId && vState.audioEl) {
      if (vState.audioEl.paused) {
        vState.audioEl.play().then(() => {
          vState.paused = false;
          safeRenderOverlays();
        }).catch(() => {
          vState.errorId = msgId;
          vState.errorText = 'Ses dosyası oynatılamadı.';
          stopPlayer(false);
        });
      } else {
        vState.audioEl.pause();
        vState.paused = true;
        safeRenderOverlays();
      }
      return;
    }

    const msg = getMessageById(msgId);
    const url = msg && (vState.objectUrls.get(msgId) || msg.audioUrl);
    if (!url || !isSafeAudioUrl(url)) {
      vState.errorId = msgId;
      vState.errorText = 'Ses dosyası bulunamadı veya erişilemiyor.';
      safeToast('⚠️ Bu sesli mesajın dosyasına erişilemiyor.');
      safeRenderOverlays();
      return;
    }

    stopPlayer(true);
    vState.errorId = null;
    vState.errorText = '';
    vState.loadingId = msgId;
    vState.playingId = msgId;
    vState.paused = true;
    vState.currentSec = 0;
    vState.totalSec = Number(msg?.durationSec) || 0;
    safeRenderOverlays();

    const audio = new Audio();
    audio.preload = 'metadata';
    audio.src = url;
    audio.muted = Boolean(window.ui && window.ui.roomSpeakerMuted && window.ui.activeRoomId);
    vState.audioEl = audio;

    audio.onloadedmetadata = () => {
      if (vState.playingId !== msgId) return;
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        vState.totalSec = audio.duration;
      }
      updatePlayerDom(msgId);
    };

    audio.oncanplay = () => {
      if (vState.playingId !== msgId) return;
      vState.loadingId = null;
      safeRenderOverlays();
    };

    audio.ontimeupdate = () => {
      if (vState.playingId !== msgId) return;
      vState.currentSec = audio.currentTime || 0;
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        vState.totalSec = audio.duration;
      }
      updatePlayerDom(msgId);
    };

    audio.onended = () => {
      if (vState.playingId !== msgId) return;
      stopPlayer(false);
    };

    audio.onerror = () => {
      if (vState.playingId !== msgId) return;
      vState.errorId = msgId;
      vState.errorText = 'Ses dosyası yüklenemedi.';
      stopPlayer(false);
      safeToast('⚠️ Ses dosyası yüklenemedi veya bozuk.');
    };

    audio.play().then(() => {
      if (vState.playingId !== msgId) return;
      vState.loadingId = null;
      vState.paused = false;
      safeRenderOverlays();
    }).catch(() => {
      if (vState.playingId !== msgId) return;
      vState.errorId = msgId;
      vState.errorText = 'Oynatma başlatılamadı.';
      stopPlayer(false);
    });
  }

  function seekVoicePlay(msgId, percent) {
    if (vState.playingId !== msgId || !vState.audioEl) return;
    const dur = Number.isFinite(vState.audioEl.duration) && vState.audioEl.duration > 0
      ? vState.audioEl.duration
      : vState.totalSec;
    if (dur <= 0) return;
    const pct = Math.max(0, Math.min(100, Number(percent) || 0));
    try {
      vState.audioEl.currentTime = (pct / 100) * dur;
      vState.currentSec = vState.audioEl.currentTime;
      updatePlayerDom(msgId);
    } catch (_) {}
  }

  function cleanupVoiceResources() {
    if (vState.recording || vState.recorder) {
      vState.cancelRequested = true;
      const rec = vState.recorder;
      clearRecordTimer();
      if (rec && rec.state !== 'inactive') {
        try { rec.stop(); } catch (_) {}
      }
      resetRecorderState();
    }
    stopPlayer(true);
  }

  /* ── UI Renderers ──────────────────────────────────────────────────────── */
  function renderVoiceRecorderBar(scope, targetId) {
    if (vState.scope !== scope || vState.targetId !== targetId) return '';
    if (vState.uploading) {
      return `
      <div class="voice-rec-bar">
        <span class="voice-rec-dot uploading"></span>
        <span style="font-size:12px;font-weight:700;color:#fde68a;flex:1;">Sesli mesaj yükleniyor... <b id="voice-upload-pct">${vState.uploadProgress}%</b></span>
      </div>`;
    }
    if (!vState.recording) return '';
    return `
    <div class="voice-rec-bar">
      <span class="voice-rec-dot"></span>
      <span id="voice-rec-timer" class="voice-rec-timer">${formatSec(vState.elapsedSec)}</span>
      <div class="voice-rec-track"><div id="voice-rec-progress" class="voice-rec-fill" style="width:${Math.min(100, Math.round((vState.elapsedSec / MAX_DURATION_SEC) * 100))}%"></div></div>
      <button type="button" class="btn-danger" style="padding:6px 10px;font-size:11px;font-weight:800;" onclick="window.cancelVoiceRecording()">İptal</button>
      <button type="button" style="background:#10b981;color:#fff;border:none;border-radius:10px;padding:6px 11px;font-size:11px;font-weight:800;cursor:pointer;" onclick="window.stopAndSendVoiceRecording()">Gönder</button>
    </div>`;
  }

  function renderVoiceMessagePlayer(msg) {
    const mid = String(msg?.id || '');
    const safeMid = window.SENTINEL ? window.SENTINEL.escAttr(mid) : mid;
    const isCurrent = vState.playingId === mid;
    const isPlaying = isCurrent && !vState.paused;
    const isLoading = vState.loadingId === mid;
    const hasError = vState.errorId === mid;
    const hasAudio = isSafeAudioUrl(vState.objectUrls.get(mid) || msg?.audioUrl);
    const totalLabel = msg?.duration || formatSec(msg?.durationSec || 0);
    const curLabel = isCurrent ? formatSec(vState.currentSec) : '0:00';
    const pct = (isCurrent && vState.totalSec > 0)
      ? Math.min(100, Math.round((vState.currentSec / vState.totalSec) * 100))
      : 0;

    return `
    <div class="vp-wrap${isPlaying ? ' playing' : ''}" data-voice-player="${safeMid}">
      <button type="button" class="vp-play-btn" onclick="window.toggleVoiceNote('${safeMid}')" aria-label="${isPlaying ? 'Duraklat' : 'Oynat'}">
        ${isLoading ? '⏳' : (isPlaying ? '⏸' : '▶')}
      </button>
      <div class="vp-body">
        <input class="vp-seek" type="range" min="0" max="100" value="${pct}" ${(!hasAudio || hasError) ? 'disabled' : ''}
          oninput="window.seekVoicePlay('${safeMid}', this.value)" aria-label="Ses ilerleme çubuğu" />
        <div class="vp-meta">
          <span class="vp-cur-time">${curLabel}</span>
          <span class="vp-dur-time">${window.esc ? window.esc(totalLabel) : totalLabel}</span>
        </div>
        ${hasError ? `<div class="vp-err">${window.esc ? window.esc(vState.errorText || 'Ses hatası') : 'Ses hatası'}</div>` : (!hasAudio ? `<div class="vp-err">Ses dosyası mevcut değil</div>` : '')}
      </div>
    </div>`;
  }

  /* ── Export global API ─────────────────────────────────────────────────── */
  window.VOICE_ENGINE = {
    MAX_DURATION_SEC,
    MAX_FILE_BYTES,
    MIME_CANDIDATES,
    formatSec,
    pickSupportedMimeType,
    mimeToExt,
    isSafeAudioUrl,
    getState: () => vState,
    revokeObjectUrl,
    revokeAllObjectUrls,
  };
  window.startVoiceRecording = startVoiceRecording;
  window.cancelVoiceRecording = cancelVoiceRecording;
  window.stopAndSendVoiceRecording = stopAndSendVoiceRecording;
  window.toggleVoiceNote = toggleVoicePlay;
  window.seekVoicePlay = seekVoicePlay;
  window.cleanupVoiceResources = cleanupVoiceResources;
  window.renderVoiceRecorderBar = renderVoiceRecorderBar;
  window.renderVoiceMessagePlayer = renderVoiceMessagePlayer;

  if (typeof window !== 'undefined') {
    window.addEventListener('beforeunload', () => {
      cleanupVoiceResources();
      revokeAllObjectUrls();
    });
  }
})();
