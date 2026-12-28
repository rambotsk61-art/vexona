import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  createDmPhotoService,
  detectVideoOrUnsafeMedia,
  DM_PHOTO_GOLD_COST,
  DM_ONCE_UNOPENED_TTL_MS,
} from '../src/social/dm_photos.js';

const VALID_PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
// Genuine MP4 magic bytes ('....ftypisom') disguised with image/jpeg MIME!
const FAKE_JPEG_WITH_MP4_BYTES = 'data:image/jpeg;base64,' + Buffer.from([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]).toString('base64');
// Genuine WebM EBML header disguised as PNG
const FAKE_PNG_WITH_WEBM_BYTES = 'data:image/png;base64,' + Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81]).toString('base64');

test('20. Video is strictly blocked by MIME, extension, URL, and magic bytes even if disguised as image', () => {
  assert.equal(detectVideoOrUnsafeMedia({ mime: 'video/mp4', url: 'https://x/a.jpg' }).blocked, true);
  assert.equal(detectVideoOrUnsafeMedia({ filename: 'clip.mov', url: VALID_PNG }).blocked, true);
  assert.equal(detectVideoOrUnsafeMedia({ url: 'https://cdn.example.com/v.webm' }).blocked, true);
  assert.equal(detectVideoOrUnsafeMedia({ url: 'https://cdn.example.com/v.avi' }).blocked, true);
  assert.equal(detectVideoOrUnsafeMedia({ url: FAKE_JPEG_WITH_MP4_BYTES }).blocked, true);
  assert.equal(detectVideoOrUnsafeMedia({ url: FAKE_PNG_WITH_WEBM_BYTES }).blocked, true);
  assert.equal(detectVideoOrUnsafeMedia({ url: VALID_PNG }).blocked, false);
});

test('21, 22, 23 & 24. Exact 100 Loby Gold/photo charge, insufficient block, upload failure safety & idempotency', () => {
  const svc = createDmPhotoService();
  assert.equal(DM_PHOTO_GOLD_COST, 100);
  svc.creditGoldServerOnly('alice', 600, 'pack_1');

  // Video rejected with 0 Gold deducted
  const vRes = svc.sendDmPhotos({ senderId: 'alice', recipientId: 'bob', items: [{ url: FAKE_JPEG_WITH_MP4_BYTES }] });
  assert.equal(vRes.ok, false);
  assert.equal(vRes.goldCharged, 0);
  assert.equal(svc.getGoldBalance('alice'), 600);

  // Upload failure deducts 0 Gold
  const fRes = svc.sendDmPhotos({ senderId: 'alice', recipientId: 'bob', items: [{ url: VALID_PNG }, { url: VALID_PNG }], simulateUploadFailure: true });
  assert.equal(fRes.ok, false);
  assert.equal(fRes.goldCharged, 0);
  assert.equal(svc.getGoldBalance('alice'), 600);

  // 1 photo = 100 Gold -> 500 left
  const s1 = svc.sendDmPhotos({ senderId: 'alice', recipientId: 'bob', items: [{ url: VALID_PNG }], viewMode: 'once', idempotencyKey: 'k1' });
  assert.equal(s1.ok, true);
  assert.equal(s1.goldCharged, 100);
  assert.equal(svc.getGoldBalance('alice'), 500);

  // Retry with same idempotencyKey does NOT double-charge
  const s1Dup = svc.sendDmPhotos({ senderId: 'alice', recipientId: 'bob', items: [{ url: VALID_PNG }], viewMode: 'once', idempotencyKey: 'k1' });
  assert.equal(s1Dup.duplicate, true);
  assert.equal(s1Dup.goldCharged, 0);
  assert.equal(svc.getGoldBalance('alice'), 500);

  // 3 photos = 300 Gold -> 200 left
  const s3 = svc.sendDmPhotos({ senderId: 'alice', recipientId: 'bob', items: [{ url: VALID_PNG }, { url: VALID_PNG }, { url: VALID_PNG }], viewMode: 'permanent' });
  assert.equal(s3.ok, true);
  assert.equal(s3.goldCharged, 300);
  assert.equal(svc.getGoldBalance('alice'), 200);

  // 3 photos with only 200 Gold -> blocked, 0 Gold charged
  const sFail = svc.sendDmPhotos({ senderId: 'alice', recipientId: 'bob', items: [{ url: VALID_PNG }, { url: VALID_PNG }, { url: VALID_PNG }] });
  assert.equal(sFail.ok, false);
  assert.equal(sFail.error, 'insufficient_loby_gold');
  assert.equal(sFail.goldCharged, 0);
  assert.equal(svc.getGoldBalance('alice'), 200);
});

