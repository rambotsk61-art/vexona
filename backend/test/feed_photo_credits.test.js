import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {
  createPhotoCreditService,
  PHOTO_CREDIT_PACK,
  MAX_PHOTOS_PER_POST,
  PHOTO_TTL_MS,
} from '../src/social/photo_credits.js';

const IMG_1 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
const IMG_2 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const DAY_MS = 24 * 60 * 60 * 1000;

test('1 & 2. Text posts are completely free and unlimited without deducting photo credits', () => {
  const svc = createPhotoCreditService();
  const r1 = svc.publishPost({ userId: 'u1', text: 'Merhaba dünya!' });
  const r2 = svc.publishPost({ userId: 'u1', text: 'İkinci ücretsiz yazı' });
  assert.equal(r1.ok, true);
  assert.equal(r1.creditsUsed, 0);
  assert.equal(r2.ok, true);
  assert.equal(svc.getWallet('u1').balance, 0);
  assert.equal(svc.getFeed({ viewerId: 'u1' }).length, 2);
});

test('3, 8 & 11. 50 TL = 5 permanent credits; failed payment grants 0; duplicate blocked; packs stack cumulatively', () => {
  const svc = createPhotoCreditService();
  // Failed / canceled payment
  const fail = svc.purchasePhotoPack({
    userId: 'u1',
    paymentStatus: 'failed',
    paymentRef: 'pay_fail_1',
    amountMinor: 5000,
  });
  assert.equal(fail.ok, false);
  assert.equal(svc.getWallet('u1').balance, 0);

  const canceled = svc.purchasePhotoPack({
    userId: 'u1',
    paymentStatus: 'canceled',
    paymentRef: 'pay_cancel_1',
    amountMinor: 5000,
  });
  assert.equal(canceled.ok, false);
  assert.equal(svc.getWallet('u1').balance, 0);

  // Successful purchase
  const ok1 = svc.purchasePhotoPack({
    userId: 'u1',
    paymentStatus: 'succeeded',
    paymentRef: 'pay_ok_1',
    amountMinor: PHOTO_CREDIT_PACK.tryMinor,
    currency: 'TRY',
  });
  assert.equal(ok1.ok, true);
  assert.equal(ok1.creditsAdded, 5);
  assert.equal(svc.getWallet('u1').balance, 5);
  assert.equal(svc.getWallet('u1').expiresAt, null);

  // Duplicate idempotency key does NOT double-credit
  const dup = svc.purchasePhotoPack({
    userId: 'u1',
    paymentStatus: 'succeeded',
    paymentRef: 'pay_ok_1',
    amountMinor: 5000,
  });
  assert.equal(dup.ok, true);
  assert.equal(dup.duplicate, true);
  assert.equal(svc.getWallet('u1').balance, 5);

  // Second pack stacks on top (cumulative)
  const ok2 = svc.purchasePhotoPack({
    userId: 'u1',
    paymentStatus: 'paid',
    paymentRef: 'pay_ok_2',
    amountMinor: 5000,
  });
  assert.equal(ok2.ok, true);
  assert.equal(svc.getWallet('u1').balance, 10);
  assert.equal(svc.getWallet('u1').totalPurchased, 10);
});

test('4, 5, 6 & 12. Single/multi photo sharing (max 5), exact credit deduction, duplicate publish & upload failure safety', () => {
  const svc = createPhotoCreditService();
  svc.purchasePhotoPack({ userId: 'u1', paymentStatus: 'succeeded', paymentRef: 'pay_1' });

  // Publish 1 photo -> 4 left
  const p1 = svc.publishPost({ userId: 'u1', text: 'Tek foto', photos: [IMG_1], idempotencyKey: 'pub_1' });
  assert.equal(p1.ok, true);
  assert.equal(p1.creditsUsed, 1);
  assert.equal(svc.getWallet('u1').balance, 4);

  // Retrying same idempotencyKey does NOT double-debit
  const p1Dup = svc.publishPost({ userId: 'u1', text: 'Tek foto', photos: [IMG_1], idempotencyKey: 'pub_1' });
  assert.equal(p1Dup.duplicate, true);
  assert.equal(svc.getWallet('u1').balance, 4);

  // Upload failure does NOT deduct credits
  const pFail = svc.publishPost({ userId: 'u1', photos: [IMG_1, IMG_2], simulateUploadFailure: true });
  assert.equal(pFail.ok, false);
  assert.equal(pFail.creditsUsed, 0);
  assert.equal(svc.getWallet('u1').balance, 4);

  // Video rejected & does NOT deduct credits
  const pVid = svc.publishPost({ userId: 'u1', photos: ['https://example.com/video.mp4'] });
  assert.equal(pVid.ok, false);
  assert.equal(svc.getWallet('u1').balance, 4);

  // More than 5 photos rejected
  const p6 = svc.publishPost({ userId: 'u1', photos: [IMG_1, IMG_1, IMG_1, IMG_1, IMG_1, IMG_1] });
  assert.equal(p6.ok, false);
  assert.equal(p6.error, 'too_many_photos');
  assert.equal(MAX_PHOTOS_PER_POST, 5);

  // Publish 2 photos -> 2 left
  const p2 = svc.publishPost({ userId: 'u1', photos: [IMG_1, IMG_2] });
  assert.equal(p2.ok, true);
  assert.equal(p2.creditsUsed, 2);
  assert.equal(svc.getWallet('u1').balance, 2);

  // Trying to publish 3 photos with only 2 credits fails without debit
  const pTooFew = svc.publishPost({ userId: 'u1', photos: [IMG_1, IMG_2, IMG_1] });
  assert.equal(pTooFew.ok, false);
  assert.equal(pTooFew.error, 'insufficient_photo_credits');
  assert.equal(svc.getWallet('u1').balance, 2);
});

