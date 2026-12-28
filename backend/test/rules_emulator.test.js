import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails,
} from '@firebase/rules-unit-testing';

const PROJECT_ID = 'demo-lobiyogo-security';

test('Firebase Emulator Suite: Firestore & Storage zero-trust rules verification', async (t) => {
  const testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: fs.readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8'),
      host: '127.0.0.1',
      port: 8080,
    },
    storage: {
      rules: fs.readFileSync(new URL('../../storage.rules', import.meta.url), 'utf8'),
      host: '127.0.0.1',
      port: 9199,
    },
  });

  t.after(async () => {
    await testEnv.cleanup();
  });

  await testEnv.clearFirestore();

  // Seed privileged documents using security-rules-disabled context
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await db.doc('users/u_alice').set({
      uid: 'u_alice',
      name: 'Alice',
      role: 'user',
      lobyGold: 100,
      photoCredits: 5,
      vip: false,
      aura: 10,
      level: 1,
    });
    await db.doc('users/u_bob').set({
      uid: 'u_bob',
      name: 'Bob',
      role: 'user',
      lobyGold: 0,
      photoCredits: 0,
      vip: false,
      aura: 0,
      level: 1,
    });
    await db.doc('otp_challenges/ch_1').set({ codeHash: 'abc', used: false });
    await db.doc('photo_credit_wallets/u_alice').set({ userId: 'u_alice', balance: 5 });
    await db.doc('payments/pay_1').set({ userId: 'u_alice', amountMinor: 5000 });
    await db.doc('security_audit_logs/log_1').set({ type: 'login_verified' });
    await db.doc('rooms/rm_priv').set({
      id: 'rm_priv',
      roomCode: 'PR-1234',
      name: 'Gizli Oda',
      categoryId: 'battle_royale',
      ownerId: 'u_alice',
      maxUsers: 10,
      isPrivate: true,
      status: 'active',
      createdAtMs: 1000,
      updatedAtMs: 1000,
    });
    await db.doc('rooms/rm_priv/messages/m_1').set({
      id: 'm_1',
      roomId: 'rm_priv',
      senderId: 'u_alice',
      senderName: 'Alice',
      text: 'Özel oda mesajı',
      type: 'text',
      createdAtMs: 1001,
    });
    await db.doc('dm_threads/u_alice__u_bob/messages/dm_1').set({
      id: 'dm_1',
      threadId: 'u_alice__u_bob',
      participants: ['u_alice', 'u_bob'],
      senderId: 'u_alice',
      senderName: 'Alice',
      text: 'Selam Bob',
      type: 'text',
      createdAtMs: 1002,
    });
  });

  const nowSec = Math.floor(Date.now() / 1000);
  const futureSec = nowSec + 3600;
  const user24hSec = nowSec + (24 * 3600) - 60;
  const admin2hSec = nowSec + (2 * 3600) - 60;
  const unauthDb = testEnv.unauthenticatedContext().firestore();
  const noOtpDb = testEnv.authenticatedContext('u_alice', { role: 'user', otp_verified: false }).firestore();
  const expiredOtpDb = testEnv.authenticatedContext('u_alice', { role: 'user', otp_verified: true, otp_expires_at: nowSec - 60 }).firestore();
  const expiredAdminDb = testEnv.authenticatedContext('u_admin', { role: 'admin', otp_verified: true, otp_expires_at: nowSec - 1, mfa_level: 2 }).firestore();
  const aliceDb = testEnv.authenticatedContext('u_alice', { role: 'user', otp_verified: true, otp_expires_at: user24hSec, mfa_level: 1 }).firestore();
  const bobDb = testEnv.authenticatedContext('u_bob', { role: 'user', otp_verified: true, otp_expires_at: futureSec, mfa_level: 1 }).firestore();
  const eveDb = testEnv.authenticatedContext('u_eve', { role: 'user', otp_verified: true, otp_expires_at: futureSec, mfa_level: 1 }).firestore();
  const modDb = testEnv.authenticatedContext('u_mod', { role: 'moderator', otp_verified: true, otp_expires_at: futureSec, mfa_level: 1 }).firestore();
  const adminNoMfaDb = testEnv.authenticatedContext('u_admin', { role: 'admin', otp_verified: true, otp_expires_at: admin2hSec, mfa_level: 1 }).firestore();
  const adminMfaDb = testEnv.authenticatedContext('u_admin', { role: 'admin', otp_verified: true, otp_expires_at: admin2hSec, mfa_level: 2 }).firestore();

  // 1. Unauthenticated, OTP-unverified & EXPIRED OTP users/admins CANNOT read protected data
  await assertFails(unauthDb.doc('users/u_alice').get());
  await assertFails(noOtpDb.doc('users/u_alice').get());
  await assertFails(expiredOtpDb.doc('users/u_alice').get());
  await assertFails(expiredAdminDb.doc('security_audit_logs/log_1').get());
  await assertFails(noOtpDb.doc('dm_threads/u_alice__u_bob/messages/dm_1').get());
  await assertSucceeds(aliceDb.doc('users/u_alice').get());

  // 2. Critical server-only collections are locked down
  await assertFails(aliceDb.doc('otp_challenges/ch_1').get());
  await assertFails(adminMfaDb.doc('otp_challenges/ch_1').get());
  await assertFails(aliceDb.doc('photo_credit_wallets/u_alice').set({ balance: 999 }));
  await assertFails(aliceDb.doc('payments/pay_1').set({ amountMinor: 0 }));
  await assertFails(aliceDb.doc('security_audit_logs/log_1').get());
  await assertFails(modDb.doc('security_audit_logs/log_1').get());
  await assertFails(adminNoMfaDb.doc('security_audit_logs/log_1').get()); // Admin without MFA=2 blocked!
  await assertSucceeds(adminMfaDb.doc('security_audit_logs/log_1').get());

  // 3. Role, Loby Gold, and photoCredits CANNOT be modified by client
  await assertFails(aliceDb.doc('users/u_alice').update({ role: 'admin' }));
  await assertFails(aliceDb.doc('users/u_alice').update({ lobyGold: 999999 }));
  await assertFails(aliceDb.doc('users/u_alice').update({ photoCredits: 999 }));
  await assertFails(modDb.doc('users/u_bob').update({ role: 'admin' }));
  await assertSucceeds(aliceDb.doc('users/u_alice').update({ bio: 'Yeni biyografi' }));

  // 4. Private room & DM isolation
  await assertFails(bobDb.doc('rooms/rm_priv/messages/m_1').get());
  await assertSucceeds(aliceDb.doc('rooms/rm_priv/messages/m_1').get());
  await assertSucceeds(bobDb.doc('dm_threads/u_alice__u_bob/messages/dm_1').get());
  await assertFails(eveDb.doc('dm_threads/u_alice__u_bob/messages/dm_1').get());

  // 5. Flappy Say VIP & anti-abuse Firestore lockdown
  await assertFails(aliceDb.doc('users/u_alice').update({ vip: true }));
  await assertFails(aliceDb.doc('users/u_alice').update({ vipUntilMs: Date.now() + 99999999 }));
  await assertFails(aliceDb.doc('users/u_alice').update({ profilePhotoFreeUsed: false }));
  await assertFails(aliceDb.doc('users/u_alice').update({ photoFullPath: 'users/u_bob/profile_full/a.webp' }));
  await assertFails(aliceDb.doc('profile_photo_claims/hash123').get());
  await assertFails(adminMfaDb.doc('profile_photo_claims/hash123').get());
  await assertFails(aliceDb.doc('pricing_config/current').set({ vipMonthlyMinor: 1 }));
  await assertFails(adminMfaDb.doc('pricing_config/current').set({ vipMonthlyMinor: 1 }));
  await assertFails(aliceDb.doc('revenue_stats/daily').get());
  await assertSucceeds(adminMfaDb.doc('revenue_stats/daily').get());
  await assertFails(adminMfaDb.doc('revenue_stats/daily').set({ vip: 0 }));

  // 6. Flappy Say Two-Tier Storage security:
  // - profile_thumb: <= 128 KB image only; owner write/delete; OTP read; NO video; NO other user delete/write
  // - profile_full: ALL direct client reads & writes DENIED (even owner & MFA=2 admin!)
  // - listings: OTP read; ALL client writes DENIED (must pay 20 TL/photo via server!)
  const aliceSt = testEnv.authenticatedContext('u_alice', { role: 'user', otp_verified: true, otp_expires_at: user24hSec, mfa_level: 1 }).storage();
  const bobSt = testEnv.authenticatedContext('u_bob', { role: 'user', otp_verified: true, otp_expires_at: futureSec, mfa_level: 1 }).storage();
  const adminSt = testEnv.authenticatedContext('u_admin', { role: 'admin', otp_verified: true, otp_expires_at: admin2hSec, mfa_level: 2 }).storage();
  const smallPng = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const bigThumb = new Uint8Array(131073); // 1 byte over 128 KB
  bigThumb.set(smallPng, 0);

  await assertSucceeds(aliceSt.ref('users/u_alice/profile_thumb/a.png').put(smallPng, { contentType: 'image/png' }));
  await assertSucceeds(bobSt.ref('users/u_alice/profile_thumb/a.png').getDownloadURL());
  await assertFails(bobSt.ref('users/u_alice/profile_thumb/a.png').put(smallPng, { contentType: 'image/png' }));
  await assertFails(bobSt.ref('users/u_alice/profile_thumb/a.png').delete());
  await assertFails(aliceSt.ref('users/u_alice/profile_thumb/big.png').put(bigThumb, { contentType: 'image/png' }));
  await assertFails(aliceSt.ref('users/u_alice/profile_thumb/v.mp4').put(smallPng, { contentType: 'video/mp4' }));

  await assertFails(aliceSt.ref('users/u_alice/profile_full/a.png').put(smallPng, { contentType: 'image/png' }));
  await assertFails(aliceSt.ref('users/u_alice/profile_full/a.png').getDownloadURL());
  await assertFails(bobSt.ref('users/u_alice/profile_full/a.png').getDownloadURL());
  await assertFails(adminSt.ref('users/u_alice/profile_full/a.png').getDownloadURL());

  await assertFails(aliceSt.ref('listings/u_alice/l1/a.png').put(smallPng, { contentType: 'image/png' }));
  await assertFails(aliceSt.ref('videos/u_alice/v.mp4').put(smallPng, { contentType: 'video/mp4' }));
  await assertSucceeds(aliceSt.ref('users/u_alice/profile_thumb/a.png').delete());
});
