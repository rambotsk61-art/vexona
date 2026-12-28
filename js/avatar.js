/* Original SVG Brand Icons & Customizable Character Avatar System for VEXONA */

window.VEXONA_ICONS = {
  logo(size = 28) {
    return `<img src="assets/logo.png" width="${size}" height="${size}" class="lobiyo-logo-img" alt="LOBIYOGO Logo" />`;
  },

  orb(size = 15) {
    return `<img src="assets/loby_gold.png" width="${size}" height="${size}" alt="Loby Gold" class="loby-gold-icon" style="width:${size}px;height:${size}px;object-fit:contain;vertical-align:middle;display:inline-block;flex-shrink:0;" />`;
  },

  discover: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polygon points="16 8 14 14 8 16 10 10 16 8"/></svg>`,
  messages: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`,
  feed: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M7 8h10M7 12h10M7 16h6"/></svg>`,
  store: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>`,
  profile: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
  bell: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`,
  shield: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
  exchange: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>`,
  micOn: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/></svg>`,
  micOff: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="1" y1="1" x2="23" y2="23"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6"/><path d="M17 16.95A7 7 0 0 1 5 12v-2m14 0v2"/><line x1="12" y1="19" x2="12" y2="23"/></svg>`,
  gift: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><line x1="12" y1="22" x2="12" y2="7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/></svg>`,
  send: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>`,
  close: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`
};

function safeHex(c, fallback) {
  return /^#[0-9a-fA-F]{3,8}$/.test(String(c || '')) ? c : fallback;
}

