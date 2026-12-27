import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { DoubleEntryLedger } from '../src/security/ledger.js';
import { MarketplaceService } from '../src/marketplace/service.js';

function makeEnv() {
  const ledger = new DoubleEntryLedger();
  const svc = new MarketplaceService({ ledger });
  const credit = (userId, amount, key = 'init') => ledger.postEntry({
    debitAccount: 'system:issuance',
    creditAccount: `user:${userId}`,
    amount,
    kind: 'topup',
    refId: `credit:${userId}:${key}`,
  });
  return { svc, ledger, credit };
}

test('Drafts: multi-draft support, strict user isolation & stale-write conflict protection', () => {
  const { svc } = makeEnv();
  const t1 = 1_700_000_000_000;
  const d1 = svc.upsertDraft('u1', { title: 'PUBG Taslak 1', gameId: 'pubg_mobile', hashtagsText: '#PUBG #Nadir', description: 'Birinci taslak açıklaması', photos: [{ src: 'assets/p1.jpg', uploadState: 'uploaded' }, { src: 'assets/p2.jpg', uploadState: 'uploaded' }], coverIndex: 1 }, t1);
  const d2 = svc.upsertDraft('u1', { title: 'Valorant Taslak 2', gameId: 'valorant', description: 'İkinci taslak' }, t1 + 5000);

  assert.equal(svc.listDrafts('u1').length, 2);
  assert.equal(svc.listDrafts('u1')[0].id, d2.id); // Sorted newest first
  assert.equal(svc.listDrafts('u2').length, 0); // Strict user isolation

  // Another user cannot read, overwrite, or delete u1's draft
  assert.throws(() => svc.getDraft('u2', d1.id), e => e.status === 403);
  assert.throws(() => svc.upsertDraft('u2', { id: d1.id, title: 'Hack' }, t1 + 9000), e => e.status === 403);
  assert.throws(() => svc.deleteDraft('u2', d1.id), e => e.status === 403);

  // Optimistic concurrency: stale version or older timestamp rejected
  const updated = svc.upsertDraft('u1', { id: d1.id, title: 'PUBG Güncel', expectedVersion: d1.version }, t1 + 10000);
  assert.equal(updated.version, 2);
  assert.throws(() => svc.upsertDraft('u1', { id: d1.id, title: 'Eski Veri', expectedVersion: 1 }, t1 + 11000), e => e.status === 409 && e.code === 'draft_conflict');
  assert.throws(() => svc.upsertDraft('u1', { id: d1.id, title: 'Eski Zaman', clientUpdatedAtMs: t1 + 2000 }, t1 + 12000), e => e.status === 409 && e.code === 'draft_conflict');

  // Video rejected in drafts too
  assert.throws(() => svc.upsertDraft('u1', { photos: ['data:video/mp4;base64,AAAA'] }), e => e.status === 400 && e.code === 'video_not_supported');
});

test('Drafts: publish blocks pending photos, preserves draft on low Loby Gold, deletes on success & blocks double-publish', () => {
  const { svc, ledger, credit } = makeEnv();
  credit('u1', 200); // Insufficient for pkg_24h (300)

  const drf = svc.upsertDraft('u1', {
    title: 'CoC TH16 Hesap',
    gameId: 'clash_of_clans',
    hashtagsText: '#TH16 #CoC',
    description: 'Maksimum köy ve kahramanlar detaylı açıklama',
    photos: [{ src: 'assets/p1.jpg', uploadState: 'pending' }],
    packageId: 'pkg_24h',
    termsAccepted: true,
  });

  // Pending photo blocks publish; draft kept
  assert.throws(() => svc.publishDraft('u1', drf.id), e => e.status === 400 && e.code === 'photos_not_uploaded');
  assert.equal(svc.listDrafts('u1').length, 1);

  // Mark photo uploaded, retry with insufficient gold -> draft STILL kept!
  svc.upsertDraft('u1', { id: drf.id, photos: [{ src: 'assets/p1.jpg', uploadState: 'uploaded' }] });
  assert.throws(() => svc.publishDraft('u1', drf.id), e => e.status === 402 && e.code === 'insufficient_loby_gold');
  assert.equal(svc.listDrafts('u1').length, 1);
  assert.equal(ledger.getBalance('user:u1'), 200);

  // Credit remaining gold and publish -> succeeds & draft removed
  credit('u1', 500, 'topup2');
  const pub1 = svc.publishDraft('u1', drf.id);
  assert.equal(pub1.draftDeleted, true);
  assert.equal(svc.listDrafts('u1').length, 0);
  assert.equal(ledger.getBalance('user:u1'), 400);

  // Re-calling publishDraft on same draftId does NOT charge again
  const pub2 = svc.publishDraft('u1', drf.id);
  assert.equal(pub2.alreadyPublished, true);
  assert.equal(pub2.listing.id, pub1.listing.id);
  assert.equal(ledger.getBalance('user:u1'), 400);
});

