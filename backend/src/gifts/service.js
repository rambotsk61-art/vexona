import crypto from 'node:crypto';
import { GIFT_CATEGORIES, INITIAL_GIFTS, GIFT_MIN_COINS, GIFT_MAX_COINS, computeAnimTier } from './catalog.js';

/**
 * LOBI GIFT WORLD — Server-Side Gift Transactions, Admin Catalog & Mutual-Consent Couple Service.
 * - Uses existing DoubleEntryLedger (`user:<id>` -> `platform:gift_sink`)
 * - Never promises cash-out or real-money rewards
 * - Strict idempotency prevents double-charging
 * - Mutual-consent virtual relationship system with anti-spam cooldown after rejection
 */
export class GiftWorldService {
  constructor(ledger) {
    this.ledger = ledger;
    this.categories = GIFT_CATEGORIES.map(c => ({ ...c }));
    this.gifts = new Map();
    for (const g of INITIAL_GIFTS) this.gifts.set(g.id, { ...g });
    this.transactions = []; // append-only gift history
    this.proposals = new Map(); // proposalId -> proposal
    this.couples = new Map(); // coupleId -> active/ended couple
    this.rejectionCooldowns = new Map(); // `${fromId}:${toId}` -> expiresAtMs
    this.COOLDOWN_MS = 24 * 60 * 60 * 1000; // 24h anti-spam cooldown after rejection
  }

  listCatalog({ category = null, includeInactive = false, search = '', sort = 'default', nowMs = Date.now() } = {}) {
    const q = String(search || '').trim().toLowerCase();
    let list = [...this.gifts.values()];
    if (!includeInactive) {
      list = list.filter(g => {
        if (!g.active) return false;
        if (g.startsAt && nowMs < Date.parse(g.startsAt)) return false;
        if (g.endsAt && nowMs > Date.parse(g.endsAt)) return false;
        return true;
      });
    }
    if (category && category !== 'all') list = list.filter(g => g.cat === category);
    if (q) list = list.filter(g => g.name.toLowerCase().includes(q));
    if (sort === 'price_asc') list.sort((a, b) => a.cost - b.cost);
    else if (sort === 'price_desc') list.sort((a, b) => b.cost - a.cost);
    else if (sort === 'popular') list.sort((a, b) => (b.popular ? 1 : 0) - (a.popular ? 1 : 0) || a.cost - b.cost);
    else if (sort === 'new') list.sort((a, b) => (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0));
    else if (sort === 'premium') list = list.filter(g => g.cost >= 10000).sort((a, b) => b.cost - a.cost);
    return list;
  }

  sendGift({ senderId, recipientId, giftId, quantity = 1, context = 'profile', roomId = null, idempotencyKey }) {
    if (!recipientId || senderId === recipientId) {
      throw Object.assign(new Error('invalid_recipient'), { status: 400 });
    }
    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty < 1 || qty > 99) {
      throw Object.assign(new Error('invalid_quantity'), { status: 400 });
    }
    const gift = this.gifts.get(String(giftId || ''));
    if (!gift || !gift.active) {
      throw Object.assign(new Error('gift_not_found'), { status: 404 });
    }
    const totalCost = gift.cost * qty;
    const idem = this.ledger.checkIdempotency(`gift:${senderId}`, idempotencyKey, { recipientId, giftId, qty, context });
    if (!idem.ok) throw Object.assign(new Error(idem.error), { status: 400 });
    if (idem.hit) return { ...idem.result, duplicate: true };

    const entry = this.ledger.postEntry({
      debitAccount: `user:${senderId}`,
      creditAccount: 'platform:gift_sink',
      amount: totalCost,
      kind: 'virtual_gift',
      refId: `${gift.id}x${qty}`,
      meta: { senderId, recipientId, giftId: gift.id, qty, context, roomId, animTier: gift.animTier },
    });