/* Generates an original customizable digital character SVG (full body or portrait) */
window.renderAvatarSVG = function(cfg = {}, mode = 'portrait') {
  const skin = safeHex(cfg.skin, '#f1c29b');
  const hairColor = safeHex(cfg.hairColor, '#6d28d9');
  const hairStyle = cfg.hairStyle || 'spiky';
  const eyeColor = safeHex(cfg.eyeColor, '#22d3ee');
  const topColor = safeHex(cfg.topColor, '#4f46e5');
  const bottomColor = safeHex(cfg.bottomColor, '#1e293b');
  const shoeColor = safeHex(cfg.shoeColor, '#22d3ee');
  const accessory = cfg.accessory || 'none';
  const hat = cfg.hat || 'none';
  const wings = cfg.wings || 'none';
  const aura = cfg.aura || 'none';
  const pose = cfg.pose || 'idle';

  const outfitStyle = cfg.outfitStyle || 'solid';

  const auraMarkup = aura === 'neon'
    ? `<circle cx="60" cy="68" r="46" fill="none" stroke="#22d3ee" stroke-width="2" stroke-dasharray="6 5" opacity="0.65"/>`
    : aura === 'solar'
    ? `<circle cx="60" cy="68" r="48" fill="url(#auraGold)" opacity="0.45"/>`
    : aura === 'void'
    ? `<ellipse cx="60" cy="126" rx="34" ry="8" fill="#8b5cf6" opacity="0.45"/>`
    : '';

  const wingsMarkup = wings === 'cyber'
    ? `<path d="M36 66 L6 46 L14 78 L36 82 Z" fill="#22d3ee" fill-opacity="0.32" stroke="#22d3ee" stroke-width="1.5"/>
       <path d="M84 66 L114 46 L106 78 L84 82 Z" fill="#22d3ee" fill-opacity="0.32" stroke="#22d3ee" stroke-width="1.5"/>`
    : wings === 'astral'
    ? `<path d="M38 64 Q8 32 10 66 Q18 82 38 82 Z" fill="#a855f7" fill-opacity="0.42" stroke="#e9d5ff" stroke-width="1.4"/>
       <path d="M82 64 Q112 32 110 66 Q102 82 82 82 Z" fill="#a855f7" fill-opacity="0.42" stroke="#e9d5ff" stroke-width="1.4"/>`
    : '';

  const hairMarkup = hairStyle === 'long'
    ? `<path d="M35 42 C35 16, 85 16, 85 42 L88 68 L32 68 Z" fill="${hairColor}"/>
       <path d="M37 38 Q60 22 83 38 L80 46 Q60 32 40 46 Z" fill="${hairColor}"/>`
    : hairStyle === 'bob'
    ? `<path d="M34 44 C34 18, 86 18, 86 44 L86 58 Q60 52 34 58 Z" fill="${hairColor}"/>`
    : hairStyle === 'curl'
    ? `<circle cx="42" cy="30" r="11" fill="${hairColor}"/><circle cx="60" cy="24" r="13" fill="${hairColor}"/><circle cx="78" cy="30" r="11" fill="${hairColor}"/><circle cx="38" cy="40" r="8" fill="${hairColor}"/><circle cx="82" cy="40" r="8" fill="${hairColor}"/>`
    : hairStyle === 'ponytail'
    ? `<path d="M74 28 Q98 20 96 52 Q88 58 82 44 Z" fill="${hairColor}"/>
       <path d="M36 42 Q40 18 60 18 Q80 18 84 42 L78 36 Q60 28 42 36 Z" fill="${hairColor}"/>`
    : hairStyle === 'mohawk'
    ? `<path d="M51 34 L54 11 L60 20 L66 9 L70 34 Z" fill="${hairColor}"/>
       <path d="M38 40 Q60 28 82 40 L80 34 Q60 24 40 34 Z" fill="${hairColor}" opacity="0.65"/>`
    : hairStyle === 'wave'
    ? `<path d="M33 44 Q38 14 60 15 Q82 14 87 44 Q82 54 76 46 Q66 30 60 36 Q54 30 44 46 Q38 54 33 44 Z" fill="${hairColor}"/>`
    : `<path d="M36 42 Q40 16 60 16 Q80 16 84 42 L80 38 L72 26 L63 36 L55 24 L46 37 L40 31 Z" fill="${hairColor}"/>`;

  const hatMarkup = hat === 'cap'
    ? `<path d="M36 33 Q60 15 84 33 Z" fill="#0f172a" stroke="#22d3ee" stroke-width="1.6"/><rect x="34" y="31" width="56" height="6" rx="3" fill="#22d3ee"/>`
    : hat === 'crown'
    ? `<polygon points="40,30 44,14 54,23 60,11 66,23 76,14 80,30" fill="#fbbf24" stroke="#fef3c7" stroke-width="1.2"/>`
    : hat === 'beanie'
    ? `<path d="M37 35 Q60 12 83 35 Z" fill="#ec4899"/><rect x="36" y="31" width="48" height="8" rx="4" fill="#be185d"/>`
    : hat === 'halo'
    ? `<ellipse cx="60" cy="14" rx="18" ry="4.5" fill="none" stroke="#fde68a" stroke-width="2.6"/>
       <ellipse cx="60" cy="14" rx="18" ry="4.5" fill="none" stroke="#ffffff" stroke-width="1" opacity="0.7"/>`
    : '';

  const outfitAccent = outfitStyle === 'cyber'
    ? `<path d="M44 74 L76 74 M48 82 L72 82" stroke="#22e6ff" stroke-width="2" stroke-linecap="round" opacity="0.8"/>
       <polygon points="60,72 66,80 60,88 54,80" fill="rgba(34,230,255,0.45)"/>`
    : outfitStyle === 'sport'
    ? `<rect x="46" y="66" width="5" height="35" fill="rgba(255,255,255,0.38)"/>
       <rect x="69" y="66" width="5" height="35" fill="rgba(255,255,255,0.38)"/>`
    : outfitStyle === 'royal'
    ? `<polygon points="60,69 65,78 75,79 67,85 69,95 60,89 51,95 53,85 45,79 55,78" fill="#fde68a" opacity="0.82"/>`
    : `<circle cx="60" cy="80" r="5" fill="rgba(255,255,255,0.28)"/>`;

  const accessoryMarkup = accessory === 'visor'
    ? `<rect x="42" y="42" width="36" height="9" rx="4.5" fill="rgba(34,211,238,0.45)" stroke="#22d3ee" stroke-width="1.6"/>`
    : accessory === 'glasses'
    ? `<circle cx="51" cy="46" r="6" fill="rgba(255,255,255,0.12)" stroke="#e2e8f0" stroke-width="1.7"/>
       <circle cx="69" cy="46" r="6" fill="rgba(255,255,255,0.12)" stroke="#e2e8f0" stroke-width="1.7"/>
       <line x1="57" y1="46" x2="63" y2="46" stroke="#e2e8f0" stroke-width="1.7"/>`
    : accessory === 'headset'
    ? `<path d="M35 46 Q60 10 85 46" fill="none" stroke="#22d3ee" stroke-width="3"/>
       <rect x="30" y="41" width="9" height="15" rx="4" fill="#6366f1"/>
       <rect x="81" y="41" width="9" height="15" rx="4" fill="#6366f1"/>`
    : '';

  const armTransform = pose === 'wave'
    ? 'transform="rotate(-38 82 70)"'
    : pose === 'hero'
    ? 'transform="rotate(14 82 70)"'
    : '';

  if (mode === 'portrait') {
    return `<svg viewBox="22 10 76 76" width="100%" height="100%">
      <defs>
        <linearGradient id="bgP" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${topColor}" stop-opacity="0.55"/>
          <stop offset="100%" stop-color="#0b1026"/>
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="120" height="120" fill="url(#bgP)"/>
      <path d="M30 96 Q60 66 90 96 Z" fill="${topColor}"/>
      ${(hairStyle === 'long' || hairStyle === 'ponytail') ? hairMarkup : ''}
      <rect x="54" y="60" width="12" height="13" rx="5" fill="${skin}"/>
      <ellipse cx="60" cy="46" rx="19" ry="20" fill="${skin}"/>
      ${(hairStyle !== 'long' && hairStyle !== 'ponytail') ? hairMarkup : ''}
      ${hatMarkup}
      <circle cx="51" cy="46" r="3" fill="${eyeColor}"/>
      <circle cx="69" cy="46" r="3" fill="${eyeColor}"/>
      <circle cx="52" cy="45" r="1" fill="#fff"/>
      <circle cx="70" cy="45" r="1" fill="#fff"/>
      <path d="M54 55 Q60 59 66 55" stroke="#9a5d47" stroke-width="2" fill="none" stroke-linecap="round"/>
      ${accessoryMarkup}
    </svg>`;
  }

  return `<svg viewBox="0 0 120 142" width="100%" height="100%">
    <defs>
      <radialGradient id="auraGold" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#fbbf24" stop-opacity="0.8"/>
        <stop offset="100%" stop-color="#fbbf24" stop-opacity="0"/>
      </radialGradient>
    </defs>
    ${auraMarkup}
    ${wingsMarkup}
    <ellipse cx="60" cy="129" rx="22" ry="5" fill="rgba(0,0,0,0.45)"/>
    <!-- Legs -->
    <rect x="46" y="96" width="12" height="27" rx="5" fill="${bottomColor}"/>
    <rect x="62" y="96" width="12" height="27" rx="5" fill="${bottomColor}"/>
    <!-- Shoes -->
    <rect x="43" y="120" width="17" height="9" rx="4.5" fill="${shoeColor}"/>
    <rect x="60" y="120" width="17" height="9" rx="4.5" fill="${shoeColor}"/>
    <!-- Arms -->
    <rect x="30" y="68" width="11" height="28" rx="5.5" fill="${topColor}" transform="rotate(8 35 70)"/>
    <rect x="79" y="68" width="11" height="28" rx="5.5" fill="${topColor}" ${armTransform}/>
    <!-- Torso -->
    <rect x="40" y="66" width="40" height="35" rx="11" fill="${topColor}"/>
    ${outfitAccent}
    <!-- Neck & Head -->
    ${(hairStyle === 'long' || hairStyle === 'ponytail') ? hairMarkup : ''}
    <rect x="54" y="59" width="12" height="10" rx="4" fill="${skin}"/>
    <ellipse cx="60" cy="45" rx="19" ry="20" fill="${skin}"/>
    ${(hairStyle !== 'long' && hairStyle !== 'ponytail') ? hairMarkup : ''}
    ${hatMarkup}
    <!-- Eyes & Mouth -->
    <circle cx="51" cy="45" r="3" fill="${eyeColor}"/>
    <circle cx="69" cy="45" r="3" fill="${eyeColor}"/>
    <circle cx="52" cy="44" r="1" fill="#fff"/>
    <circle cx="70" cy="44" r="1" fill="#fff"/>
    <path d="M54 54 Q60 59 66 54" stroke="#9a5d47" stroke-width="2" fill="none" stroke-linecap="round"/>
    ${accessoryMarkup}
  </svg>`;
};

