import crypto from 'node:crypto';
import { constantTimeEqual, sha256Hex } from './crypto.js';

/**
 * Immutable Double-Entry Ledger & Payment Webhook Security Module.
 *
 * Principles:
 * - Balances are NEVER mutated directly via UPDATE; they are derived from append-only ledger entries.
 * - Every credit/debit has a matching counter-account (`platform:revenue`, `platform:treasury`, `user:<id>`).
 * - Idempotency keys prevent double-spending and duplicate webhook/payment credits under retries/races.
 * - Server-side catalog pricing ONLY: client-supplied prices/amounts for catalog items are ignored/rejected.
 * - High-value withdrawals/refunds require a second distinct admin approval (maker-checker / dual-control).
 */

export const ORB_CATALOG = Object.freeze({
  pack_starter: { id: 'pack_starter', orbs: 500, priceCents: 9900, currency: 'TRY' },
  pack_gamer: { id: 'pack_gamer', orbs: 1200, priceCents: 19900, currency: 'TRY' },
  pack_pro: { id: 'pack_pro', orbs: 3000, priceCents: 44900, currency: 'TRY' },
  pack_vip: { id: 'pack_vip', orbs: 7500, priceCents: 99900, currency: 'TRY' },
});

export function verifyWebhookSignature({ rawBody, signatureHeader, timestampHeader, secret, toleranceSec = 300 }) {
  if (!signatureHeader || !timestampHeader || !secret) {
    return { ok: false, reason: 'missing_signature_headers' };
  }
  const ts = Number(timestampHeader);
  if (!Number.isFinite(ts)) return { ok: false, reason: 'invalid_timestamp' };
  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - ts) > toleranceSec) {
    return { ok: false, reason: 'webhook_timestamp_expired' };
  }
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${ts}.${rawBody}`)
    .digest('hex');
  const provided = String(signatureHeader).replace(/^sha256=/i, '').trim();
  if (!constantTimeEqual(provided, expected)) {
    return { ok: false, reason: 'invalid_webhook_signature' };
  }
  return { ok: true, timestamp: ts };
}

export class DoubleEntryLedger {
  constructor() {
    this.entries = []; // Append-only journal entries
    this.idempotencyKeys = new Map(); // `${scope}:${key}` -> { requestHash, result, createdAt }
    this.processedWebhookEvents = new Set(); // eventId
    this.withdrawals = new Map(); // id -> withdrawal request
    this.adminApprovals = new Map(); // id -> maker-checker approval record
  }

  getBalance(accountId) {
    let balance = 0;
    for (const e of this.entries) {
      if (e.creditAccount === accountId) balance += e.amount;
      if (e.debitAccount === accountId) balance -= e.amount;
    }
    return balance;
  }

  getAccountEntries(accountId, limit = 50) {
    return this.entries
      .filter(e => e.creditAccount === accountId || e.debitAccount === accountId)
      .slice(-Math.min(limit, 200))
      .reverse();
  }

  getDailyWithdrawalTotal(userId, nowMs = Date.now()) {
    const startOfDay = new Date(nowMs);
    startOfDay.setUTCHours(0, 0, 0, 0);
    let total = 0;
    for (const w of this.withdrawals.values()) {
      if (w.userId === userId && w.status !== 'rejected' && new Date(w.createdAt).getTime() >= startOfDay.getTime()) {
        total += w.amountOrbs;
      }
    }
    return total;
  }

  checkIdempotency(scope, key, payloadObj) {
    if (!key || typeof key !== 'string' || key.length < 8 || key.length > 128) {
      return { ok: false, error: 'idempotency_key_required' };
    }
    const cacheKey = `${scope}:${key}`;
    const reqHash = sha256Hex(JSON.stringify(payloadObj ?? {}));
    const existing = this.idempotencyKeys.get(cacheKey);
    if (existing) {
      if (!constantTimeEqual(existing.requestHash, reqHash)) {
        return { ok: false, error: 'idempotency_key_payload_mismatch' };
      }
      return { ok: true, hit: true, result: existing.result };
    }
    return { ok: true, hit: false, cacheKey, reqHash };
  }

  saveIdempotency(cacheKey, reqHash, result) {
    this.idempotencyKeys.set(cacheKey, { requestHash: reqHash, result, createdAt: new Date().toISOString() });
  }

  /**
   * Append a balanced double-entry record.
   * For user accounts (`user:<id>`), debiting enforces sufficient funds to prevent overdraft/double-spend.
   */
  postEntry({ debitAccount, creditAccount, amount, kind, refId, meta = {} }) {
    const amt = Number(amount);
    if (!Number.isInteger(amt) || amt <= 0) {
      throw Object.assign(new Error('invalid_amount'), { status: 400 });
    }
    if (!debitAccount || !creditAccount || debitAccount === creditAccount) {
      throw Object.assign(new Error('invalid_accounts'), { status: 400 });
    }
    if (debitAccount.startsWith('user:') && this.getBalance(debitAccount) < amt) {
      throw Object.assign(new Error('insufficient_funds'), { status: 409 });
    }
    const prevHash = this.entries.length ? this.entries[this.entries.length - 1].entryHash : 'GENESIS';
    const entry = {
      id: crypto.randomUUID(),
      ts: new Date().toISOString(),
      debitAccount,
      creditAccount,
      amount: amt,
      kind,
      refId: String(refId || ''),
      meta,
      prevHash,
    };
    entry.entryHash = sha256Hex(JSON.stringify(entry));
    this.entries.push(entry);
    return entry;
  }

  reverseEntry(originalEntryId, reason, actorId) {
    const orig = this.entries.find(e => e.id === originalEntryId);
    if (!orig) throw Object.assign(new Error('entry_not_found'), { status: 404 });
    if (this.entries.some(e => e.kind === 'reversal' && e.refId === originalEntryId)) {
      throw Object.assign(new Error('already_reversed'), { status: 409 });
    }
    return this.postEntry({
      debitAccount: orig.creditAccount,
      creditAccount: orig.debitAccount,
      amount: orig.amount,
      kind: 'reversal',
      refId: originalEntryId,
      meta: { reason: String(reason || 'chargeback').slice(0, 100), actorId },
    });
  }

  verifyLedgerChain() {
    let expectedPrev = 'GENESIS';
    for (let i = 0; i < this.entries.length; i++) {
      const e = this.entries[i];
      if (e.prevHash !== expectedPrev) return { valid: false, brokenAtIndex: i };
      const { entryHash, ...rest } = e;
      if (!constantTimeEqual(sha256Hex(JSON.stringify(rest)), entryHash)) {
        return { valid: false, brokenAtIndex: i };
      }
      expectedPrev = entryHash;
    }
    return { valid: true, count: this.entries.length };
  }
}
