/* AURA — Özel Dijital Hediye Mağazası (82 Hediyelik Animasyonlu Katalog, Yüzük & Evlilik Entegrasyonu, Güvenlik) */
(function () {
  'use strict';

  /* ── Custom High-Quality Gradient SVG Stickers (Zero plain emojis!) ─────── */
  const SVG_STICKERS = {
    ring_silver_pair: (sz) => `<svg width="${sz}" height="${sz}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="agSp1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f8fafc"/><stop offset="50%" stop-color="#94a3b8"/><stop offset="100%" stop-color="#e2e8f0"/></linearGradient></defs>
      <circle cx="24" cy="36" r="14" stroke="url(#agSp1)" stroke-width="5.5"/>
      <circle cx="40" cy="36" r="14" stroke="url(#agSp1)" stroke-width="5.5"/>
      <polygon points="32,12 37,20 32,26 27,20" fill="#bae6fd" stroke="#fff" stroke-width="1.2"/>
    </svg>`,
    ring_gold_pair: (sz) => `<svg width="${sz}" height="${sz}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="agGp1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fef08a"/><stop offset="50%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#b45309"/></linearGradient></defs>
      <circle cx="24" cy="36" r="14" stroke="url(#agGp1)" stroke-width="6"/>
      <circle cx="40" cy="36" r="14" stroke="url(#agGp1)" stroke-width="6"/>
      <path d="M32 10L34.5 16L40.5 16.5L36 20.5L37.5 26.5L32 23.2L26.5 26.5L28 20.5L23.5 16.5L29.5 16L32 10Z" fill="#fef08a"/>
    </svg>`,
    ring_solitaire: (sz) => `<svg width="${sz}" height="${sz}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="agSolB" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fde68a"/><stop offset="100%" stop-color="#d97706"/></linearGradient>
        <linearGradient id="agSolD" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffffff"/><stop offset="45%" stop-color="#67e8f9"/><stop offset="100%" stop-color="#a78bfa"/></linearGradient>
      </defs>
      <circle cx="32" cy="40" r="15" stroke="url(#agSolB)" stroke-width="5.5"/>
      <polygon points="32,8 44,20 32,30 20,20" fill="url(#agSolD)" stroke="#fff" stroke-width="1.3"/>
      <path d="M32 3V7M12 16L16 18M52 16L48 18" stroke="#fef08a" stroke-width="2" stroke-linecap="round"/>
    </svg>`,
    ring_royal: (sz) => `<svg width="${sz}" height="${sz}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="agRoyG" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fef08a"/><stop offset="50%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#92400e"/></linearGradient></defs>
      <circle cx="24" cy="40" r="13" stroke="url(#agRoyG)" stroke-width="5"/>
      <circle cx="40" cy="40" r="13" stroke="url(#agRoyG)" stroke-width="5"/>
      <path d="M18 24L20 12L27 18L32 9L37 18L44 12L46 24H18Z" fill="url(#agRoyG)" stroke="#fff" stroke-width="1.1"/>
      <circle cx="32" cy="20" r="2.5" fill="#f43f5e"/>
    </svg>`,
    ring_infinity: (sz) => `<svg width="${sz}" height="${sz}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="agInfG" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f472b6"/><stop offset="50%" stop-color="#c084fc"/><stop offset="100%" stop-color="#38bdf8"/></linearGradient></defs>
      <path d="M18 36C12 36 8 31 8 26C8 21 12 16 18 16C25 16 29 24 32 26C35 28 39 36 46 36C52 36 56 31 56 26C56 21 52 16 46 16C39 16 35 24 32 26C29 28 25 36 18 36Z" stroke="url(#agInfG)" stroke-width="5.5" stroke-linecap="round"/>
      <circle cx="22" cy="46" r="8" stroke="#fde68a" stroke-width="3.6"/>
      <circle cx="42" cy="46" r="8" stroke="#fde68a" stroke-width="3.6"/>
    </svg>`,
    ring_legend: (sz) => `<svg width="${sz}" height="${sz}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="agLegH" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fb7185"/><stop offset="50%" stop-color="#e11d48"/><stop offset="100%" stop-color="#a855f7"/></linearGradient>
        <linearGradient id="agLegG" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fef08a"/><stop offset="100%" stop-color="#d97706"/></linearGradient>
      </defs>
      <path d="M32 54C32 54 10 40 10 24C10 16 16 10 23 10C27.5 10 30.5 12.5 32 16C33.5 12.5 36.5 10 41 10C48 10 54 16 54 24C54 40 32 54 32 54Z" fill="url(#agLegH)" opacity="0.92"/>
      <circle cx="25" cy="33" r="9.5" stroke="url(#agLegG)" stroke-width="4.2"/>
      <circle cx="39" cy="33" r="9.5" stroke="url(#agLegG)" stroke-width="4.2"/>
      <path d="M32 4L34 8L38 8.5L35 11L35.8 15L32 13L28.2 15L29 11L26 8.5L30 8L32 4Z" fill="#fef08a"/>
    </svg>`,
    daisy: (sz) => `<svg width="${sz}" height="${sz}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <g fill="#f8fafc" stroke="#e2e8f0" stroke-width="1">
        <ellipse cx="32" cy="14" rx="6" ry="11"/><ellipse cx="32" cy="50" rx="6" ry="11"/>
        <ellipse cx="14" cy="32" rx="11" ry="6"/><ellipse cx="50" cy="32" rx="11" ry="6"/>
        <ellipse cx="19" cy="19" rx="6" ry="10" transform="rotate(-45 19 19)"/>
        <ellipse cx="45" cy="45" rx="6" ry="10" transform="rotate(-45 45 45)"/>
        <ellipse cx="45" cy="19" rx="6" ry="10" transform="rotate(45 45 19)"/>
        <ellipse cx="19" cy="45" rx="6" ry="10" transform="rotate(45 19 45)"/>
      </g>
      <circle cx="32" cy="32" r="9.5" fill="#fbbf24" stroke="#f59e0b" stroke-width="2"/>
    </svg>`,
    tulip: (sz) => `<svg width="${sz}" height="${sz}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M32 34V58" stroke="#22c55e" stroke-width="4" stroke-linecap="round"/>
      <path d="M32 48C24 44 18 46 16 52C22 54 28 52 32 48Z" fill="#16a34a"/>
      <path d="M32 10C22 14 18 24 22 33C26 37 38 37 42 33C46 24 42 14 32 10Z" fill="#e11d48"/>
      <path d="M32 10C28 18 28 28 32 36C36 28 36 18 32 10Z" fill="#fb7185"/>
    </svg>`,
    gold_rose: (sz) => `<svg width="${sz}" height="${sz}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="agGr" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fef08a"/><stop offset="50%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#92400e"/></linearGradient></defs>
      <path d="M32 34V58" stroke="url(#agGr)" stroke-width="4" stroke-linecap="round"/>
      <path d="M32 46C24 42 19 45 18 50C24 52 29 50 32 46Z" fill="url(#agGr)"/>
      <circle cx="32" cy="24" r="14" fill="url(#agGr)"/>
      <path d="M24 24C24 18 30 15 35 19C39 22 36 29 30 29C26 29 24 26 24 24Z" stroke="#fff7ed" stroke-width="2" fill="none"/>
    </svg>`,
    dragon: (sz) => `<svg width="${sz}" height="${sz}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="agDr" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#a855f7"/><stop offset="50%" stop-color="#ec4899"/><stop offset="100%" stop-color="#f59e0b"/></linearGradient></defs>
      <path d="M12 46C14 30 24 18 38 14L46 8L44 19L54 22L44 29C42 40 36 48 24 52L12 46Z" fill="url(#agDr)" stroke="#fef08a" stroke-width="1.6"/>
      <circle cx="36" cy="22" r="2.8" fill="#fef08a"/>
      <path d="M48 26L59 22L54 31L60 36L46 33Z" fill="#fbbf24"/>
    </svg>`,
    swan: (sz) => `<svg width="${sz}" height="${sz}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="agSw" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fef9c3"/><stop offset="50%" stop-color="#fbbf24"/><stop offset="100%" stop-color="#d97706"/></linearGradient></defs>
      <path d="M16 42C18 26 30 14 40 16C46 17 47 22 44 26C39 32 34 32 36 40C42 36 52 36 52 44C52 50 40 54 26 52C18 51 14 46 16 42Z" fill="url(#agSw)" stroke="#fff" stroke-width="1.4"/>
      <path d="M14 34C10 24 14 14 24 16C20 22 22 30 26 36Z" fill="#fde68a" opacity="0.9"/>
    </svg>`,
    phoenix: (sz) => `<svg width="${sz}" height="${sz}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="agPh" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fef08a"/><stop offset="45%" stop-color="#f97316"/><stop offset="100%" stop-color="#e11d48"/></linearGradient></defs>
      <path d="M32 10C38 18 48 16 58 22C50 32 42 34 38 44C36 49 34 54 32 56C30 54 28 49 26 44C22 34 14 32 6 22C16 16 26 18 32 10Z" fill="url(#agPh)" stroke="#fef08a" stroke-width="1.4"/>
      <circle cx="32" cy="24" r="3" fill="#fff"/>
    </svg>`,
    egg_dragon: (sz) => `<svg width="${sz}" height="${sz}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="agEg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#c084fc"/><stop offset="55%" stop-color="#6366f1"/><stop offset="100%" stop-color="#1e1b4b"/></linearGradient></defs>
      <ellipse cx="32" cy="34" rx="18" ry="23" fill="url(#agEg)" stroke="#fde68a" stroke-width="2"/>
      <path d="M18 34L25 29L32 37L40 28L47 34" stroke="#fef08a" stroke-width="2.6" stroke-linejoin="round"/>
    </svg>`,
    throne: (sz) => `<svg width="${sz}" height="${sz}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="agTh" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fef08a"/><stop offset="50%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#b45309"/></linearGradient></defs>
      <rect x="18" y="10" width="28" height="28" rx="6" fill="url(#agTh)" stroke="#fff" stroke-width="1.2"/>
      <rect x="22" y="15" width="20" height="19" rx="4" fill="#6d28d9"/>
      <rect x="14" y="36" width="36" height="10" rx="3" fill="url(#agTh)"/>
      <rect x="12" y="46" width="40" height="8" rx="2" fill="#92400e"/>
      <polygon points="32,4 35,9 29,9" fill="#67e8f9"/>
    </svg>`,
    sportscar: (sz) => `<svg width="${sz}" height="${sz}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="agCar" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f43f5e"/><stop offset="50%" stop-color="#9333ea"/><stop offset="100%" stop-color="#3b82f6"/></linearGradient></defs>
      <path d="M8 40L14 28L26 22H42L52 30L58 34V43H8V40Z" fill="url(#agCar)" stroke="#e2e8f0" stroke-width="1.4"/>
      <circle cx="19" cy="43" r="6.5" fill="#0f172a" stroke="#fde68a" stroke-width="2.4"/>
      <circle cx="46" cy="43" r="6.5" fill="#0f172a" stroke="#fde68a" stroke-width="2.4"/>
      <rect x="52" y="33" width="6" height="3" rx="1.5" fill="#fef08a"/>
    </svg>`,
    helicopter: (sz) => `<svg width="${sz}" height="${sz}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="agHel" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fef08a"/><stop offset="100%" stop-color="#d97706"/></linearGradient></defs>
      <rect x="10" y="14" width="44" height="4" rx="2" fill="#fde68a"/>
      <rect x="30" y="18" width="4" height="8" fill="#f59e0b"/>
      <path d="M16 32C16 26 24 24 38 24C48 24 52 30 52 35C52 40 46 42 36 42H20L10 38V34H16V32Z" fill="url(#agHel)"/>
      <path d="M22 46H46M26 42V46M42 42V46" stroke="#fef08a" stroke-width="3" stroke-linecap="round"/>
    </svg>`,
    monument: (sz) => `<svg width="${sz}" height="${sz}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="agMon" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fef9c3"/><stop offset="50%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#78350f"/></linearGradient></defs>
      <polygon points="32,4 40,18 38,48 26,48 24,18" fill="url(#agMon)" stroke="#fff" stroke-width="1.2"/>
      <rect x="18" y="48" width="28" height="5" rx="1.5" fill="url(#agMon)"/>
      <rect x="12" y="53" width="40" height="6" rx="2" fill="#b45309"/>
      <circle cx="32" cy="24" r="4" fill="#fef08a"/>
    </svg>`,
    infinity_sym: (sz) => `<svg width="${sz}" height="${sz}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="agIs" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f472b6"/><stop offset="50%" stop-color="#a855f7"/><stop offset="100%" stop-color="#22d3ee"/></linearGradient></defs>
      <path d="M18 42C10 42 6 36 6 32C6 28 10 22 18 22C26 22 30 30 32 32C34 34 38 42 46 42C54 42 58 36 58 32C58 28 54 22 46 22C38 22 34 30 32 32C30 34 26 42 18 42Z" stroke="url(#agIs)" stroke-width="6.5" stroke-linecap="round"/>
    </svg>`,
    gold_heart: (sz) => `<svg width="${sz}" height="${sz}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="agGh" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fef9c3"/><stop offset="50%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#b45309"/></linearGradient></defs>
      <path d="M32 54C32 54 10 40 10 24C10 16 16 10 23 10C27.5 10 30.5 12.5 32 16C33.5 12.5 36.5 10 41 10C48 10 54 16 54 24C54 40 32 54 32 54Z" fill="url(#agGh)" stroke="#fff" stroke-width="1.5"/>
    </svg>`,
    gold_mic: (sz) => `<svg width="${sz}" height="${sz}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="agGm" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fef08a"/><stop offset="100%" stop-color="#d97706"/></linearGradient></defs>
      <rect x="23" y="8" width="18" height="28" rx="9" fill="url(#agGm)" stroke="#fff" stroke-width="1.4"/>
      <path d="M16 30C16 39 23 46 32 46C41 46 48 39 48 30" stroke="#fef08a" stroke-width="4" stroke-linecap="round"/>
      <path d="M32 46V56M22 56H42" stroke="#f59e0b" stroke-width="4" stroke-linecap="round"/>
    </svg>`,
    rainbow: (sz) => `<svg width="${sz}" height="${sz}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M10 44A22 22 0 0 1 54 44" stroke="#f43f5e" stroke-width="5" stroke-linecap="round"/>
      <path d="M15 44A17 17 0 0 1 49 44" stroke="#f59e0b" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M20 44A12 12 0 0 1 44 44" stroke="#22c55e" stroke-width="4" stroke-linecap="round"/>
      <path d="M25 44A7 7 0 0 1 39 44" stroke="#3b82f6" stroke-width="4" stroke-linecap="round"/>
    </svg>`,
    music_note: (sz) => `<svg width="${sz}" height="${sz}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="agMn" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f472b6"/><stop offset="100%" stop-color="#38bdf8"/></linearGradient></defs>
      <path d="M26 44V16L50 10V38" stroke="url(#agMn)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="20" cy="46" r="8" fill="url(#agMn)"/>
      <circle cx="44" cy="40" r="8" fill="url(#agMn)"/>
    </svg>`,
    choco: (sz) => `<svg width="${sz}" height="${sz}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="14" y="14" width="36" height="36" rx="6" fill="#78350f" stroke="#fbbf24" stroke-width="2"/>
      <path d="M14 26H50M14 38H50M26 14V50M38 14V50" stroke="#451a03" stroke-width="2.2"/>
      <polygon points="14,34 50,24 50,50 14,50" fill="#ec4899" opacity="0.88"/>
    </svg>`,
    bracelet: (sz) => `<svg width="${sz}" height="${sz}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="32" cy="34" r="18" stroke="#fbbf24" stroke-width="5"/>
      <circle cx="32" cy="16" r="4.5" fill="#67e8f9"/><circle cx="49" cy="28" r="4.5" fill="#f472b6"/>
      <circle cx="44" cy="49" r="4.5" fill="#c084fc"/><circle cx="20" cy="49" r="4.5" fill="#38bdf8"/>
      <circle cx="15" cy="28" r="4.5" fill="#fbbf24"/>
    </svg>`,
    gold_box: (sz) => `<svg width="${sz}" height="${sz}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="agGb" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fef08a"/><stop offset="100%" stop-color="#b45309"/></linearGradient></defs>
      <rect x="12" y="24" width="40" height="28" rx="4" fill="url(#agGb)" stroke="#fff" stroke-width="1.2"/>
      <rect x="10" y="18" width="44" height="8" rx="2" fill="#fde68a"/>
      <rect x="29" y="18" width="6" height="34" fill="#e11d48"/>
    </svg>`
  };

  /* ── 9 Categories ──────────────────────────────────────────────────────── */
  const AURA_CATS = [
    { id: 'all', name: 'Tümü' },
    { id: 'flowers', name: 'Çiçekler' },
    { id: 'animals', name: 'Hayvanlar' },
    { id: 'hearts', name: 'Kalpler' },
    { id: 'rings', name: 'Yüzükler' },
    { id: 'royal', name: 'Kraliyet' },
    { id: 'music', name: 'Müzik' },
    { id: 'magic', name: 'Sihir' },
    { id: 'food', name: 'Tatlılar' },
    { id: 'luxury', name: 'Lüks' },
  ];

  /* Helper to compute tier & animation duration strictly per spec */
  function tierForCost(cost) {
    if (cost <= 25) return { tier: 't1', label: 'Klasik', durationMs: 1200 };
    if (cost <= 250) return { tier: 't2', label: 'Orta', durationMs: 2100 };
    if (cost <= 2500) return { tier: 't3', label: 'Değerli', durationMs: 3200 };
    return { tier: 't4', label: 'Efsanevi', durationMs: 4800 };
  }

  /* ── Exact 82-Gift Aura Catalog ────────────────────────────────────────── */
  const RAW_CATALOG = [
    // A. Çiçekler ve Doğa (9)
    { id: 'ag_red_rose', cat: 'flowers', name: 'Kırmızı Gül', cost: 1, img: 'assets/gifts/rose.webp', anim: 'bloom', fx: 'Kırmızı yapraklar açılır, yeşil sapı hafifçe sallanır.' },
    { id: 'ag_blue_rose', cat: 'flowers', name: 'Mavi Gül', cost: 1, img: 'assets/gifts/blue_rose.webp', anim: 'wave', fx: 'Mavi ışık dalgası üzerinden geçer.' },
    { id: 'ag_pink_rose', cat: 'flowers', name: 'Pembe Gül', cost: 1, img: 'assets/gifts/pink_rose.webp', anim: 'hearts', fx: 'Yapraklar kalp parçacıklarına dönüşür.' },
    { id: 'ag_daisy', cat: 'flowers', name: 'Papatya', cost: 5, svg: 'daisy', anim: 'spin', fx: 'Yaprakları dönerek açılır.' },
    { id: 'ag_red_tulip', cat: 'flowers', name: 'Kırmızı Lale', cost: 5, svg: 'tulip', anim: 'rise', fx: 'Yukarı doğru büyüyüp parlar.' },
    { id: 'ag_purple_orchid', cat: 'flowers', name: 'Mor Orkide', cost: 10, img: 'assets/gifts/lotus.webp', anim: 'bloom', fx: 'Çiçek açma animasyonu.' },
    { id: 'ag_clover', cat: 'flowers', name: 'Yonca', cost: 10, img: 'assets/gifts/clover.webp', anim: 'spin', fx: 'Yaprakları dönerek şans parıltısı saçar.' },
    { id: 'ag_rose_bouquet', cat: 'flowers', name: 'Gül Buketi', cost: 50, img: 'assets/gifts/bouquet.webp', anim: 'bloom', fx: 'Buket büyüyerek ekrana gelir.' },
    { id: 'ag_gold_rose', cat: 'flowers', name: 'Altın Gül', cost: 100, svg: 'gold_rose', anim: 'sparkle', fx: 'Altın ışıkla parlar.' },

    // B. Sevimli Hayvanlar (9)
    { id: 'ag_brown_bear', cat: 'animals', name: 'Kahverengi Ayıcık', cost: 10, img: 'assets/gifts/teddy_bear.webp', anim: 'bounce', fx: 'El sallar.' },
    { id: 'ag_pink_bear', cat: 'animals', name: 'Pembe Ayıcık', cost: 15, img: 'assets/gifts/lamb.webp', anim: 'hearts', fx: 'Kalp sarılır.' },
    { id: 'ag_panda', cat: 'animals', name: 'Panda', cost: 20, img: 'assets/gifts/panda.webp', anim: 'bounce', fx: 'Kalp tutup zıplar.' },
    { id: 'ag_cute_cat', cat: 'animals', name: 'Sevimli Kedi', cost: 10, img: 'assets/gifts/cute_cat.webp', anim: 'bounce', fx: 'Göz kırpar ve kuyruğunu sallar.' },
    { id: 'ag_bunny', cat: 'animals', name: 'Tavşan', cost: 15, img: 'assets/gifts/bunny.webp', anim: 'bounce', fx: 'Kulaklarını oynatır.' },
    { id: 'ag_penguin', cat: 'animals', name: 'Penguen', cost: 20, img: 'assets/gifts/penguin.webp', anim: 'slide', fx: 'Kayarak gelir.' },
    { id: 'ag_unicorn', cat: 'animals', name: 'Unicorn', cost: 50, img: 'assets/gifts/unicorn.webp', anim: 'rainbow', fx: 'Gökkuşağı oluşturur.' },
    { id: 'ag_gold_swan', cat: 'animals', name: 'Altın Kanatlı Kuğu', cost: 100, svg: 'swan', anim: 'fly', fx: 'Kanatlarını açar.' },
    { id: 'ag_dragon', cat: 'animals', name: 'Ejderha', cost: 500, svg: 'dragon', anim: 'flame', fx: 'Ağzından büyülü ışık çıkarır.' },

    // C. Kalpler ve Romantik Hediyeler (9)
    { id: 'ag_small_pink_heart', cat: 'hearts', name: 'Küçük Pembe Kalp', cost: 5, img: 'assets/gifts/broken_heart.webp', anim: 'hearts', fx: 'Atan kalp animasyonu.' },
    { id: 'ag_red_heart', cat: 'hearts', name: 'Kırmızı Kalp', cost: 10, img: 'assets/gifts/red_lips.webp', anim: 'hearts', fx: 'Büyüyüp küçülür.' },
    { id: 'ag_winged_heart', cat: 'hearts', name: 'Kanatlı Kalp', cost: 25, img: 'assets/gifts/winged_heart.webp', anim: 'fly', fx: 'Kanat çırparak uçar.' },
    { id: 'ag_crystal_heart', cat: 'hearts', name: 'Kristal Kalp', cost: 50, img: 'assets/gifts/crystal_heart.webp', anim: 'sparkle', fx: 'Işık kırılmaları oluşturur.' },
    { id: 'ag_gold_heart', cat: 'hearts', name: 'Altın Kalp', cost: 100, svg: 'gold_heart', anim: 'sparkle', fx: 'Altın parıltı yayar.' },
    { id: 'ag_locked_heart', cat: 'hearts', name: 'Kilitli Aşk Kalbi', cost: 150, img: 'assets/gifts/lock_heart.webp', anim: 'unlock', fx: 'Kilit açılır ve kalp parlar.' },
    { id: 'ag_love_letter', cat: 'hearts', name: 'Aşk Mektubu', cost: 20, img: 'assets/gifts/love_letter.webp', anim: 'bloom', fx: 'Mektup açılır, kalp çıkar.' },
    { id: 'ag_love_necklace', cat: 'hearts', name: 'Aşk Kolyesi', cost: 250, img: 'assets/gifts/necklace.webp', anim: 'spin', fx: 'Kolye dönerek parlar.' },
    { id: 'ag_infinity_love', cat: 'hearts', name: 'Sonsuz Aşk Sembolü', cost: 500, svg: 'infinity_sym', anim: 'sparkle', fx: 'Işıklı sonsuzluk hareketi.' },

    // D. Evlilik ve Yüzükler (6 — Özel Entegrasyon!)
    { id: 'ring_silver_pair', cat: 'rings', isRing: true, name: 'Gümüş Çift Yüzük', cost: 250, svg: 'ring_silver_pair', anim: 'ring-merge', fx: 'İki yüzük birbirine yaklaşarak birleşir.' },
    { id: 'ring_gold_pair', cat: 'rings', isRing: true, name: 'Altın Çift Alyans', cost: 500, svg: 'ring_gold_pair', anim: 'ring-merge', fx: 'İki yüzük döner ve altın ışık saçar.' },
    { id: 'ring_solitaire', cat: 'rings', isRing: true, name: 'Tektaş Pırlanta Yüzük', cost: 1000, svg: 'ring_solitaire', anim: 'sparkle', fx: 'Pırlanta ışıldar ve yıldız efekti oluşturur.' },
    { id: 'ring_royal_wedding', cat: 'rings', isRing: true, name: 'Kraliyet Evlilik Yüzüğü', cost: 2500, svg: 'ring_royal', anim: 'crown-glow', fx: 'İki yüzük birleşir, etrafında altın taç oluşur.' },
    { id: 'ring_infinity_love', cat: 'rings', isRing: true, name: 'Sonsuz Aşk Yüzüğü', cost: 5000, svg: 'ring_infinity', anim: 'ring-merge', fx: 'İki yüzük birleşerek sonsuzluk işareti oluşturur.' },
    { id: 'ring_legend_wedding', cat: 'rings', isRing: true, name: 'Efsanevi Evlilik Yüzüğü', cost: 10000, svg: 'ring_legend', anim: 'legend', fx: 'Ekranda büyük bir kalp, iki yüzük ve altın parçacıklar belirir.' },

    // E. Popülerlik ve Kraliyet (9)
    { id: 'ag_silver_star', cat: 'royal', name: 'Gümüş Yıldız', cost: 5, img: 'assets/gifts/snowflake.webp', anim: 'spin', fx: 'Döner.' },
    { id: 'ag_gold_star', cat: 'royal', name: 'Altın Yıldız', cost: 10, img: 'assets/gifts/star.webp', anim: 'sparkle', fx: 'Parlar.' },
    { id: 'ag_crystal_star', cat: 'royal', name: 'Kristal Yıldız', cost: 25, img: 'assets/gifts/shooting_star.webp', anim: 'sparkle', fx: 'Işık saçar.' },
    { id: 'ag_silver_crown', cat: 'royal', name: 'Gümüş Taç', cost: 50, img: 'assets/gifts/tiara.webp', anim: 'rise', fx: 'Hafifçe yükselir.' },
    { id: 'ag_gold_crown', cat: 'royal', name: 'Altın Taç', cost: 100, img: 'assets/gifts/crown.webp', anim: 'crown-glow', fx: 'Altın parıltılar çıkarır.' },
    { id: 'ag_queen_crown', cat: 'royal', name: 'Mücevherli Kraliçe Tacı', cost: 500, img: 'assets/gifts/gold_tiara.webp', anim: 'sparkle', fx: 'Taşları sırayla parlar.' },
    { id: 'ag_emperor_crown', cat: 'royal', name: 'İmparatorluk Tacı', cost: 1000, img: 'assets/gifts/royal_crown.webp', anim: 'crown-glow', fx: 'Etrafında altın ışık halkası oluşur.' },
    { id: 'ag_legend_crown', cat: 'royal', name: 'Efsanevi Kraliyet Tacı', cost: 2500, img: 'assets/gifts/royal_crown.webp', anim: 'confetti', fx: 'Büyük bir taç animasyonu ve yıldız yağmuru.' },
    { id: 'ag_diamond_throne', cat: 'royal', name: 'Elmas Taht', cost: 10000, svg: 'throne', anim: 'legend', fx: 'Taht ortaya çıkar ve ekranı altın ışık kaplar.' },

    // F. Müzik ve Eğlence (9)
    { id: 'ag_music_note', cat: 'music', name: 'Müzik Notası', cost: 5, svg: 'music_note', anim: 'bounce', fx: 'Zıplayarak hareket eder.' },
    { id: 'ag_headphones', cat: 'music', name: 'Kulaklık', cost: 15, img: 'assets/gifts/headphones.webp', anim: 'wave', fx: 'Ses dalgaları çıkarır.' },
    { id: 'ag_mic', cat: 'music', name: 'Mikrofon', cost: 25, img: 'assets/gifts/mic.webp', anim: 'rise', fx: 'Parlayarak yükselir.' },
    { id: 'ag_gold_mic', cat: 'music', name: 'Altın Mikrofon', cost: 100, svg: 'gold_mic', anim: 'sparkle', fx: 'Işık huzmeleri çıkarır.' },
    { id: 'ag_guitar', cat: 'music', name: 'Gitar', cost: 50, img: 'assets/gifts/guitar.webp', anim: 'bounce', fx: 'Telleri titreşir.' },
    { id: 'ag_vinyl', cat: 'music', name: 'Plak', cost: 20, img: 'assets/gifts/vinyl.webp', anim: 'spin', fx: 'Döner.' },
    { id: 'ag_gamepad', cat: 'music', name: 'Oyun Kolu', cost: 25, img: 'assets/gifts/gamepad.webp', anim: 'sparkle', fx: 'Tuşları ışıldar.' },
    { id: 'ag_clapper', cat: 'music', name: 'Sinema Klaketi', cost: 20, img: 'assets/gifts/clapper.webp', anim: 'bounce', fx: 'Açılıp kapanır.' },
    { id: 'ag_film_star', cat: 'music', name: 'Altın Film Yıldızı', cost: 250, img: 'assets/gifts/film_reel.webp', anim: 'confetti', fx: 'Kırmızı halı ve flaş efekti.' },

    // G. Sihir ve Fantastik Hediyeler (9)
    { id: 'ag_wand', cat: 'magic', name: 'Sihirli Değnek', cost: 15, img: 'assets/gifts/wand.webp', anim: 'sparkle', fx: 'Yıldız tozu saçar.' },
    { id: 'ag_potion', cat: 'magic', name: 'Büyülü İksir', cost: 25, img: 'assets/gifts/potion.webp', anim: 'wave', fx: 'İçindeki sıvı hareket eder.' },
    { id: 'ag_crystal_ball', cat: 'magic', name: 'Kristal Küre', cost: 50, img: 'assets/gifts/crystal_ball.webp', anim: 'galaxy', fx: 'İçinde galaksi döner.' },
    { id: 'ag_spell_book', cat: 'magic', name: 'Sihirli Kitap', cost: 100, img: 'assets/gifts/spell_book.webp', anim: 'bloom', fx: 'Sayfaları açılır, ışık çıkar.' },
    { id: 'ag_fireball', cat: 'magic', name: 'Ateş Topu', cost: 50, img: 'assets/gifts/fire.webp', anim: 'flame', fx: 'Alev animasyonu.' },
    { id: 'ag_ice_crystal', cat: 'magic', name: 'Buz Kristali', cost: 50, img: 'assets/gifts/crystal_cluster.webp', anim: 'sparkle', fx: 'Buz parçacıkları yayar.' },
    { id: 'ag_rainbow', cat: 'magic', name: 'Gökkuşağı', cost: 100, svg: 'rainbow', anim: 'rainbow', fx: 'Renkli ışık kemeri oluşur.' },
    { id: 'ag_dragon_egg', cat: 'magic', name: 'Ejderha Yumurtası', cost: 500, svg: 'egg_dragon', anim: 'bounce', fx: 'Çatlayarak ejderha çıkar.' },
    { id: 'ag_phoenix', cat: 'magic', name: 'Efsanevi Anka Kuşu', cost: 2500, svg: 'phoenix', anim: 'flame', fx: 'Kanatlarını açıp ateşli ışık saçar.' },

    // H. Yiyecek ve Tatlılar (9)
    { id: 'ag_lollipop', cat: 'food', name: 'Lolipop', cost: 5, img: 'assets/gifts/lollipop.webp', anim: 'spin', fx: 'Döner.' },
    { id: 'ag_choco', cat: 'food', name: 'Çikolata', cost: 10, svg: 'choco', anim: 'bloom', fx: 'Ambalajı açılır.' },
    { id: 'ag_coffee', cat: 'food', name: 'Kahve', cost: 10, img: 'assets/gifts/love_coffee.webp', anim: 'rise', fx: 'Buhar çıkarır.' },
    { id: 'ag_popcorn', cat: 'food', name: 'Patlamış Mısır', cost: 15, img: 'assets/gifts/popcorn.webp', anim: 'bounce', fx: 'Mısırlar zıplar.' },
    { id: 'ag_donut', cat: 'food', name: 'Donut', cost: 20, img: 'assets/gifts/donut.webp', anim: 'spin', fx: 'Döner ve şeker parçacıkları saçar.' },
    { id: 'ag_cupcake', cat: 'food', name: 'Cupcake', cost: 25, img: 'assets/gifts/cupcake.webp', anim: 'sparkle', fx: 'Üzerindeki krema parlar.' },
    { id: 'ag_heart_cake', cat: 'food', name: 'Kalpli Pasta', cost: 50, img: 'assets/gifts/cake.webp', anim: 'hearts', fx: 'Kalp parçacıkları çıkarır.' },
    { id: 'ag_gold_cake', cat: 'food', name: 'Altın Pasta', cost: 250, img: 'assets/gifts/strawberry_cake.webp', anim: 'sparkle', fx: 'Mumları yanar.' },
    { id: 'ag_giant_cake', cat: 'food', name: 'Dev Doğum Günü Pastası', cost: 500, img: 'assets/gifts/aura_giant_cake.webp', anim: 'confetti', fx: 'Pastanın üstünden konfeti çıkar.' },

    // I. Özel ve Lüks Hediyeler (13)
    { id: 'ag_gift_box', cat: 'luxury', name: 'Hediye Kutusu', cost: 10, img: 'assets/gifts/gift_box.webp', anim: 'bloom', fx: 'Kurdele açılır.' },
    { id: 'ag_gold_gift_box', cat: 'luxury', name: 'Altın Hediye Kutusu', cost: 100, svg: 'gold_box', anim: 'sparkle', fx: 'İçinden ışık çıkar.' },
    { id: 'ag_diamond_small', cat: 'luxury', name: 'Pırlanta', cost: 100, img: 'assets/gifts/amethyst_gem.webp', anim: 'sparkle', fx: 'Çok yönlü ışık kırılması.' },
    { id: 'ag_diamond_big', cat: 'luxury', name: 'Büyük Elmas', cost: 500, img: 'assets/gifts/diamond.webp', anim: 'spin', fx: 'Döner ve parlar.' },
    { id: 'ag_gold_necklace', cat: 'luxury', name: 'Altın Kolye', cost: 250, img: 'assets/gifts/necklace.webp', anim: 'rise', fx: 'Zincir sallanır.' },
    { id: 'ag_bracelet', cat: 'luxury', name: 'Mücevherli Bileklik', cost: 500, svg: 'bracelet', anim: 'sparkle', fx: 'Taşları ışıldar.' },
    { id: 'ag_gold_key', cat: 'luxury', name: 'Altın Anahtar', cost: 100, img: 'assets/gifts/gold_key.webp', anim: 'unlock', fx: 'Dönerek kilidi açar.' },
    { id: 'ag_hourglass', cat: 'luxury', name: 'Kristal Kum Saati', cost: 250, img: 'assets/gifts/hourglass.webp', anim: 'spin', fx: 'Kumlar hareket eder.' },
    { id: 'ag_sportscar', cat: 'luxury', name: 'Lüks Spor Araba', cost: 1000, svg: 'sportscar', anim: 'slide', fx: 'Farlar yanar ve araba ekrana girer.' },
    { id: 'ag_gold_heli', cat: 'luxury', name: 'Altın Helikopter', cost: 2500, svg: 'helicopter', anim: 'fly', fx: 'Pervaneler dönerek uçar.' },
    { id: 'ag_aura_rocket', cat: 'luxury', name: 'Özel Aura Roketi', cost: 5000, img: 'assets/gifts/rocket.webp', anim: 'rocket', fx: 'Alev ve yıldız efektleriyle yükselir.' },
    { id: 'ag_galaxy_orb', cat: 'luxury', name: 'Galaksi Küresi', cost: 5000, img: 'assets/gifts/saturn.webp', anim: 'galaxy', fx: 'İçinde yıldızlar döner.' },
    { id: 'ag_gold_monument', cat: 'luxury', name: 'Efsanevi Altın Anıt', cost: 10000, svg: 'monument', anim: 'legend', fx: 'Büyük bir ışık gösterisiyle belirir.' },
  ];

  const AURA_GIFT_CATALOG = RAW_CATALOG.map(g => {
    const t = tierForCost(g.cost);
    return Object.assign({}, g, {
      tier: t.tier,
      tierLabel: t.label,
      durationMs: t.durationMs,
      icon: g.name,
    });
  });

  function renderAuraGiftSticker(gift, size = 44) {
    if (!gift) return '';
    const sz = Math.max(20, Math.min(180, Number(size) || 44));
    const safeAlt = typeof window.esc === 'function' ? window.esc(gift.name || 'Hediye') : String(gift.name || 'Hediye');
    if (gift.svg && SVG_STICKERS[gift.svg]) {
      return `<span class="aura-sticker-svg" style="width:${sz}px;height:${sz}px;display:inline-flex;align-items:center;justify-content:center;">${SVG_STICKERS[gift.svg](sz)}</span>`;
    }
    if (gift.img && /^assets\/gifts\/[a-z0-9_]+\.webp$/.test(gift.img)) {
      return `<img src="${gift.img}" alt="${safeAlt}" class="aura-sticker-img" style="width:${sz}px;height:${sz}px;object-fit:contain;display:inline-block;" loading="eager" />`;
    }
    return '';
  }

  /* ── Security & Ledger State ───────────────────────────────────────────── */
  let _inFlightTx = false;

  function ensureStoreState() {
    window.state = window.state || {};
    if (!Array.isArray(window.state.auraGiftLedger)) window.state.auraGiftLedger = [];
    if (!Array.isArray(window.state.processedAuraTxIds)) window.state.processedAuraTxIds = [];
    if (!Array.isArray(window.state.userRings)) window.state.userRings = [];
    if (!Array.isArray(window.state.giftHistory)) window.state.giftHistory = [];
    if (!Array.isArray(window.state.notifications)) window.state.notifications = [];
    window.ui = window.ui || {};
    if (!window.ui.auraCat) window.ui.auraCat = 'all';
  }

  function findGift(giftId) {
    return AURA_GIFT_CATALOG.find(g => g.id === giftId) || null;
  }

  function getBalance() {
    const me = window.getMe ? window.getMe() : null;
    return me ? Math.max(0, Number(me.orbs) || 0) : 0;
  }

  function recordLedger(entry) {
    ensureStoreState();
    window.state.auraGiftLedger.unshift(entry);
    if (window.state.auraGiftLedger.length > 200) {
      window.state.auraGiftLedger = window.state.auraGiftLedger.slice(0, 200);
    }
  }

  function safeToast(msg) {
    if (typeof window.showToast === 'function') window.showToast(msg);
  }

  /* ── Send Regular Aura Gift (idempotent + atomic rollback + anti-self) ─── */
  function sendAuraGift(giftId, targetId, opts = {}) {
    ensureStoreState();
    if (_inFlightTx) {
      safeToast('İşlem devam ediyor, lütfen bekle.');
      return { ok: false, reason: 'in_flight' };
    }
    const me = window.getMe ? window.getMe() : null;
    const gift = findGift(giftId);
    const target = window.getUser ? window.getUser(targetId) : null;
    if (!me || !gift || !target) {
      safeToast('Geçerli bir alıcı ve hediye seç.');
      return { ok: false, reason: 'invalid' };
    }
    if (gift.isRing) {
      return buyAuraRing(gift.id);
    }
    // Block self-gifting to prevent fake popularity inflation
    if (target.id === me.id) {
      safeToast('Kendi kendine hediye gönderemezsin.');
      return { ok: false, reason: 'self_gift' };
    }
    const txId = opts.txId || (`atx_${me.id}_${target.id}_${gift.id}_${Date.now()}`);
    if (window.state.processedAuraTxIds.includes(txId)) {
      safeToast('Bu hediye işlemi zaten tamamlandı.');
      return { ok: false, reason: 'duplicate' };
    }
    const bal = getBalance();
    if (bal < gift.cost) {
      safeToast(`Yetersiz Aura bakiyesi! Gerekli: ${gift.cost.toLocaleString('tr-TR')} Aura (Mevcut: ${bal.toLocaleString('tr-TR')})`);
      return { ok: false, reason: 'insufficient_balance' };
    }

    _inFlightTx = true;
    const prevOrbs = Number(me.orbs) || 0;
    const prevPop = Number(target.popularity) || 0;
    const auraMult = typeof window.getVipAuraMultiplier === 'function' ? window.getVipAuraMultiplier(me, target) : 1;
    const auraAward = gift.cost * auraMult;

    try {
      me.orbs = prevOrbs - gift.cost;
      target.popularity = prevPop + auraAward;
      target.giftsReceived = (Number(target.giftsReceived) || 0) + 1;
      target.giftCollection = target.giftCollection || {};
      target.giftCollection[gift.id] = (Number(target.giftCollection[gift.id]) || 0) + 1;
      window.state.processedAuraTxIds.push(txId);

      const nowStr = typeof window.nowTime === 'function' ? window.nowTime() : '';
      const nowMs = Date.now();
      const historyEntry = {
        id: 'gh_' + nowMs + '_' + Math.random().toString(36).slice(2, 5),
        txId,
        senderId: me.id,
        recipientId: target.id,
        from: me.name,
        to: target.name,
        recipientName: target.name,
        kind: 'gift',
        giftId: gift.id,
        name: gift.name,
        img: gift.img || '',
        svg: gift.svg || '',
        icon: gift.name,
        qty: 1,
        cost: gift.cost,
        totalCost: gift.cost,
        auraAmount: auraAward,
        ts: nowStr,
        time: nowStr ? `Şimdi ${nowStr}` : 'Şimdi',
        createdAtMs: nowMs,
      };
      window.state.giftHistory.unshift(historyEntry);

      recordLedger({
        txId,
        type: 'aura_gift_send',
        senderId: me.id,
        recipientId: target.id,
        giftId: gift.id,
        giftName: gift.name,
        cost: gift.cost,
        auraAward,
        createdAtMs: nowMs,
      });

      // Push recipient notification (auto-pruned after 24h)
      window.state.notifications.unshift({
        id: 'an_' + nowMs + '_' + Math.random().toString(36).slice(2, 5),
        type: 'aura_gift',
        senderId: me.id,
        recipientId: target.id,
        text: `${me.name}, sana ${gift.name} gönderdi! (+${auraAward.toLocaleString('tr-TR')} Aura)`,
        time: nowStr || 'Şimdi',
        ts: nowStr || 'Şimdi',
        createdAtMs: nowMs,
        read: false,
      });

      // Update mutual Aura bond & Family score
      if (typeof window.addDmAuraBond === 'function') window.addDmAuraBond(target.id, auraAward);
      if (window.FAMILY && typeof window.FAMILY.recordMutualAura === 'function') {
        window.FAMILY.recordMutualAura(me.id, target.id, auraAward);
      }
      if (window.ui?.activeRoomId && window.PK_BATTLE && typeof window.PK_BATTLE.recordGift === 'function') {
        window.PK_BATTLE.recordGift({
          roomId: window.ui.activeRoomId,
          senderId: me.id,
          targetId: target.id,
          gift,
          baseAuraValue: auraAward,
          txId,
        });
      }
      if (typeof window.addTx === 'function') window.addTx(`${target.name} ← ${gift.name}`, -gift.cost, 'spend');
      if (typeof window.saveVexonaState === 'function') window.saveVexonaState();
      if (typeof window.renderTopbar === 'function') window.renderTopbar();

      playSendOverlay(me, target, gift, auraAward, auraMult);
      return { ok: true, txId, auraAward };
    } catch (err) {
      // Atomic rollback on unexpected error
      me.orbs = prevOrbs;
      target.popularity = prevPop;
      safeToast('Hediye gönderilirken hata oluştu, Aura bakiyen iade edildi.');
      return { ok: false, reason: 'error', error: String(err) };
    } finally {
      _inFlightTx = false;
    }
  }

  /* ── Purchase Marriage Ring into Inventory (No automatic marriage!) ────── */
  function buyAuraRing(giftId) {
    ensureStoreState();
    const me = window.getMe ? window.getMe() : null;
    const gift = findGift(giftId);
    if (!me || !gift || !gift.isRing) return { ok: false, reason: 'invalid' };
    const bal = getBalance();
    if (bal < gift.cost) {
      safeToast(`Yetersiz Aura! ${gift.name} için ${gift.cost.toLocaleString('tr-TR')} Aura gerekli.`);
      return { ok: false, reason: 'insufficient_balance' };
    }
    me.orbs = bal - gift.cost;
    const instance = {
      id: 'ring_inst_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      ringId: gift.id,
      name: gift.name,
      cost: gift.cost,
      svg: gift.svg || '',
      img: gift.img || '',
      icon: '💍',
      ownerId: me.id,
      purchasedBy: me.id,
      status: 'available',
      purchasedAtMs: Date.now(),
    };
    window.state.userRings.unshift(instance);
    recordLedger({
      txId: 'rtx_' + Date.now(),
      type: 'ring_purchase',
      senderId: me.id,
      giftId: gift.id,
      giftName: gift.name,
      ringInstanceId: instance.id,
      cost: gift.cost,
      createdAtMs: Date.now(),
    });
    if (typeof window.addTx === 'function') window.addTx(`${gift.name} (Envanter)`, -gift.cost, 'spend');
    if (typeof window.saveVexonaState === 'function') window.saveVexonaState();
    if (typeof window.renderTopbar === 'function') window.renderTopbar();
    syncStoreUI();
    safeToast(`${gift.name} envanterine eklendi! Şimdi birine evlilik teklifi olarak gönderebilirsin.`);
    return { ok: true, instance };
  }

  function proposeMarriageWithRing(ringInstanceId, targetId) {
    ensureStoreState();
    const me = window.getMe ? window.getMe() : null;
    if (!me || !targetId || targetId === me.id) {
      safeToast('Evlilik teklifi için geçerli bir kullanıcı seç.');
      return { ok: false };
    }
    if (window.FAMILY && typeof window.FAMILY.sendMarriageProposal === 'function') {
      const res = window.FAMILY.sendMarriageProposal(targetId, ringInstanceId);
      if (res && res.ok) {
        const ring = window.state.userRings.find(r => r && r.id === ringInstanceId);
        const gift = ring ? findGift(ring.ringId) : null;
        const target = window.getUser ? window.getUser(targetId) : null;
        if (gift && target) playSendOverlay(me, target, gift, gift.cost, 1, 'evlilik teklifi gönderdi!');
        syncStoreUI();
      }
      return res;
    }
    safeToast('Ailem evlilik sistemi hazır değil.');
    return { ok: false };
  }

  /* ── Full Send Animation Overlay (Avatars + Gift + Particles) ──────────── */
  function playSendOverlay(sender, recipient, gift, auraAward, auraMult = 1, customAction = '') {
    let el = document.getElementById('aura-gift-stage');
    if (el) el.remove();
    el = document.createElement('div');
    el.id = 'aura-gift-stage';
    el.className = `aura-gift-stage tier-${gift.tier} anim-${gift.anim}`;
    const sAv = typeof window.renderUserAvatar === 'function' ? window.renderUserAvatar(sender, 54, false) : '';
    const rAv = typeof window.renderUserAvatar === 'function' ? window.renderUserAvatar(recipient, 54, false) : '';
    const sName = typeof window.esc === 'function' ? window.esc(sender?.name || 'Kullanıcı') : (sender?.name || 'Kullanıcı');
    const rName = typeof window.esc === 'function' ? window.esc(recipient?.name || 'Kullanıcı') : (recipient?.name || 'Kullanıcı');
    const gName = typeof window.esc === 'function' ? window.esc(gift.name) : gift.name;
    const msg = customAction
      ? `<b>${sName}</b>, <b>${rName}</b> kişisine <b>${gName}</b> ile ${customAction}`
      : `<b>${sName}</b>, <b>${rName}</b> kişisine <b>${gName}</b> gönderdi!`;
    el.innerHTML = `
      <div class="aura-stage-backdrop"></div>
      <div class="aura-stage-particles" aria-hidden="true">
        <i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>
      </div>
      <div class="aura-stage-card">
        <div class="aura-stage-avatars">
          <div class="aura-av-wrap">${sAv}<span>${sName}</span></div>
          <div class="aura-av-arrow">→</div>
          <div class="aura-av-wrap">${rAv}<span>${rName}</span></div>
        </div>
        <div class="aura-stage-hero">${renderAuraGiftSticker(gift, gift.tier === 't4' ? 128 : 108)}</div>
        <div class="aura-stage-title">${msg}</div>
        <div class="aura-stage-meta">
          <span class="aura-stage-price">+${Number(auraAward || gift.cost).toLocaleString('tr-TR')} Aura${auraMult > 1 ? ' • VIP 2x' : ''}</span>
          <span class="aura-stage-fx">${typeof window.esc === 'function' ? window.esc(gift.fx || '') : ''}</span>
        </div>
        <div class="aura-stage-hint">Kapatmak için dokun</div>
      </div>`;
    el.onclick = () => el.remove();
    document.body.appendChild(el);
    setTimeout(() => {
      if (el && el.parentNode) el.remove();
    }, gift.durationMs || 2000);
  }

  /* ── Category & Store UI (Zero-Flicker In-Place Updates) ───────────────── */
  function buildCardsHtml(cat, targetId) {
    ensureStoreState();
    const me = window.getMe ? window.getMe() : null;
    const myRings = (window.state.userRings || []).filter(r => r && r.ownerId === me?.id && r.status === 'available');
    const items = AURA_GIFT_CATALOG.filter(g => cat === 'all' || g.cat === cat);
    return items.map(g => {
      const ownedRing = g.isRing ? myRings.find(r => r.ringId === g.id) : null;
      const safeName = typeof window.esc === 'function' ? window.esc(g.name) : g.name;
      const safeFx = typeof window.esc === 'function' ? window.esc(g.fx) : g.fx;
      const btnHtml = g.isRing
        ? (ownedRing
          ? `<button type="button" class="btn-primary aura-card-btn" onclick="window.AURA_STORE.proposeMarriageWithRing('${ownedRing.id}', window.AURA_STORE.getTargetId())">Teklif Et</button>`
          : `<button type="button" class="btn-gold aura-card-btn" onclick="window.AURA_STORE.buyAuraRing('${g.id}')">Satın Al</button>`)
        : `<button type="button" class="btn-gold aura-card-btn" onclick="window.AURA_STORE.sendAuraGift('${g.id}', window.AURA_STORE.getTargetId())">✨ Aurala</button>`;
      return `
        <div class="aura-gift-card aura-tier-${g.tier}">
          <div class="aura-card-top">
            <span class="aura-tier-pill">${g.tierLabel}</span>
            ${g.isRing ? '<span class="aura-ring-pill">Evlilik</span>' : ''}
          </div>
          <div class="aura-card-art" onclick="window.AURA_STORE.previewGift('${g.id}')" title="${safeFx}">
            ${renderAuraGiftSticker(g, 56)}
          </div>
          <div class="aura-card-name">${safeName}</div>
          <div class="aura-card-price">${g.cost.toLocaleString('tr-TR')} Aura</div>
          <div class="aura-card-fx">${safeFx}</div>
          ${btnHtml}
        </div>`;
    }).join('');
  }

  function getTargetId() {
    const sel = document.getElementById('aura-target-select');
    if (sel && sel.value) return sel.value;
    if (window.ui && window.ui.auraTargetUserId) return window.ui.auraTargetUserId;
    const me = window.getMe ? window.getMe() : null;
    const other = (window.state.users || []).find(u => u && u.id !== me?.id);
    return other ? other.id : '';
  }

  function setCat(cat) {
    ensureStoreState();
    window.ui.auraCat = cat;
    document.querySelectorAll('#aura-cat-tabs button[data-cat]').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-cat') === cat);
    });
    const grid = document.getElementById('aura-store-grid');
    if (grid) {
      grid.innerHTML = buildCardsHtml(cat, getTargetId());
      grid.scrollTop = 0;
    }
  }

  function syncStoreUI() {
    const balEl = document.getElementById('aura-store-balance');
    if (balEl) balEl.textContent = `${getBalance().toLocaleString('tr-TR')} Aura`;
    const grid = document.getElementById('aura-store-grid');
    if (grid) grid.innerHTML = buildCardsHtml(window.ui.auraCat || 'all', getTargetId());
  }

  function previewGift(giftId) {
    const me = window.getMe ? window.getMe() : null;
    const target = (window.getUser ? window.getUser(getTargetId()) : null) || me;
    const gift = findGift(giftId);
    if (!me || !gift) return;
    playSendOverlay(me, target, gift, gift.cost, 1, 'önizliyor:');
  }

  function renderStoreHtml(isFullscreen = false) {
    ensureStoreState();
    const me = window.getMe ? window.getMe() : null;
    const others = (window.state.users || []).filter(u => u && u.id !== me?.id);
    const activeTarget = window.ui.auraTargetUserId || (others[0]?.id || '');
    const cat = window.ui.auraCat || 'all';
    return `
      <div class="aura-store-wrap${isFullscreen ? ' is-fs' : ''}">
        <div class="aura-store-head">
          <div>
            <div class="aura-store-title" style="color:#fbbf24;background:linear-gradient(135deg,#fef08a,#f59e0b);-webkit-background-clip:text;-webkit-text-fill-color:transparent;">AURA Özel Hediye Mağazası</div>
            <div class="aura-store-sub">${AURA_GIFT_CATALOG.length} özel animasyonlu hediye</div>
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            <span id="aura-store-balance" class="badge-pill amber">${getBalance().toLocaleString('tr-TR')} Aura</span>
            ${isFullscreen ? `<button type="button" class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS?.close || '✕'}</button>` : ''}
          </div>
        </div>
        <div class="aura-target-row">
          <label for="aura-target-select">Alıcı:</label>
          <select id="aura-target-select" onchange="window.ui.auraTargetUserId=this.value">
            ${others.map(u => `<option value="${u.id}" ${u.id === activeTarget ? 'selected' : ''}>${typeof window.esc === 'function' ? window.esc(u.name) : u.name}</option>`).join('')}
          </select>
        </div>
        <div id="aura-cat-tabs" class="aura-cat-tabs">
          ${AURA_CATS.map(c => `<button type="button" data-cat="${c.id}" class="pill-tab ${cat === c.id ? 'active' : ''}" onclick="window.AURA_STORE.setCat('${c.id}')">${c.name}</button>`).join('')}
        </div>
        <div id="aura-store-grid" class="aura-store-grid">
          ${buildCardsHtml(cat, activeTarget)}
        </div>
      </div>`;
  }

  function openAuraStoreModal(targetUserId = '', initialCat = 'all') {
    ensureStoreState();
    if (targetUserId) window.ui.auraTargetUserId = targetUserId;
    if (initialCat) window.ui.auraCat = initialCat;
    window.openModal('aura_gift_store', targetUserId || '');
  }

  window.AURA_STORE = {
    AURA_CATS,
    AURA_GIFT_CATALOG,
    renderAuraGiftSticker,
    sendAuraGift,
    buyAuraRing,
    proposeMarriageWithRing,
    playSendOverlay,
    previewGift,
    setCat,
    syncStoreUI,
    getTargetId,
    renderStoreHtml,
    openAuraStoreModal,
  };
})();