window.renderUserAvatar = function(user, size = 40, showFrame = true) {
  const frameClass = showFrame && user?.frame ? `av-frame-${user.frame}` : '';
  const isVip = typeof window.flappyIsUserVipActive === 'function' ? window.flappyIsUserVipActive(user) : Boolean(user?.vip && user?.vipUntilMs && user.vipUntilMs > Date.now());
  const vipClass = isVip ? ' vip-avatar-shimmer' : '';
  const rawName = String(user?.name || 'F').trim();
  const initials = rawName.split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase() || 'F';
  const fontSize = Math.max(11, Math.round(size * 0.36));
  // Cost & security rule: ALWAYS use small thumbnail ONLY; NEVER load full photo here.
  const cached = (user?.id && window._flappyThumbCache && window._flappyThumbCache.get(user.id)) || '';
  const thumbSrc = String(cached || user?.photoThumbUrl || user?.photoUrl || '');
  const isSafeThumb = thumbSrc && (/^data:image\/(webp|jpeg|jpg|png|gif);base64,[A-Za-z0-9+/=]+$/.test(thumbSrc) || /^assets\//.test(thumbSrc) || /^https:\/\/[^"'<>\s]+profile_thumb/.test(thumbSrc));
  if (isSafeThumb) {
    return `<div class="av-circle ${frameClass}${vipClass}" style="width:${size}px;height:${size}px;overflow:hidden;border-radius:50%;flex-shrink:0;background:#1e1b4b;" aria-label="${String(rawName).replace(/"/g, '')}">
      <img src="${thumbSrc}" alt="${String(rawName).replace(/"/g, '')}" loading="lazy" decoding="async" style="width:100%;height:100%;object-fit:cover;display:block;" />
    </div>`;
  }
  return `<div class="av-circle ${frameClass}${vipClass}" style="width:${size}px;height:${size}px;background:linear-gradient(135deg,#7c3aed,#0ea5e9);color:#fff;font-weight:800;font-size:${fontSize}px;display:flex;align-items:center;justify-content:center;user-select:none;flex-shrink:0;" aria-label="${String(rawName).replace(/"/g, '')}">
    ${initials.replace(/[<>&"']/g, '')}
  </div>`;
};
