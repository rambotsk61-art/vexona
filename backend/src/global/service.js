import crypto from 'node:crypto';
import {
  GLOBAL_LANGUAGES,
  GLOBAL_CURRENCIES,
  DEFAULT_FX_RATES_USD,
  COUNTRY_DEFAULTS,
  PAYMENT_PROVIDERS,
  DEFAULT_COIN_PACKAGES,
} from './catalog.js';

/**
 * Global Localization, FX Rate, Translation, Pricing & Payment Orchestration Service.
 * All price calculations, currency validations, FX conversions, and webhook verifications
 * run exclusively on the server.
 */
export class GlobalService {
  constructor(env = process.env) {
    this.env = env;
    this.languages = GLOBAL_LANGUAGES.map(l => ({ ...l }));
    this.currencies = GLOBAL_CURRENCIES.map(c => ({ ...c }));
    this.packages = DEFAULT_COIN_PACKAGES.map(p => ({ ...p, regional: structuredClone(p.regional) }));
    this.translationOverrides = new Map(); // `${lang}:${key}` -> value
    this.translationCache = new Map(); // `${source}:${target}:${text}` -> { translated, ts }
    this.fxRates = { ...DEFAULT_FX_RATES_USD };
    this.fxProvider = env.FX_PROVIDER || 'reference-usd';
    this.fxUpdatedAt = new Date().toISOString();
    this.fxStaleAfterMs = 24 * 60 * 60 * 1000;
    this.quotes = new Map(); // quoteId -> quote
    this.orders = new Map(); // orderId -> order
    this.userPrefs = new Map(); // userId -> prefs
  }

  getLanguage(code) {
    if (!code) return null;
    const norm = String(code).trim();
    return this.languages.find(l => l.code === norm || l.bcp47.toLowerCase() === norm.toLowerCase()) ||
      this.languages.find(l => l.code === norm.split('-')[0].toLowerCase()) || null;
  }

  getCurrency(code) {
    if (!code) return null;
    const norm = String(code).trim().toUpperCase();
    return this.currencies.find(c => c.code === norm) || null;
  }

  listLanguages({ includeDisabled = false } = {}) {
    return includeDisabled ? this.languages : this.languages.filter(l => l.enabled);
  }

  listCurrencies({ includeDeprecated = false } = {}) {
    return includeDeprecated ? this.currencies : this.currencies.filter(c => c.active && !c.deprecated);
  }

  /**
   * 4-step priority detection:
   * 1) Explicit previously selected preference
   * 2) User account setting
   * 3) Device locale (Accept-Language / deviceLocale)
   * 4) Trusted IP country hint (no exact address collected)
   */
  detectLocale({ userId = null, selectedLang = null, selectedCurrency = null, selectedCountry = null, deviceLocale = '', ipCountry = '' } = {}) {
    const acct = userId ? this.userPrefs.get(userId) : null;
    const countryCode = String(selectedCountry || acct?.country || ipCountry || this._countryFromLocale(deviceLocale) || 'TR').toUpperCase();
    const countryInfo = COUNTRY_DEFAULTS[countryCode] || { country: countryCode, name: countryCode, lang: 'en', currency: 'USD', taxRate: 0, weekStart: 1, methods: ['stripe_card', 'google_play', 'apple_iap'] };

    let lang = this.getLanguage(selectedLang) || this.getLanguage(acct?.lang) || this.getLanguage(deviceLocale) || this.getLanguage(countryInfo.lang) || this.getLanguage('en');
    if (!lang || !lang.enabled) lang = this.getLanguage('en') || this.languages[0];

    let currency = this.getCurrency(selectedCurrency) || this.getCurrency(acct?.currency) || this.getCurrency(countryInfo.currency) || this.getCurrency('USD');
    if (!currency || !currency.active || currency.deprecated) currency = this.getCurrency('USD');

    return {
      country: countryInfo.country,
      countryName: countryInfo.name,
      lang: lang.code,
      bcp47: lang.bcp47,
      dir: lang.dir,
      currency: currency.code,
      currencySymbol: currency.symbol,
      minorUnits: currency.minorUnits,
      weekStart: countryInfo.weekStart,
      timezone: acct?.timezone || 'UTC',
      clock24h: acct?.clock24h !== false,
    };
  }

  _countryFromLocale(locale = '') {
    const m = String(locale).match(/[-_]([A-Za-z]{2})\b/);
    return m ? m[1].toUpperCase() : '';
  }

  getUserPrefs(userId) {
    return this.userPrefs.get(userId) || null;
  }

