import crypto from 'node:crypto';
import {
  TR_PROVINCES,
  LEAGUE_TIME_FILTERS,
  LEAGUE_CATEGORIES,
  GEO_LEVELS,
  DEFAULT_SCORE_WEIGHTS,
  LEAGUE_TIERS,
  ACHIEVEMENT_BADGES,
  DEFAULT_EVENTS,
  resolveLeagueTier,
} from './catalog.js';

/**
 * LOBIYOGO – GLOBAL SOCIAL LEAGUE Service
 * - Fair scoring algorithm (gifts/money/VIP DO NOT affect general popularity score)
 * - Anti-spam & bot damping
 * - 4-level geo rankings (district, city, country, global) — NEVER invents fake users for empty regions
 * - Clubs, Events, Badges, Visibility Opt-Out, and Admin-configurable weights
 */
export class SocialLeagueService {
  constructor() {
    this.weights = { ...DEFAULT_SCORE_WEIGHTS };
    this.profiles = new Map(); // userId -> league profile & signals
    this.clubs = new Map(); // clubId -> club
    this.events = DEFAULT_EVENTS.map(e => ({ ...e }));
    this.flaggedUsers = new Map(); // userId -> reason
    this.snapshots = []; // archived period winners
  }

  upsertUserSignals(userId, data = {}) {
    const prev = this.profiles.get(userId) || {
      userId,
      displayName: data.displayName || 'Kullanıcı',
      country: 'TR',
      city: '',
      district: '',
      visibleInRankings: true,
      qualityInteraction: 0,
      distinctMutual: 0,
      consistentActivity: 0,
      communityContribution: 0,
      organicFeedback: 0,
      eventParticipation: 0,
      // Explicitly tracked separately — NEVER added to popularity score
      supporterSpendCoins: 0,
      growthDelta: 0,
      botRiskScore: 0,
      badges: [],
      updatedAt: new Date().toISOString(),
    };
    const next = {
      ...prev,
      ...data,
      userId,
      updatedAt: new Date().toISOString(),
    };
    this.profiles.set(userId, next);
    return next;
  }

  /**
   * Computes fair score strictly using configured weights.
   * Gifts/VIP/money spent (`supporterSpendCoins`) are intentionally excluded.
   */
  computeScore(signals, category = 'popularity') {
    if (!signals) return 0;
    const damp = signals.botRiskScore >= 0.7 ? 0 : signals.botRiskScore >= 0.4 ? 0.5 : 1.0;
    let raw;
    if (category === 'activity') {
      raw = (signals.consistentActivity * 0.5) + (signals.distinctMutual * 0.25) + (signals.eventParticipation * 0.25);
    } else if (category === 'rising') {
      raw = (signals.growthDelta * 0.55) + (signals.qualityInteraction * 0.25) + (signals.distinctMutual * 0.2);
    } else {
      raw =
        (signals.qualityInteraction * this.weights.qualityInteraction) +
        (signals.distinctMutual * this.weights.distinctMutual) +
        (signals.consistentActivity * this.weights.consistentActivity) +
        (signals.communityContribution * this.weights.communityContribution) +
        (signals.organicFeedback * this.weights.organicFeedback) +
        (signals.eventParticipation * this.weights.eventParticipation);
    }
    return Math.max(0, Math.round(raw * damp));
  }

  getRankings({ category = 'popularity', geoLevel = 'global', period = 'today', country = '', city = '', district = '' } = {}) {
    const cat = LEAGUE_CATEGORIES.includes(category) ? category : 'popularity';
    const geo = GEO_LEVELS.includes(geoLevel) ? geoLevel : 'global';
    const per = LEAGUE_TIME_FILTERS.includes(period) ? period : 'today';

    let pool = [...this.profiles.values()].filter(p => p.visibleInRankings !== false);
    if (geo === 'country' && country) pool = pool.filter(p => p.country.toUpperCase() === country.toUpperCase());
    if (geo === 'city' && city) pool = pool.filter(p => p.city.toLowerCase() === city.toLowerCase());
    if (geo === 'district' && district) pool = pool.filter(p => p.district.toLowerCase() === district.toLowerCase());

    if (pool.length === 0) {
      return {
        category: cat,
        geoLevel: geo,
        period: per,
        entries: [],
        emptyRegion: true,
        message: 'Bu bölgede henüz yeterli gerçek kullanıcı verisi yok.',
      };
    }

    const entries = pool
      .map(p => {
        const score = this.computeScore(p, cat);
        const tier = resolveLeagueTier(score);
        return {
          userId: p.userId,
          displayName: p.displayName,
          country: p.country,
          city: p.city,
          district: p.district,
          score,
          tier,
          badges: p.badges || [],
        };
      })
      .sort((a, b) => b.score - a.score)
      .map((item, idx) => ({ ...item, rank: idx + 1 }));

    return {
      category: cat,
      geoLevel: geo,
      period: per,
      entries,
      emptyRegion: false,
      totalParticipants: entries.length,
    };
  }

  updateWeights(patch = {}) {
    const keys = Object.keys(DEFAULT_SCORE_WEIGHTS);
    const next = { ...this.weights };
    for (const k of keys) {
      if (patch[k] !== undefined) {
        const v = Number(patch[k]);
        if (!Number.isFinite(v) || v < 0 || v > 1) {
          throw Object.assign(new Error('invalid_weight'), { status: 400 });
        }
        next[k] = v;
      }
    }
    const sum = Object.values(next).reduce((a, b) => a + b, 0);
    if (Math.abs(sum - 1) > 0.01) {
      throw Object.assign(new Error('weights_must_sum_to_1'), { status: 400 });
    }
    this.weights = next;
    return this.weights;
  }

  createClub({ ownerId, name, description = '' }) {
    const clean = String(name || '').trim().slice(0, 48);
    if (!clean) throw Object.assign(new Error('club_name_required'), { status: 400 });
    const id = `club_${crypto.randomUUID().slice(0, 8)}`;
    const club = {
      id,
      ownerId,
      name: clean,
      description: String(description || '').slice(0, 180),
      members: [ownerId],
      level: 1,
      score: 0,
      createdAt: new Date().toISOString(),
    };
    this.clubs.set(id, club);
    return club;
  }

  getAdminOverview() {
    const users = [...this.profiles.values()];
    const byCountry = {};
    for (const u of users) byCountry[u.country || 'UNKNOWN'] = (byCountry[u.country || 'UNKNOWN'] || 0) + 1;
    return {
      totalRankedUsers: users.length,
      provincesSupportedTR: TR_PROVINCES.length,
      timeFiltersCount: LEAGUE_TIME_FILTERS.length,
      tiersCount: LEAGUE_TIERS.length,
      badgesCount: ACHIEVEMENT_BADGES.length,
      clubsCount: this.clubs.size,
      eventsCount: this.events.length,
      flaggedCount: this.flaggedUsers.size,
      byCountry,
      weights: this.weights,
    };
  }
}
