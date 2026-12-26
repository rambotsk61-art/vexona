/* Category-Isolated Room ID & Join-by-Code System (Frontend) */

window.ROOM_CATEGORY_PREFIXES = {
  battle_royale: 'BR',
  moba_arena: 'MO',
  goose_deduction: 'IH',
  chess: 'SA',
  brawl_5v5: 'AR',
  okey: 'OK',
};

window.ROOM_CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

window.normalizeRoomCode = function(code) {
  return String(code || '').trim().toUpperCase().replace(/\s+/g, '');
};

window.generateUniqueRoomCode = function(catId, existingCodes = null) {
  const prefix = window.ROOM_CATEGORY_PREFIXES[catId] || 'RM';
  const taken = existingCodes instanceof Set
    ? existingCodes
    : new Set((window.state?.rooms || []).map(r => window.normalizeRoomCode(r.roomCode)).filter(Boolean));
  const alpha = window.ROOM_CODE_ALPHABET;
  for (let attempt = 0; attempt < 30; attempt++) {
    const arr = new Uint8Array(6);
    if (window.crypto && typeof window.crypto.getRandomValues === 'function') {
      window.crypto.getRandomValues(arr);
    } else {
      throw new Error('Secure CSPRNG unavailable');
    }
    let suffix = '';
    for (let i = 0; i < 6; i++) suffix += alpha[arr[i] % alpha.length];
    const code = `${prefix}-${suffix}`;
    if (!taken.has(code)) {
      taken.add(code);
      return code;
    }
  }
  return `${prefix}-${Date.now().toString(36).toUpperCase().slice(-6)}`;
};

window.copyRoomCode = async function(code) {
  const clean = window.normalizeRoomCode(code);
  if (!clean) return;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(clean);
    } else {
      const ta = document.createElement('textarea');
      ta.value = clean;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    window.showToast(`📋 Oda ID kopyalandı: ${clean}`);
  } catch {
    window.showToast(`ODA ID: ${clean}`);
  }
};

window.joinRoomByCode = function(categoryId, inputId = 'cat-room-code-input') {
  const el = document.getElementById(inputId);
  const raw = el ? el.value : '';
  const code = window.normalizeRoomCode(raw);
  if (!code) {
    window.showToast('⚠️ Lütfen bir Oda ID girin (örn: BR-8K29X5)');
    return;
  }

  // Run 24h cleanup first so expired rooms cannot be joined
  if (typeof window.pruneEmptyRooms === 'function') window.pruneEmptyRooms();

  const room = (window.state.rooms || []).find(r => window.normalizeRoomCode(r.roomCode) === code);
  // 1. Existence check
  if (!room) {
    window.showToast('❌ Oda bulunamadı.');
    return;
  }
  // 2. Active / deleted / expired check
  if (room.roomStatus === 'closed' || room.roomStatus === 'deleted') {
    window.showToast('❌ Oda artık aktif değil.');
    return;
  }
  const EMPTY_TTL_MS = 24 * 60 * 60 * 1000;
  if (room.emptySince && (Date.now() - room.emptySince) >= EMPTY_TTL_MS) {
    window.showToast('❌ Oda artık aktif değil.');
    return;
  }
  // 3. Strict category isolation check (knowing the ID never bypasses category boundary)
  if (categoryId && room.categoryId !== categoryId) {
    window.showToast('⛔ Bu oda farklı bir kategoriye ait.');
    return;
  }
  // 4. Full check
  const me = window.getMe();
  const alreadySeated = (room.seats || []).some(s => s && s.userId === me.id);
  const alreadyAud = (room.audienceIds || []).includes(me.id);
  if (!alreadySeated && !alreadyAud && (room.seats || []).filter(Boolean).length >= (room.maxUsers || 10)) {
    window.showToast('⚠️ Oda dolu.');
    return;
  }

  window.closeModal();
  window.joinVoiceRoom(room.id);
};