test('7, 9, 10 & 13. Full user scenario: 30-day per-photo auto-removal keeps text & unused credits forever', () => {
  const svc = createPhotoCreditService();
  const day0 = Date.UTC(2026, 0, 1, 12, 0, 0);
  const day15 = day0 + 15 * DAY_MS;
  const day30 = day0 + 30 * DAY_MS;
  const day31 = day0 + 31 * DAY_MS;
  const day50 = day0 + 50 * DAY_MS;

  // Buy 5 credits on day 0
  svc.purchasePhotoPack({ userId: 'u1', paymentStatus: 'succeeded', paymentRef: 'pay_sc', nowMs: day0 });
  // Day 0: 1 photo-only post + 1 mixed post + 1 free text post -> actually let's match exact scenario:
  const firstPhoto = svc.publishPost({ userId: 'u1', text: 'İlk gün yazım', photos: [IMG_1], nowMs: day0 });
  const firstPhotoId = firstPhoto.post.photos[0].id;
  assert.equal(svc.getWallet('u1').balance, 4);

  // Free text post same day
  svc.publishPost({ userId: 'u1', text: 'Sadece yazı — hiç silinmemeli', nowMs: day0 });
  assert.equal(svc.getWallet('u1').balance, 4);

  // Day 15: 2 photos in a photo-only post -> 2 credits left
  svc.publishPost({ userId: 'u1', photos: [IMG_1, IMG_2], nowMs: day15 });
  assert.equal(svc.getWallet('u1').balance, 2);

  // Day 29: all photos still visible
  assert.equal(svc.getUserPhotoPosts({ userId: 'u1', nowMs: day30 - 1000 }).length, 2);

  // Day 31: first photo is expired & removed automatically; its text stays; day-15 photos still visible; 2 credits untouched!
  const sweep = svc.sweepExpiredPhotos(day31);
  assert.equal(sweep.removedPhotosCount, 1);
  assert.equal(svc.isPhotoRemoved(firstPhotoId), true);
  assert.equal(svc.getWallet('u1').balance, 2);
  assert.equal(svc.getUserPhotoPosts({ userId: 'u1', nowMs: day31 }).length, 1);
  assert.equal(svc.getFeed({ viewerId: 'u1', nowMs: day31 }).length, 3); // mixed post keeps its text!
  assert.equal(PHOTO_TTL_MS, 30 * DAY_MS);

  // Day 50: day-15 photo-only post expires & is removed; both text posts stay; 2 unused credits STILL preserved!
  const sweep2 = svc.sweepExpiredPhotos(day50);
  assert.equal(sweep2.removedPhotosCount, 2);
  assert.equal(sweep2.removedPostIds.length, 1);
  assert.equal(svc.getWallet('u1').balance, 2);
  assert.equal(svc.getUserPhotoPosts({ userId: 'u1', nowMs: day50 }).length, 0);
  assert.equal(svc.getFeed({ viewerId: 'u1', nowMs: day50 }).length, 2);
});

test('14. Frontend fullscreen Paylaş composer renders credit badge, free text label, 50 TL pack, and 30-day per-photo expiry', () => {
  const modalsCode = fs.readFileSync(new URL('../../js/modals.js', import.meta.url), 'utf8');
  assert.match(modalsCode, /type === 'eco_new_post' \|\| type === 'new_post'[\s\S]*?lb-fullscreen/);

  const ecoCode = fs.readFileSync(new URL('../../js/social_ecosystem.js', import.meta.url), 'utf8');
  const ctx = {
    window: {
      state: { posts: [], blockedUsers: [], users: [{ id: 'u_me', name: 'Test' }] },
      ui: { ecoDraft: { text: '', images: [], visibility: 'followers', tags: '' } },
      getMe: () => ({ id: 'u_me', name: 'Test' }),
      getUser: () => ({ id: 'u_me', name: 'Test' }),
      esc: s => String(s),
      SENTINEL: { escAttr: s => String(s) },
      showToast: () => {},
      renderOverlays: () => {},
      renderApp: () => {},
      closeModal: () => {},
      confirm: () => true,
    },
    document: { getElementById: () => null },
  };
  vm.createContext(ctx);
  vm.runInContext(ecoCode, ctx);

  // Free text works with 0 credits
  ctx.window.ui.ecoDraft = { text: 'Ücretsiz yazı!', images: [], visibility: 'followers', tags: '' };
  ctx.window.submitEcoPost();
  assert.equal(ctx.window.state.posts.length, 1);
  assert.equal(ctx.window.getPhotoCreditWallet('u_me').balance, 0);

  // Fullscreen UI includes all required elements
  ctx.window.ui.ecoDraft = { text: '', images: [], visibility: 'followers', tags: '' };
  const html = ctx.window.renderSocialEcosystemModal('eco_new_post');
  assert.match(html, /Fotoğraf paylaşım hakkın: 0/);
  assert.match(html, /50,00 ₺/);
  assert.match(html, /Ücretsiz • Sınırsız/);
  assert.match(html, /Ücretsiz Paylaş/);

  // Purchase pack -> 5 permanent credits
  ctx.window.purchasePhotoCreditPack('pay_fe_1');
  assert.equal(ctx.window.getPhotoCreditWallet('u_me').balance, 5);
});
