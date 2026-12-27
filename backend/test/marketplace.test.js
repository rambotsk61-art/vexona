import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { DoubleEntryLedger } from '../src/security/ledger.js';
import { SocialFeedService } from '../src/social/service.js';
import { MarketplaceService } from '../src/marketplace/service.js';

function makeEnv() {
  const ledger = new DoubleEntryLedger();
  const socialSvc = new SocialFeedService();
  const notifs = [];
  const audits = [];
  const svc = new MarketplaceService({
    ledger,
    socialSvc,
    pushNotification: (userId, type, summary) => notifs.push({ userId, type, summary }),
    audit: { log: e => audits.push(e) },
  });
  const credit = (userId, amount, key = 'init') => ledger.postEntry({
    debitAccount: 'system:issuance',
    creditAccount: `user:${userId}`,
    amount,
    kind: 'topup',
    refId: `credit:${userId}:${key}`,
  });
  return { svc, ledger, socialSvc, notifs, audits, credit };
}

test('Marketplace: 24h (300), 48h (500), 7d (1400) Loby Gold packages & NO price field anywhere', () => {
  const { svc, ledger, credit } = makeEnv();
  const cat = svc.getCatalog();
  assert.deepEqual(cat.packages.map(p => [p.durationHours, p.feeGold]), [[24, 300], [48, 500], [168, 1400]]);
  assert.equal(cat.games.length, 8);
  assert.equal(cat.reportReasons.length, 8);
  assert.ok(cat.legalReviewNotice.includes('hukukçu'));

  credit('u1', 3000);
  const t0 = 1_700_000_000_000;
  const r1 = svc.createListing('u1', { title: 'PUBG Sezon 4', gameId: 'pubg_mobile', description: 'Nadir skinler ve kostümler', packageId: 'pkg_24h', price: 9999, termsAccepted: true, hashtags: ['#PUBGMobile', 'pubgmobile', '#NadirSkinler', 'spam'] }, t0);
  assert.equal(r1.listing.feeGoldPaid, 300);
  assert.equal('price' in r1.listing, false);
  assert.equal(ledger.getBalance('user:u1'), 2700);
  assert.deepEqual(r1.listing.hashtags, ['pubgmobile', 'nadirskinler']);

  const r2 = svc.createListing('u1', { title: 'Valorant Koleksiyon', gameId: 'valorant', description: 'Özel bıçak ve vandal setleri', packageId: 'pkg_48h', termsAccepted: true }, t0);
  assert.equal(r2.listing.feeGoldPaid, 500);
  assert.equal(ledger.getBalance('user:u1'), 2200);

  const r3 = svc.createListing('u1', { title: 'CoC TH16 Hesap', gameId: 'clash_of_clans', description: 'Maksimum köy ve kahramanlar', packageId: 'pkg_7d', termsAccepted: true }, t0);
  assert.equal(r3.listing.feeGoldPaid, 1400);
  assert.equal(r3.listing.featured, true);
  assert.equal(ledger.getBalance('user:u1'), 800);

  const pub = svc.listListings('u2', { nowMs: t0 });
  assert.equal(pub.total, 3);
  pub.items.forEach(item => assert.equal('price' in item, false));
});

test('Marketplace: insufficient Loby Gold blocks publish with zero charge & idempotency prevents double debit', () => {
  const { svc, ledger, credit } = makeEnv();
  credit('u1', 400);

  assert.throws(
    () => svc.createListing('u1', { title: 'Test İlan', gameId: 'valorant', description: 'Uzun açıklama metni', packageId: 'pkg_48h', termsAccepted: true }),
    err => err.status === 402 && err.code === 'insufficient_loby_gold'
  );
  assert.equal(ledger.getBalance('user:u1'), 400);
  assert.equal(svc.listings.size, 0);

  // Terms not accepted -> zero charge
  assert.throws(
    () => svc.createListing('u1', { title: 'Test İlan', gameId: 'valorant', description: 'Uzun açıklama metni', packageId: 'pkg_24h', termsAccepted: false }),
    err => err.status === 400 && err.code === 'terms_not_accepted'
  );
  assert.equal(ledger.getBalance('user:u1'), 400);

  // Idempotent replay charges only once
  const a = svc.createListing('u1', { title: 'Test İlan', gameId: 'valorant', description: 'Uzun açıklama metni', packageId: 'pkg_24h', termsAccepted: true, idempotencyKey: 'idem-1' });
  const b = svc.createListing('u1', { title: 'Test İlan', gameId: 'valorant', description: 'Uzun açıklama metni', packageId: 'pkg_24h', termsAccepted: true, idempotencyKey: 'idem-1' });
  assert.equal(a.idempotentReplay, false);
  assert.equal(b.idempotentReplay, true);
  assert.equal(a.listing.id, b.listing.id);
  assert.equal(ledger.getBalance('user:u1'), 100);
});