test('Drafts frontend: per-user persistence, offline flag, resume prompt, Taslaklarım tab & safe delete confirm', async () => {
  const code = fs.readFileSync(new URL('../../js/marketplace.js', import.meta.url), 'utf8');
  const store = new Map();
  let curUser = { id: 'u_me', orbs: 100, name: 'Kuzey' };
  const ctx = {
    localStorage: {
      getItem: k => store.has(k) ? store.get(k) : null,
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: k => store.delete(k),
    },
    navigator: { onLine: false },
    window: {
      VEXONA_ICONS: { orb: () => '<img src="assets/loby_gold.png" />', close: '×' },
      SENTINEL: { escAttr: s => String(s || '') },
      esc: s => String(s || ''),
      getMe: () => curUser,
      getUser: id => ({ id, name: 'Satıcı' }),
      renderUserAvatar: () => '',
      saveVexonaState: () => {},
      showToast: () => {},
      openModal: () => {},
      closeModal: () => {},
      renderOverlays: () => {},
      renderApp: () => {},
      addEventListener: () => {},
      state: { exchangeListings: [], transactions: [], notifications: [] },
      ui: {},
    },
    document: { getElementById: () => null, addEventListener: () => {} },
    setTimeout, clearTimeout, Date, Math, Set, Array, Object, String, Number, Boolean, parseInt, console,
  };
  vm.createContext(ctx);
  vm.runInContext(code, ctx);

  // Create draft while offline
  ctx.window.mktOpenCreate();
  ctx.window.ui.mkt.draft.title = 'Yarım Kalan İlan';
  ctx.window.ui.mkt.draft.desc = 'Bu açıklama otomatik kaydedildi.';
  ctx.window.ui.mkt.draft.photos = [{ src: 'assets/cat_futbol.jpg', uploadState: 'uploaded' }];
  const saved = ctx.window.mktFlushDraftSave('test');
  assert.equal(saved.syncState, 'offline_pending');

  // Reconnect syncs offline draft
  ctx.navigator.onLine = true;
  await ctx.window.mktSyncOfflineDrafts();
  assert.equal(ctx.window.mktLoadDrafts()[0].syncState, 'synced');

  // Opening create again shows exact resume prompt
  ctx.window.mktOpenCreate();
  const promptHtml = ctx.window.renderMktCreateModal();
  assert.ok(promptHtml.includes('Yarım kalan bir ilan oluşturma işlemin var. Kaldığın yerden devam etmek ister misin?'));
  assert.ok(promptHtml.includes('Kaldığım Yerden Devam Et'));
  assert.ok(promptHtml.includes('Yeni İlan Oluştur'));

  // Starting new fresh draft does NOT delete the old one
  ctx.window.mktStartNewFreshDraft();
  assert.equal(ctx.window.mktLoadDrafts().length, 1);

  // Another user sees 0 drafts
  curUser = { id: 'u_other', orbs: 500, name: 'Diğer' };
  assert.equal(ctx.window.mktLoadDrafts().length, 0);

  // Switch back to u_me -> Taslaklarım tab & delete confirmation
  curUser = { id: 'u_me', orbs: 100, name: 'Kuzey' };
  ctx.window.ui.mkt.myTab = 'drafts';
  const myHtml = ctx.window.renderMktMyListingsModal();
  assert.ok(myHtml.includes('Taslaklarım (1)'));
  assert.ok(myHtml.includes('Yarım Kalan İlan'));

  ctx.window.mktRequestDeleteDraft(saved.id);
  const delHtml = ctx.window.renderMktMyListingsModal();
  assert.ok(delHtml.includes('Bu taslağı silmek istediğine emin misin? Silinen taslak geri getirilemez.'));
  assert.ok(delHtml.includes('Vazgeç'));
  assert.ok(delHtml.includes('Taslağı Sil'));
  ctx.window.mktConfirmDeleteDraft();
  assert.equal(ctx.window.mktLoadDrafts().length, 0);
});