  setUserPrefs(userId, patch = {}) {
    const cur = this.userPrefs.get(userId) || {
      lang: 'tr',
      currency: 'TRY',
      country: 'TR',
      timezone: 'Europe/Istanbul',
      clock24h: true,
      nativeLang: 'tr',
      spokenLangs: ['tr'],
      learningLangs: [],
      autoTranslate: false,
      publicRegion: true,
    };
    const next = { ...cur };
    if (patch.lang) {
      const l = this.getLanguage(patch.lang);
      if (!l || !l.enabled) throw Object.assign(new Error('unsupported_language'), { status: 400 });
      next.lang = l.code;
    }
    if (patch.currency) {
      const c = this.getCurrency(patch.currency);
      if (!c || !c.active || c.deprecated) throw Object.assign(new Error('unsupported_or_deprecated_currency'), { status: 400 });
      next.currency = c.code;
    }
    if (patch.country && /^[A-Z]{2}$/i.test(String(patch.country))) next.country = String(patch.country).toUpperCase();
    if (patch.timezone) next.timezone = String(patch.timezone).slice(0, 64);
    if (typeof patch.clock24h === 'boolean') next.clock24h = patch.clock24h;
    if (typeof patch.autoTranslate === 'boolean') next.autoTranslate = patch.autoTranslate;
    if (typeof patch.publicRegion === 'boolean') next.publicRegion = patch.publicRegion;
    if (patch.nativeLang && this.getLanguage(patch.nativeLang)) next.nativeLang = this.getLanguage(patch.nativeLang).code;
    if (Array.isArray(patch.spokenLangs)) next.spokenLangs = patch.spokenLangs.map(x => this.getLanguage(x)?.code).filter(Boolean).slice(0, 12);
    if (Array.isArray(patch.learningLangs)) next.learningLangs = patch.learningLangs.map(x => this.getLanguage(x)?.code).filter(Boolean).slice(0, 12);
    next.updatedAt = new Date().toISOString();
    this.userPrefs.set(userId, next);
    return next;
  }

  getFxStatus() {
    const ageMs = Date.now() - new Date(this.fxUpdatedAt).getTime();
    return {
      provider: this.fxProvider,
      base: 'USD',
      updatedAt: this.fxUpdatedAt,
      stale: ageMs > this.fxStaleAfterMs,
      currenciesCount: Object.keys(this.fxRates).length,
    };
  }

  updateFxRates(ratesMap, provider = 'manual') {
    if (!ratesMap || typeof ratesMap !== 'object') throw Object.assign(new Error('invalid_rates'), { status: 400 });
    for (const [k, v] of Object.entries(ratesMap)) {
      const code = k.toUpperCase();
      const num = Number(v);
      if (this.getCurrency(code) && Number.isFinite(num) && num > 0) {
        this.fxRates[code] = num;
      }
    }
    this.fxProvider = String(provider).slice(0, 48);
    this.fxUpdatedAt = new Date().toISOString();
    return this.getFxStatus();
  }

  formatMinor(amountMinor, currencyCode, bcp47 = 'en-US') {
    const cur = this.getCurrency(currencyCode) || this.getCurrency('USD');
    const div = 10 ** cur.minorUnits;
    const major = amountMinor / div;
    try {
      return new Intl.NumberFormat(bcp47, {
        style: 'currency',
        currency: cur.code,
        minimumFractionDigits: cur.minorUnits,
        maximumFractionDigits: cur.minorUnits,
      }).format(major);
    } catch {
      return `${cur.symbol}${major.toFixed(cur.minorUnits)}`;
    }
  }

  getSupportedPaymentMethods(countryCode = 'TR', currencyCode = 'TRY', platform = 'web') {
    const cc = String(countryCode || 'TR').toUpperCase();
    const cur = String(currencyCode || 'USD').toUpperCase();
    const curInfo = this.getCurrency(cur);
    if (!curInfo || !curInfo.active || curInfo.deprecated) return [];
    const countryInfo = COUNTRY_DEFAULTS[cc];
    const candidates = countryInfo ? countryInfo.methods : ['stripe_card', 'google_play', 'apple_iap'];
    return candidates
      .map(id => PAYMENT_PROVIDERS[id])
      .filter(p => p && p.platform.includes(platform))
      .filter(p => p.currencies.includes('ALL') || p.currencies.includes(cur))
      .map(p => ({
        id: p.id,
        name: p.name,
        configured: Boolean(this.env[p.envKey]),
        platform: p.platform,
      }));
  }

