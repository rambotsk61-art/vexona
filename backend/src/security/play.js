import crypto from 'node:crypto';
import { constantTimeEqual, sha256Hex } from './crypto.js';
import { ORB_CATALOG } from './ledger.js';

/**
 * Google Play Integrity & Play Billing / RTDN Server-Side Verification Module.
 *
 * Honesty note:
 * - In production, plug in live Google Play Developer API (`androidpublisher`) and
 *   Play Integrity API (`playintegrity.googleapis.com`) verifiers using a Google Cloud
 *   service account stored in Secret Manager / KMS.
 * - Never trust client-side purchase success flags, prices, or integrity verdicts.
 */

export const EXPECTED_PACKAGE_NAME = 'com.vexona.app';

export async function verifyPlayIntegrityToken({
  integrityToken,
  expectedNonce,
  packageName = EXPECTED_PACKAGE_NAME,
  decodeVerdict = null,
}) {
  if (!integrityToken || typeof integrityToken !== 'string') {
    return { ok: false, reason: 'missing_integrity_token' };
  }
  if (!expectedNonce || typeof expectedNonce !== 'string' || expectedNonce.length < 16) {
    return { ok: false, reason: 'invalid_expected_nonce' };
  }

  let verdict = null;
  if (typeof decodeVerdict === 'function') {
    verdict = await decodeVerdict(integrityToken);
  } else {
    // Reject unverified raw tokens when no live Google Play Integrity decoder is configured
    return { ok: false, reason: 'integrity_verifier_not_configured' };
  }

  const reqDetails = verdict?.requestDetails || {};
  const appIntegrity = verdict?.appIntegrity || {};
  const deviceIntegrity = verdict?.deviceIntegrity || {};

  if (reqDetails.requestPackageName !== packageName) {
    return { ok: false, reason: 'package_name_mismatch' };
  }
  if (!constantTimeEqual(String(reqDetails.nonce || ''), expectedNonce)) {
    return { ok: false, reason: 'nonce_mismatch' };
  }
  if (appIntegrity.appRecognitionVerdict !== 'PLAY_RECOGNIZED') {
    return { ok: false, reason: 'unrecognized_app_binary' };
  }
  const deviceLabels = Array.isArray(deviceIntegrity.deviceRecognitionVerdict)
    ? deviceIntegrity.deviceRecognitionVerdict
    : [];
  if (!deviceLabels.includes('MEETS_DEVICE_INTEGRITY')) {
    return { ok: false, reason: 'device_integrity_failed' };
  }
  return { ok: true, verdict: 'verified', deviceLabels };
}

export async function verifyPlayBillingPurchase({
  purchaseToken,
  productId,
  packageName = EXPECTED_PACKAGE_NAME,
  verifyWithGoogleApi = null,
}) {
  if (!purchaseToken || typeof purchaseToken !== 'string' || purchaseToken.length < 16) {
    return { ok: false, reason: 'invalid_purchase_token' };
  }
  const pack = ORB_CATALOG[String(productId || '')];
  if (!pack) {
    return { ok: false, reason: 'unknown_product_id' };
  }
  if (typeof verifyWithGoogleApi !== 'function') {
    return { ok: false, reason: 'play_billing_verifier_not_configured' };
  }
  const receipt = await verifyWithGoogleApi({ packageName, productId: pack.id, purchaseToken });
  // purchaseState: 0 = Purchased, 1 = Canceled, 2 = Pending
  if (!receipt || receipt.purchaseState !== 0) {
    return { ok: false, reason: 'purchase_not_completed' };
  }
  return {
    ok: true,
    pack,
    orderId: String(receipt.orderId || sha256Hex(purchaseToken).slice(0, 16)),
    purchaseTokenHash: sha256Hex(purchaseToken),
  };
}

export function verifyRtdnSignature({ rawBody, signatureHeader, timestampHeader, secret, toleranceSec = 300 }) {
  if (!signatureHeader || !timestampHeader || !secret) {
    return { ok: false, reason: 'missing_rtdn_signature' };
  }
  const ts = Number(timestampHeader);
  if (!Number.isFinite(ts) || Math.abs(Math.floor(Date.now() / 1000) - ts) > toleranceSec) {
    return { ok: false, reason: 'rtdn_timestamp_expired' };
  }
  const expected = crypto.createHmac('sha256', secret).update(`${ts}.${rawBody}`).digest('hex');
  const provided = String(signatureHeader).replace(/^sha256=/i, '').trim();
  if (!constantTimeEqual(provided, expected)) {
    return { ok: false, reason: 'invalid_rtdn_signature' };
  }
  return { ok: true };
}