test('Listing back guard: first back hides keyboard only, second back asks discard confirm', () => {
  const code = fs.readFileSync(new URL('../../js/marketplace.js', import.meta.url), 'utf8');
  const store = new Map();
  let hideCalls = 0;
  let blurCalls = 0;
  let closeCalls = 0;
  const activeInput = { tagName: 'INPUT', id: 'mkt-title', blur: () => { blurCalls++; } };
  const ctx = {
    localStorage: {
      getItem: k => store.has(k) ? store.get(k) : null,
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: k => store.delete(k),
    },
    navigator: { onLine: true },
    window: {
      VEXONA_ICONS: { orb: () => '', close: '×' },
      VexonaNative: { hideKeyboard: () => { hideCalls++; } },
      SENTINEL: { escAttr: s => String(s || '') },
      esc: s => String(s || ''),
      getMe: () => ({ id: 'u_me', orbs: 1000, name: 'Kuzey' }),
      getUser: id => ({ id, name: 'Satıcı' }),
      renderUserAvatar: () => '',
      saveVexonaState: () => {},
      showToast: () => {},
      openModal: () => {},
      closeModal: () => { closeCalls++; },
      renderOverlays: () => {},
      renderApp: () => {},
      addEventListener: () => {},
      state: { exchangeListings: [], transactions: [], notifications: [] },
      ui: {},
    },
    document: { getElementById: () => null, addEventListener: () => {}, activeElement: activeInput },
    setTimeout, clearTimeout, Date, Math, Set, Array, Object, String, Number, Boolean, parseInt, console,
  };
  vm.createContext(ctx);
  vm.runInContext(code, ctx);

  ctx.window.mktOpenCreate();
  ctx.window.ui.mkt.draft.title = 'Yazılan Başlık';
  ctx.window.ui.mkt.keyboardOpen = true;

  // First back press: ONLY closes keyboard, stays open
  assert.equal(ctx.window.mktHandleBackNavigation(), 'handled');
  assert.equal(hideCalls, 1);
  assert.equal(blurCalls, 1);
  assert.equal(closeCalls, 0);
  assert.equal(ctx.window.ui.mkt.discardConfirm, undefined);
  assert.equal(ctx.window.ui.mkt.draft.title, 'Yazılan Başlık');

  // Second back press: shows discard confirmation dialog
  ctx.document.activeElement = null;
  assert.equal(ctx.window.mktHandleBackNavigation(), 'handled');
  assert.equal(closeCalls, 0);
  assert.equal(ctx.window.ui.mkt.discardConfirm, true);
  const dlgHtml = ctx.window.renderMktCreateModal();
  assert.ok(dlgHtml.includes('Çıkmak istiyor musun? İlerlemen silinecek.'));
  assert.ok(dlgHtml.includes('Vazgeç'));
  assert.ok(dlgHtml.includes('Çık ve Sil'));

  // Cancel keeps progress intact
  ctx.window.mktCancelDiscard();
  assert.equal(ctx.window.ui.mkt.discardConfirm, false);
  assert.equal(closeCalls, 0);
  assert.equal(ctx.window.ui.mkt.draft.title, 'Yazılan Başlık');

  // Confirm discards progress and closes modal
  ctx.window.mktConfirmDiscardAndExit();
  assert.equal(closeCalls, 1);
  assert.equal(ctx.window.ui.mkt.draft, null);
  assert.equal(ctx.window.mktLoadDrafts().length, 0);
});