test('Marketplace: 10-photo cap, duplicate photo dedupe & strict NO-video rule', () => {
  const { svc, credit } = makeEnv();
  credit('u1', 1000);

  // Reject video
  assert.throws(
    () => svc.createListing('u1', { title: 'Video Test', gameId: 'fortnite', description: 'Açıklama yeterli uzunlukta', packageId: 'pkg_24h', termsAccepted: true, photos: ['data:video/mp4;base64,AAAA'] }),
    err => err.status === 400 && err.code === 'video_not_supported'
  );
  assert.throws(
    () => svc.createListing('u1', { title: 'Video URL Test', gameId: 'fortnite', description: 'Açıklama yeterli uzunlukta', packageId: 'pkg_24h', termsAccepted: true, photos: ['https://cdn.example/clip.mp4'] }),
    err => err.status === 400 && err.code === 'video_not_supported'
  );

  // Dedupe & cap at 10
  const photos = ['assets/p1.jpg', 'assets/p1.jpg', ...Array.from({ length: 12 }, (_, i) => `assets/p${i + 2}.jpg`)];
  const r = svc.createListing('u1', { title: 'Foto Test', gameId: 'roblox', description: 'Çoklu fotoğraf galerisi', packageId: 'pkg_24h', termsAccepted: true, photos, coverIndex: 2 });
  assert.equal(r.listing.photos.length, 10);
  assert.equal(r.listing.coverIndex, 2);
});

test('Marketplace: expiry sweep (6h warning + expired hidden from store & visible in My Listings) + republish charges again', () => {
  const { svc, ledger, notifs, credit } = makeEnv();
  credit('u1', 1000);
  const t0 = 1_700_000_000_000;
  const { listing } = svc.createListing('u1', { title: 'Süreli İlan', gameId: 'brawl_stars', description: 'Tam açıklama metni burada', packageId: 'pkg_24h', termsAccepted: true }, t0);

  // At +19h (5h left) -> expiring soon warning
  const sw1 = svc.runExpirySweep(t0 + 19 * 3600 * 1000);
  assert.equal(sw1.warnedCount, 1);
  assert.equal(sw1.expiredCount, 0);
  assert.ok(notifs.some(n => n.type === 'LISTING_EXPIRING_SOON'));

  // At +25h -> expired, hidden from store, visible in owner's expired tab
  const listAfter = svc.listListings('u2', { nowMs: t0 + 25 * 3600 * 1000 });
  assert.equal(listAfter.total, 0);
  assert.ok(notifs.some(n => n.type === 'LISTING_EXPIRED'));

  const mine = svc.getMyListings('u1', t0 + 25 * 3600 * 1000);
  assert.equal(mine.active.length, 0);
  assert.equal(mine.expired.length, 1);

  // Non-owner cannot view expired listing detail
  assert.throws(() => svc.getListingDetail('u2', listing.id, t0 + 25 * 3600 * 1000), err => err.status === 410);

  // Republish charges package fee again (300)
  const rp = svc.republishListing('u1', listing.id, { packageId: 'pkg_24h' }, t0 + 26 * 3600 * 1000);
  assert.equal(rp.listing.status, 'active');
  assert.equal(ledger.getBalance('user:u1'), 400);
});