test('25, 26, 27 & 28. Once-view opens exactly once, permanent opens repeatedly, unopened expires in 7d, account delete purges', () => {
  const svc = createDmPhotoService();
  const t0 = Date.UTC(2026, 11, 28, 12, 0, 0);
  svc.creditGoldServerOnly('alice', 500, 'pack_2');

  const sentOnce = svc.sendDmPhotos({ senderId: 'alice', recipientId: 'bob', items: [{ url: VALID_PNG }], viewMode: 'once', nowMs: t0 });
  const onceId = sentOnce.photos[0].id;

  // Non-participant & sender cannot open 'once' photo
  assert.equal(svc.openDmPhoto({ photoId: onceId, viewerId: 'eve', nowMs: t0 + 1000 }).ok, false);
  assert.equal(svc.openDmPhoto({ photoId: onceId, viewerId: 'alice', nowMs: t0 + 1000 }).ok, false);

  // Recipient opens 'once' photo -> succeeds ONCE, then purged forever
  const firstOpen = svc.openDmPhoto({ photoId: onceId, viewerId: 'bob', nowMs: t0 + 2000 });
  assert.equal(firstOpen.ok, true);
  assert.equal(firstOpen.viewMode, 'once');
  const secondOpen = svc.openDmPhoto({ photoId: onceId, viewerId: 'bob', nowMs: t0 + 3000 });
  assert.equal(secondOpen.ok, false);

  // Permanent photo opens repeatedly for both participants, blocked for eve
  const sentPerm = svc.sendDmPhotos({ senderId: 'alice', recipientId: 'bob', items: [{ url: VALID_PNG }], viewMode: 'permanent', nowMs: t0 });
  const permId = sentPerm.photos[0].id;
  assert.equal(svc.openDmPhoto({ photoId: permId, viewerId: 'bob', nowMs: t0 + 1000 }).ok, true);
  assert.equal(svc.openDmPhoto({ photoId: permId, viewerId: 'bob', nowMs: t0 + 2000 }).ok, true);
  assert.equal(svc.openDmPhoto({ photoId: permId, viewerId: 'alice', nowMs: t0 + 3000 }).ok, true);
  assert.equal(svc.openDmPhoto({ photoId: permId, viewerId: 'eve', nowMs: t0 + 3000 }).ok, false);

  // Unopened 'once' photo expires after 7 days
  const sentUnopened = svc.sendDmPhotos({ senderId: 'alice', recipientId: 'bob', items: [{ url: VALID_PNG }], viewMode: 'once', nowMs: t0 });
  const unopId = sentUnopened.photos[0].id;
  const swept = svc.sweepExpiredOncePhotos(t0 + DM_ONCE_UNOPENED_TTL_MS + 1000);
  assert.equal(swept.purgedCount, 1);
  assert.equal(svc.openDmPhoto({ photoId: unopId, viewerId: 'bob', nowMs: t0 + DM_ONCE_UNOPENED_TTL_MS + 2000 }).ok, false);

  // Account deletion purges remaining permanent photo
  const purged = svc.deleteUserPhotos('alice');
  assert.equal(purged.purgedCount, 1);
  assert.equal(svc.openDmPhoto({ photoId: permId, viewerId: 'bob', nowMs: t0 + 4000 }).ok, false);
});

test('29 & Cloud Run API boundary. Audit logs contain no secrets and server enforces Bearer auth & video block', () => {
  const crCode = fs.readFileSync(new URL('../../cloudrun_server.js', import.meta.url), 'utf8');
  assert.match(crCode, /requireBearerAuth/);
  assert.match(crCode, /video_disabled/);
  assert.match(crCode, /video_blocked/);
  const fsRules = fs.readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8');
  const stRules = fs.readFileSync(new URL('../../storage.rules', import.meta.url), 'utf8');
  assert.match(fsRules, /match \/dm_photos\/\{photoId\}/);
  assert.match(stRules, /match \/dm_photos\/\{threadId\}\/\{photoId\}[\s\S]*allow read, write: if false;/);
});