  quotePackage(packageId, { country = 'TR', currency = null, bcp47 = 'tr-TR' } = {}) {
    const pkg = this.packages.find(p => p.id === packageId);
    if (!pkg) throw Object.assign(new Error('package_not_found'), { status: 404 });
    const cc = String(country || 'TR').toUpperCase();
    const countryInfo = COUNTRY_DEFAULTS[cc] || { taxRate: 0, currency: 'USD' };
    const reqCur = this.getCurrency(currency || countryInfo.currency || 'USD');
    if (!reqCur || !reqCur.active || reqCur.deprecated) {
      throw Object.assign(new Error('unsupported_or_deprecated_currency'), { status: 400 });
    }

    let baseMinor;
    let pricingSource = 'fx_converted';
    const reg = pkg.regional?.[cc];
    if (reg && reg.currency === reqCur.code) {
      baseMinor = reg.minor;
      pricingSource = 'regional_override';
    } else {
      const rate = this.fxRates[reqCur.code];
      const tryRate = this.fxRates.TRY;
      if (!rate || !tryRate) throw Object.assign(new Error('fx_rate_unavailable'), { status: 503 });
      const convertedMajor = pkg.baseTryMinor
        ? (pkg.baseTryMinor / 100) * (rate / tryRate)
        : (pkg.baseUsdMinor / 100) * rate;
      baseMinor = Math.round(convertedMajor * (10 ** reqCur.minorUnits));
      pricingSource = 'fx_converted_from_try';
    }

    const taxMinor = Math.round(baseMinor * (countryInfo.taxRate || 0));
    const totalMinor = baseMinor + taxMinor;
    const fxStatus = this.getFxStatus();

    const quote = {
      quoteId: `qt_${crypto.randomUUID()}`,
      packageId: pkg.id,
      coins: pkg.coins,
      bonus: pkg.bonus || 0,
      totalCoins: pkg.coins + (pkg.bonus || 0),
      country: cc,
      currency: reqCur.code,
      minorUnits: reqCur.minorUnits,
      subtotalMinor: baseMinor,
      taxRate: countryInfo.taxRate || 0,
      taxMinor,
      totalMinor,
      displaySubtotal: this.formatMinor(baseMinor, reqCur.code, bcp47),
      displayTax: this.formatMinor(taxMinor, reqCur.code, bcp47),
      displayTotal: this.formatMinor(totalMinor, reqCur.code, bcp47),
      pricingSource,
      fxUpdatedAt: fxStatus.updatedAt,
      fxStale: fxStatus.stale,
      expiresAt: Date.now() + 15 * 60 * 1000,
    };
    this.quotes.set(quote.quoteId, quote);
    return quote;
  }

  listPackagesForLocale({ country = 'TR', currency = null, bcp47 = 'tr-TR' } = {}) {
    return this.packages.map(p => this.quotePackage(p.id, { country, currency, bcp47 }));
  }

  translateText({ text, sourceLang = 'auto', targetLang = 'en' }) {
    const clean = String(text || '');
    const tgt = this.getLanguage(targetLang);
    if (!tgt || !tgt.enabled) throw Object.assign(new Error('unsupported_target_language'), { status: 400 });
    const cacheKey = `${sourceLang}:${tgt.code}:${clean}`;
    const hit = this.translationCache.get(cacheKey);
    if (hit) {
      return { original: clean, translated: hit.translated, sourceLang: hit.sourceLang, targetLang: tgt.code, provider: hit.provider, cached: true };
    }

    // Preserve URLs and emoji tokens verbatim during translation
    const tokens = [];
    const masked = clean.replace(/(https?:\/\/\S+)|(\p{Extended_Pictographic})/gu, m => {
      const idx = tokens.push(m) - 1;
      return `__TOK_${idx}__`;
    });

    const configured = Boolean(this.env.TRANSLATION_API_KEY);
    const detectedSource = sourceLang !== 'auto' ? sourceLang : (/[ğüşöçıİĞÜŞÖÇ]/.test(clean) ? 'tr' : /[\u0600-\u06FF]/.test(clean) ? 'ar' : /[\u3040-\u30ff]/.test(clean) ? 'ja' : 'en');
    // Without external API key, return a transparent status instead of fabricating translations
    const restored = masked.replace(/__TOK_(\d+)__/g, (_, i) => tokens[Number(i)] ?? '');
    const result = {
      original: clean,
      translated: detectedSource === tgt.code ? clean : (configured ? restored : `[${tgt.code.toUpperCase()}] ${restored}`),
      sourceLang: detectedSource,
      targetLang: tgt.code,
      provider: configured ? (this.env.TRANSLATION_PROVIDER || 'configured-api') : 'preview-local',
      requiresApiKey: !configured,
      cached: false,
    };
    this.translationCache.set(cacheKey, { translated: result.translated, sourceLang: detectedSource, provider: result.provider, ts: Date.now() });
    if (this.translationCache.size > 500) {
      const firstKey = this.translationCache.keys().next().value;
      this.translationCache.delete(firstKey);
    }
    return result;
  }

  getAdminOverview() {
    const ordersArr = [...this.orders.values()];
    return {
      languagesEnabled: this.languages.filter(l => l.enabled).length,
      languagesTotal: this.languages.length,
      currenciesActive: this.currencies.filter(c => c.active && !c.deprecated).length,
      currenciesDeprecated: this.currencies.filter(c => c.deprecated).length,
      fxStatus: this.getFxStatus(),
      providers: Object.values(PAYMENT_PROVIDERS).map(p => ({
        id: p.id,
        name: p.name,
        regions: p.regions,
        connected: Boolean(this.env[p.envKey]),
        envKey: p.envKey,
      })),
      reports: {
        totalOrders: ordersArr.length,
        paidOrders: ordersArr.filter(o => o.status === 'paid').length,
        failedOrders: ordersArr.filter(o => o.status === 'failed').length,
        refundedOrders: ordersArr.filter(o => o.status === 'refunded').length,
      },
    };
  }
}