test('Marketplace: hashtag search, game policy block, report, admin moderation, non-retroactive package update & block filtering', () => {
  const { svc, socialSvc, credit } = makeEnv();
  credit('u1', 2000);
  const t0 = 1_700_000_000_000;
  const { listing } = svc.createListing('u1', {
    title: 'Özel İlan',
    gameId: 'other',
    customGameName: 'Genshin Impact',
    description: 'Detaylı Genshin hesap açıklaması',
    hashtags: ['#Genshin', '#Nadir'],
    packageId: 'pkg_48h',
    termsAccepted: true,
  }, t0);

  assert.equal(svc.listListings('u2', { hashtag: '#genshin', nowMs: t0 }).total, 1);

  // Non-retroactive package update
  svc.adminUpdatePackage('pkg_48h', { feeGold: 900, durationHours: 72 });
  assert.equal(listing.feeGoldPaid, 500);
  assert.equal(listing.durationHours, 48);

  // Block filtering
  socialSvc.blockUser({ userId: 'u2', targetId: 'u1' });
  assert.equal(svc.listListings('u2', { nowMs: t0 }).total, 0);
  socialSvc.unblockUser({ userId: 'u2', targetId: 'u1' });
  assert.equal(svc.listListings('u2', { nowMs: t0 }).total, 1);

  // Game policy restriction
  svc.adminSetGamePolicy('valorant', { allowed: false, policyNote: 'Oyun politikası' });
  assert.throws(
    () => svc.createListing('u1', { title: 'Val İlan', gameId: 'valorant', description: 'Açıklama metni uzun', packageId: 'pkg_24h', termsAccepted: true }),
    err => err.status === 403 && err.code === 'game_policy_restricted'
  );

  // Report & admin moderation
  const rep = svc.reportListing('u2', listing.id, { reason: 'Dolandırıcılık şüphesi', details: 'Kontrol edilsin' });
  assert.equal(rep.status, 'open');
  svc.adminModerateListing('adm1', listing.id, { action: 'remove', note: 'Kural ihlali' });
  assert.equal(svc.listListings('u2', { nowMs: t0 }).total, 0);

  const stats = svc.getAdminStats(t0);
  assert.equal(stats.totalListings, 1);
  assert.equal(stats.reportedListings, 1);
  assert.equal(stats.totalGoldSpent, 500);
});

test('Marketplace frontend: js/marketplace.js renders Store board, creation, detail, rules & NO price text', () => {
  const code = fs.readFileSync(new URL('../../js/marketplace.js', import.meta.url), 'utf8');
  const ctx = {
    window: {
      VEXONA_ICONS: { orb: () => '<img src="assets/loby_gold.png" />', close: '×' },
      SENTINEL: { escAttr: s => String(s || '') },
      esc: s => String(s || ''),
      getMe: () => ({ id: 'u_me', orbs: 2000, name: 'Kuzey' }),
      getUser: id => ({ id, name: 'Satıcı', profileId: 'VX-100102' }),
      renderUserAvatar: () => '<div class="av"></div>',
      saveVexonaState: () => {},
      showToast: () => {},
      openModal: () => {},
      closeModal: () => {},
      renderOverlays: () => {},
      renderApp: () => {},
      state: {
        exchangeListings: [{
          id: 'ex1', sellerId: 'u_s', title: 'PUBG Sezon 4', gameId: 'pubg_mobile', category: 'PUBG Mobile',
          desc: 'Detaylı açıklama', hashtags: ['pubgmobile'], images: ['assets/cat_battle_royale.jpg'],
          coverIndex: 0, status: 'active', views: 5, publishedAtMs: Date.now(), expiresAtMs: Date.now() + 86400000,
        }],
        transactions: [],
        notifications: [],
      },
      ui: {},
    },
    document: { getElementById: () => null },
    Date, Math, Set, Array, Object, String, Number, Boolean, parseInt, console,
  };
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  const html = ctx.window.renderMarketplaceBoard();
  assert.ok(html.includes('PUBG Sezon 4'));
  assert.ok(html.includes('+ İlan Ver'));
  assert.ok(html.includes('İlanlarım'));
  assert.ok(html.includes('Popüler Oyunlar'));
  assert.ok(!html.includes('₺'));
  const rules = ctx.window.renderMktRulesModal();
  assert.ok(rules.includes('hukukçu'));
  const createHtml = ctx.window.renderMktCreateModal();
  assert.ok(createHtml.includes('10 fotoğraf'));
  assert.ok(createHtml.includes('Video desteklenmez'));
});