    const tx = {
      id: `gtx_${crypto.randomUUID()}`,
      ledgerEntryId: entry.id,
      senderId,
      recipientId,
      giftId: gift.id,
      giftName: gift.name,
      giftIcon: gift.icon,
      quantity: qty,
      unitCost: gift.cost,
      totalCost,
      animTier: gift.animTier,
      context,
      roomId,
      createdAt: new Date().toISOString(),
    };
    this.transactions.unshift(tx);
    const result = { ok: true, transaction: tx, balanceCoins: this.ledger.getBalance(`user:${senderId}`) };
    this.ledger.saveIdempotency(idem.cacheKey, idem.reqHash, result);
    return result;
  }

  getHistoryForUser(userId) {
    return {
      sent: this.transactions.filter(t => t.senderId === userId).slice(0, 100),
      received: this.transactions.filter(t => t.recipientId === userId).slice(0, 100),
    };
  }

  proposeCouple({ fromUserId, toUserId, ringId = 'ring_silver', stage = 'dating', message = '' }) {
    if (!toUserId || fromUserId === toUserId) {
      throw Object.assign(new Error('invalid_recipient'), { status: 400 });
    }
    const cdKey = `${fromUserId}:${toUserId}`;
    const cdUntil = this.rejectionCooldowns.get(cdKey) || 0;
    if (Date.now() < cdUntil) {
      throw Object.assign(new Error('proposal_cooldown_active'), { status: 429 });
    }
    const ring = this.gifts.get(String(ringId || ''));
    const proposal = {
      id: `cp_${crypto.randomUUID()}`,
      fromUserId,
      toUserId,
      ringId: ring ? ring.id : 'ring_silver',
      ringName: ring ? ring.name : 'Gümüş Yüzük',
      stage: ['dating', 'engaged', 'married'].includes(stage) ? stage : 'dating',
      message: String(message || '').slice(0, 160),
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    this.proposals.set(proposal.id, proposal);
    return proposal;
  }

  respondProposal({ userId, proposalId, accept }) {
    const prop = this.proposals.get(String(proposalId || ''));
    if (!prop) throw Object.assign(new Error('proposal_not_found'), { status: 404 });
    if (prop.toUserId !== userId) throw Object.assign(new Error('forbidden'), { status: 403 });
    if (prop.status !== 'pending') throw Object.assign(new Error('proposal_already_resolved'), { status: 409 });

    if (!accept) {
      prop.status = 'rejected';
      this.rejectionCooldowns.set(`${prop.fromUserId}:${prop.toUserId}`, Date.now() + this.COOLDOWN_MS);
      return { ok: true, status: 'rejected', proposal: prop };
    }

    prop.status = 'accepted';
    const coupleId = `cpl_${crypto.randomUUID()}`;
    const couple = {
      id: coupleId,
      userA: prop.fromUserId,
      userB: prop.toUserId,
      ringId: prop.ringId,
      ringName: prop.ringName,
      stage: prop.stage,
      status: 'active',
      startedAt: new Date().toISOString(),
      upgradeVotes: {},
    };
    this.couples.set(coupleId, couple);
    return { ok: true, status: 'accepted', couple };
  }

  upgradeCoupleStage({ userId, coupleId, targetStage }) {
    const couple = this.couples.get(String(coupleId || ''));
    if (!couple || couple.status !== 'active') throw Object.assign(new Error('couple_not_found'), { status: 404 });
    if (couple.userA !== userId && couple.userB !== userId) throw Object.assign(new Error('forbidden'), { status: 403 });
    if (!['engaged', 'married'].includes(targetStage)) throw Object.assign(new Error('invalid_stage'), { status: 400 });
    couple.upgradeVotes[userId] = targetStage;
    const bothAgreed = couple.upgradeVotes[couple.userA] === targetStage && couple.upgradeVotes[couple.userB] === targetStage;
    if (bothAgreed) {
      couple.stage = targetStage;
      couple.upgradedAt = new Date().toISOString();
      couple.upgradeVotes = {};
    }
    return { ok: true, mutualConfirmed: bothAgreed, couple };
  }

  endCouple({ userId, coupleId }) {
    const couple = this.couples.get(String(coupleId || ''));
    if (!couple || couple.status !== 'active') throw Object.assign(new Error('couple_not_found'), { status: 404 });
    if (couple.userA !== userId && couple.userB !== userId) throw Object.assign(new Error('forbidden'), { status: 403 });
    couple.status = 'ended';
    couple.endedAt = new Date().toISOString();
    return { ok: true, couple };
  }

  adminUpsertGift(data = {}) {
    const cost = Number(data.cost);
    if (!Number.isInteger(cost) || cost < GIFT_MIN_COINS || cost > GIFT_MAX_COINS) {
      throw Object.assign(new Error('gift_cost_out_of_bounds'), { status: 400 });
    }
    const name = String(data.name || '').trim().slice(0, 60);
    if (!name) throw Object.assign(new Error('gift_name_required'), { status: 400 });
    const id = data.id ? String(data.id) : `gw_${crypto.randomUUID().slice(0, 8)}`;
    const gift = {
      id,
      cat: this.categories.some(c => c.id === data.cat) ? data.cat : 'mystery',
      name,
      icon: String(data.icon || '🎁').slice(0, 8),
      cost,
      animTier: computeAnimTier(cost),
      active: data.active !== false,
      isLimited: Boolean(data.isLimited),
      isRing: Boolean(data.isRing),
      startsAt: data.startsAt || null,
      endsAt: data.endsAt || null,
      updatedAt: new Date().toISOString(),
    };
    this.gifts.set(id, gift);
    return gift;
  }

  adminStats() {
    const byGift = new Map();
    let totalCoins = 0;
    for (const t of this.transactions) {
      totalCoins += t.totalCost;
      const cur = byGift.get(t.giftId) || { giftId: t.giftId, name: t.giftName, count: 0, coins: 0 };
      cur.count += t.quantity;
      cur.coins += t.totalCost;
      byGift.set(t.giftId, cur);
    }
    return {
      totalGiftsInCatalog: this.gifts.size,
      totalTransactions: this.transactions.length,
      totalCoinsSpent: totalCoins,
      activeCouples: [...this.couples.values()].filter(c => c.status === 'active').length,
      topGifts: [...byGift.values()].sort((a, b) => b.coins - a.coins).slice(0, 10),
    };
  }
}
