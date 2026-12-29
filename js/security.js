/* PROJECT SENTINEL X — Client-Side Security & Trust Engine for VEXONA
 * NOTE: Client-side controls provide Defense-in-Depth UX, input hygiene, and
 * tamper-evident demo auditing. Production security MUST enforce Argon2id,
 * TLS, KMS, RBAC/IDOR checks, real 2FA/Passkeys, and rate limits on the server.
 */

window.SENTINEL = (function() {
  const rateBuckets = new Map();
  const recentMessages = [];
  const behaviorWindow = new Map();

  // Safe attribute/JS-string escaper
  function escAttr(s) {
    return String(s ?? '')
      .replace(/\\/g, '\\\\')
      .replace(/'/g, "\\'")
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  // Standard FIPS 180-4 pure-JS SHA-256 fallback (used only when crypto.subtle is unavailable, e.g. file:// WebView)
  function sha256Fallback(str) {
    const K = [
      0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
      0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
      0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
      0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
      0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
      0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
      0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
      0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
    ];
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));
    const bytes = Array.from(new TextEncoder().encode(str));
    const bitLen = bytes.length * 8;
    bytes.push(0x80);
    while ((bytes.length % 64) !== 56) bytes.push(0);
    const hi = Math.floor(bitLen / 0x100000000);
    const lo = bitLen >>> 0;
    bytes.push((hi>>>24)&255,(hi>>>16)&255,(hi>>>8)&255,hi&255,(lo>>>24)&255,(lo>>>16)&255,(lo>>>8)&255,lo&255);

    let H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    const W = new Array(64);
    for (let i = 0; i < bytes.length; i += 64) {
      for (let t = 0; t < 16; t++) {
        W[t] = (bytes[i+t*4]<<24)|(bytes[i+t*4+1]<<16)|(bytes[i+t*4+2]<<8)|bytes[i+t*4+3];
      }
      for (let t = 16; t < 64; t++) {
        const s0 = rotr(W[t-15],7)^rotr(W[t-15],18)^(W[t-15]>>>3);
        const s1 = rotr(W[t-2],17)^rotr(W[t-2],19)^(W[t-2]>>>10);
        W[t] = (W[t-16]+s0+W[t-7]+s1) >>> 0;
      }
      let [a,b,c,d,e,f,g,h] = H;
      for (let t = 0; t < 64; t++) {
        const S1 = rotr(e,6)^rotr(e,11)^rotr(e,25);
        const ch = (e&f)^((~e)&g);
        const temp1 = (h+S1+ch+K[t]+W[t]) >>> 0;
        const S0 = rotr(a,2)^rotr(a,13)^rotr(a,22);
        const maj = (a&b)^(a&c)^(b&c);
        const temp2 = (S0+maj) >>> 0;
        h=g; g=f; f=e; e=(d+temp1)>>>0; d=c; c=b; b=a; a=(temp1+temp2)>>>0;
      }
      H = H.map((v, idx) => (v + [a,b,c,d,e,f,g,h][idx]) >>> 0);
    }
    return H.map(v => v.toString(16).padStart(8, '0')).join('');
  }

  // SHA-256 hashing via Web Crypto API (with FIPS 180-4 fallback for file:// WebView)
  async function sha256(input) {
    const str = String(input ?? '');
    if (globalThis.crypto?.subtle) {
      const data = new TextEncoder().encode(str);
      const buf = await crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
    }
    return sha256Fallback(str);
  }

  // CSPRNG hex generator (never use Math.random() for security-sensitive values)
  function randomHex(byteLen = 16) {
    if (globalThis.crypto?.getRandomValues) {
      const arr = new Uint8Array(byteLen);
      globalThis.crypto.getRandomValues(arr);
      return Array.from(arr).map(b => b.toString(16).padStart(2, '0')).join('');
    }
    throw new Error('CSPRNG (crypto.getRandomValues) kullanılamıyor');
  }

  // Constant-time string comparison to reduce timing side-channels
  function timingSafeEqual(a, b) {
    const sa = String(a ?? '');
    const sb = String(b ?? '');
    const maxLen = Math.max(sa.length, sb.length);
    let diff = sa.length ^ sb.length;
    for (let i = 0; i < maxLen; i++) {
      diff |= (sa.charCodeAt(i) || 0) ^ (sb.charCodeAt(i) || 0);
    }
    return diff === 0;
  }

  // Strict external URL validator (allows only https:// and mailto:, rejects IP literals and dangerous schemes)
  function sanitizeExternalUrl(raw) {
    const s = String(raw ?? '').trim();
    if (!s) return null;
    if (/^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(s)) return s;
    try {
      const u = new URL(s);
      if (u.protocol !== 'https:') return null;
      if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(u.hostname)) return null;
      if (u.username || u.password) return null;
      return u.toString();
    } catch {
      return null;
    }
  }

  async function hashRoomSecret(secret, salt = '') {
    const s = salt || ('vx_' + randomHex(12));
    const hash = await sha256(s + '::' + secret);
    return { salt: s, hash };
  }

  function validatePassword(pw) {
    const s = String(pw ?? '');
    const issues = [];
    if (s.length < 10) issues.push('En az 10 karakter');
    if (!/[A-ZÇĞİÖŞÜ]/.test(s)) issues.push('En az 1 büyük harf');
    if (!/[a-zçğıöşü]/.test(s)) issues.push('En az 1 küçük harf');
    if (!/[0-9]/.test(s)) issues.push('En az 1 rakam');
    if (!/[^A-Za-z0-9ÇĞİÖŞÜçğıöşü]/.test(s)) issues.push('En az 1 özel karakter');
    return { ok: issues.length === 0, issues, score: Math.max(0, 5 - issues.length) };
  }

  // Sliding-window rate limiter
  function checkRateLimit(action, max = 5, windowMs = 10000) {
    const now = Date.now();
    const list = (rateBuckets.get(action) || []).filter(t => now - t < windowMs);
    if (list.length >= max) {
      logSecurityEvent('RATE_LIMIT', 'ORTA', `Hız sınırı tetiklendi: ${action}`);
      return { allowed: false, retryAfterMs: windowMs - (now - list[0]) };
    }
    list.push(now);
    rateBuckets.set(action, list);
    return { allowed: true, remaining: max - list.length };
  }

  // Anti-spam, anti-phishing, scam & dangerous URI detection
  const PHISHING_PATTERNS = [
    /javascript\s*:/i,
    /data\s*:\s*text\/html/i,
    /(bedava|ücretsiz)\s*(orb|vip|hesap|elmas)/i,
    /(çekiliş|kazandınız|acil\s*giriş|şifreni\s*gönder|kripto\s*yatırım|garanti\s*kazanç)/i,
    /(bit\.ly|tinyurl\.com|t\.co|shorturl\.at)\//i,
    /https?:\/\/\d{1,3}(?:\.\d{1,3}){3}/i
  ];

  function analyzeContentRisk(text) {
    const raw = String(text ?? '').trim();
    const reasons = [];
    let risk = 0;

    if (!raw) return { allowed: false, risk: 0, severity: 'DÜŞÜK', reasons: ['Boş içerik'] };
    if (/\u{1F1EE}[\u200B-\u200D\uFEFF\s]*\u{1F1F1}|:(?:flag_il|israel):/iu.test(raw)) {
      logSecurityEvent('CONTENT_BLOCKED', 'ORTA', 'Yasaklı bayrak emojisi engellendi');
      return {
        allowed: false,
        risk: 60,
        severity: 'ORTA',
        reasons: ['İsrail bayrağı emojisinin mesajlarda gönderilmesi yasaktır.']
      };
    }
    if (raw.length > 500) {
      reasons.push('İçerik uzunluk sınırı aşıldı (maks 500 karakter)');
      risk += 35;
    }

    for (const pat of PHISHING_PATTERNS) {
      if (pat.test(raw)) {
        reasons.push('Şüpheli bağlantı veya oltalama/dolandırıcılık belirtisi');
        risk += 60;
        break;
      }
    }

    // Duplicate message spam check (last 15s)
    const now = Date.now();
    const norm = raw.toLowerCase();
    while (recentMessages.length && now - recentMessages[0].t > 15000) recentMessages.shift();
    const dupCount = recentMessages.filter(m => m.text === norm).length;
    if (dupCount >= 2) {
      reasons.push('Tekrarlanan spam mesaj tespit edildi');
      risk += 50;
    }
    recentMessages.push({ text: norm, t: now });

    const severity = risk >= 60 ? 'YÜKSEK' : risk >= 30 ? 'ORTA' : 'DÜŞÜK';
    if (risk >= 60) {
      logSecurityEvent('CONTENT_BLOCKED', 'YÜKSEK', 'Şüpheli/oltalama içerik engellendi (içerik loglanmadı)');
    }
    return { allowed: risk < 50, risk, severity, reasons };
  }

  // Behavioral bot/manipulation detection (soft cooldown, never permanent auto-ban)
  function recordBehavior(action, limit = 6, windowMs = 15000) {
    const now = Date.now();
    const list = (behaviorWindow.get(action) || []).filter(t => now - t < windowMs);
    list.push(now);
    behaviorWindow.set(action, list);
    if (list.length > limit) {
      logSecurityEvent('BOT_HEURISTIC', 'ORTA', `Olağandışı hızlı etkileşim: ${action} (${list.length}x)`);
      return { suspicious: true, message: 'Olağan dışı hızlı işlem tespit edildi. Lütfen birkaç saniye bekle.' };
    }
    return { suspicious: false };
  }

  // Validate image magic bytes (prevents renamed HTML/JS/SVG spoofing)
  async function validateMediaSignature(file) {
    if (!file || typeof file.slice !== 'function') return { ok: false, reason: 'Geçersiz dosya' };
    const MAX_BYTES = 5 * 1024 * 1024;
    if (file.size > MAX_BYTES) return { ok: false, reason: 'Dosya boyutu 5 MB sınırını aşıyor' };
    const buf = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    const hex = Array.from(buf).map(b => b.toString(16).padStart(2, '0')).join('');
    const isPng = hex.startsWith('89504e470d0a1a0a');
    const isJpg = hex.startsWith('ffd8ff');
    const isGif = hex.startsWith('474946383761') || hex.startsWith('474946383961');
    const isWebp = hex.startsWith('52494646') && hex.slice(16, 24) === '57454250';
    if (!isPng && !isJpg && !isGif && !isWebp) {
      logSecurityEvent('MEDIA_REJECTED', 'YÜKSEK', 'İmza doğrulamasından geçmeyen dosya reddedildi');
      return { ok: false, reason: 'Desteklenmeyen veya bozuk dosya imzası (yalnızca PNG, JPEG, GIF, WebP)' };
    }
    return { ok: true, format: isPng ? 'PNG' : isJpg ? 'JPEG' : isGif ? 'GIF' : 'WebP' };
  }

  // Ensure security state bucket exists
  function ensureSecurityState() {
    if (!window.state.security) {
      window.state.security = {
        twoFAEnabled: true,
        adminUnlocked: false,
        minorProtection: true,
        privacyHideOnline: false,
        sessions: [
          { id: 'sess_cur', device: 'Mevcut Tarayıcı (Web)', location: 'İstanbul, TR', lastActive: 'Şimdi', current: true, trusted: true },
          { id: 'sess_mob', device: 'LOBIYOGO Mobil (Demo)', location: 'Ankara, TR', lastActive: '2 saat önce', current: false, trusted: true }
        ],
        events: [
          {
            id: 'sec_init',
            time: window.nowTime ? window.nowTime() : '00:00',
            type: 'INIT',
            severity: 'DÜŞÜK',
            summary: 'SENTINEL X istemci güvenlik katmanı başlatıldı.',
            prevHash: 'GENESIS',
            hash: '0000sentinelinit'
          }
        ]
      };
    }
    return window.state.security;
  }

  // Tamper-evident hash-chained security event log (NEVER logs passwords, tokens, or message bodies)
  function logSecurityEvent(type, severity, summary) {
    if (!window.state) return;
    const sec = ensureSecurityState();
    const prev = sec.events[0]?.hash || 'GENESIS';
    const time = window.nowTime ? window.nowTime() : new Date().toISOString().slice(11, 16);
    const entry = {
      id: 'sec_' + Date.now() + '_' + randomHex(4),
      time,
      type: String(type || 'EVENT').slice(0, 32),
      severity: String(severity || 'DÜŞÜK'),
      summary: String(summary || '').slice(0, 140),
      prevHash: prev,
      hash: 'pending'
    };
    sec.events.unshift(entry);
    if (sec.events.length > 50) sec.events.pop();

    // Update SHA-256 chain asynchronously
    sha256(`${entry.prevHash}|${entry.time}|${entry.type}|${entry.severity}|${entry.summary}`).then(h => {
      entry.hash = h.slice(0, 16);
      if (window.saveVexonaState) window.saveVexonaState();
    });
  }

  // Verify hash chain integrity across recorded security events (oldest -> newest)
  async function verifyAuditChain() {
    const sec = ensureSecurityState();
    const ordered = [...sec.events].reverse();
    let expectedPrev = null;
    for (const ev of ordered) {
      if (ev.id === 'sec_init' || ev.hash === 'pending') {
        expectedPrev = ev.hash;
        continue;
      }
      if (expectedPrev && ev.prevHash !== expectedPrev) {
        return { valid: false, brokenAt: ev.id };
      }
      const computed = (await sha256(`${ev.prevHash}|${ev.time}|${ev.type}|${ev.severity}|${ev.summary}`)).slice(0, 16);
      if (!timingSafeEqual(computed, ev.hash)) {
        return { valid: false, brokenAt: ev.id };
      }
      expectedPrev = ev.hash;
    }
    return { valid: true, count: ordered.length };
  }

  // Active session management
  function terminateSession(sessionId) {
    const sec = ensureSecurityState();
    const target = sec.sessions.find(s => s.id === sessionId);
    if (!target || target.current) return false;
    sec.sessions = sec.sessions.filter(s => s.id !== sessionId);
    logSecurityEvent('SESSION_REVOKED', 'ORTA', `Oturum sonlandırıldı: ${target.device}`);
    return true;
  }

  function terminateOtherSessions() {
    const sec = ensureSecurityState();
    const count = sec.sessions.filter(s => !s.current).length;
    sec.sessions = sec.sessions.filter(s => s.current);
    if (count > 0) logSecurityEvent('SESSIONS_REVOKED_ALL', 'ORTA', `${count} diğer oturum sonlandırıldı`);
    return count;
  }

  // KVKK / GDPR compliant user data export (excludes sensitive secrets)
  function exportUserDataKVKK() {
    const me = window.getMe();
    const sec = ensureSecurityState();
    const payload = {
      exportedAt: new Date().toISOString(),
      standard: 'KVKK / GDPR Demo Data Export',
      profile: {
        id: me.id, name: me.name, username: me.username, bio: me.bio,
        level: me.level, popularity: me.popularity, protection: me.protection,
        orbs: me.orbs, vip: me.vip, badges: me.badges, inventory: me.inventory
      },
      transactions: window.state.transactions.slice(0, 100),
      securityEvents: sec.events.slice(0, 50),
      activeSessions: sec.sessions
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vexona-kvkk-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    logSecurityEvent('KVKK_EXPORT', 'DÜŞÜK', 'Kullanıcı veri dışa aktarım paketi indirildi');
  }

  // KVKK / GDPR right-to-erasure (client demo wipe)
  function deleteAccountData() {
    if (window.resetVexonaState) {
      window.resetVexonaState();
    } else if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('vexona_state_v1');
    }
    if (window.state) {
      window.state.authenticated = false;
    }
  }

  // Generate 6 CSPRNG single-use recovery codes (client preview; production hashes & stores on server)
  function generateRecoveryCodes(count = 6) {
    const codes = [];
    for (let i = 0; i < count; i++) {
      const hex = randomHex(6).toUpperCase();
      codes.push(`${hex.slice(0, 4)}-${hex.slice(4, 8)}-${hex.slice(8, 12)}`);
    }
    logSecurityEvent('RECOVERY_CODES_GENERATED', 'ORTA', `${count} tek kullanımlık kurtarma kodu üretildi`);
    return codes;
  }

  return {
    escAttr,
    randomHex,
    timingSafeEqual,
    sanitizeExternalUrl,
    sha256,
    hashRoomSecret,
    validatePassword,
    checkRateLimit,
    analyzeContentRisk,
    recordBehavior,
    validateMediaSignature,
    ensureSecurityState,
    logSecurityEvent,
    verifyAuditChain,
    terminateSession,
    terminateOtherSessions,
    exportUserDataKVKK,
    deleteAccountData,
    generateRecoveryCodes
  };
})();
