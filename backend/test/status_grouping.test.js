import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { SocialFeedService } from '../src/social/service.js';

function loadStudio() {
  const code = fs.readFileSync(new URL('../../js/status_studio.js', import.meta.url), 'utf8');
  let closed = 0;
  let hideKb = 0;
  const elements = {};
  const sandbox = {
    window: {
      ui: { modal: null },
      state: {
        stories: [],
        conversations: [],
        users: [
          { id: 'u_me', name: 'Ben' },
          { id: 'u_a', name: 'Zeynep' },
          { id: 'u_b', name: 'Emir' },
        ],
      },
      VexonaNative: { hideKeyboard: () => { hideKb++; } },
      getMe: () => sandbox.window.state.users[0],
      getUser: id => sandbox.window.state.users.find(u => u.id === id),
      openModal: (type, payload) => { sandbox.window.ui.modal = { type, payload }; },
      closeModal: () => { closed++; sandbox.window.ui.modal = null; },
      renderOverlays: () => {},
      renderApp: () => {},
      saveState: () => {},
      showToast: () => {},
      vibrateTap: () => {},
      esc: s => String(s || ''),
      SENTINEL: { escAttr: s => String(s || '') },
      VEXONA_ICONS: { close: 'X' },
    },
    document: { activeElement: null, getElementById: id => elements[id] || null, querySelector: () => null },
    Date, Math, JSON, Number, String, Array, Object, Boolean, Set, Map,
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox);
  return { w: sandbox.window, doc: sandbox.document, elements, getClosed: () => closed, getHideKb: () => hideKb };
}

test('Backend grouping: 1 user = 1 ring, unseen/seen transitions, expired removed & max 10 active cap', () => {
  const svc = new SocialFeedService();
  svc.follow({ followerId: 'viewer', targetId: 'alice' });
  svc.follow({ followerId: 'viewer', targetId: 'bob' });

  const now = Date.now();
  // Alice posts 10 active stories
  const aliceStories = [];
  for (let i = 1; i <= 10; i++) {
    aliceStories.push(svc.createStory({ userId: 'alice', content: `Durum ${i}`, nowMs: now + i * 1000 }));
  }
  // 11th story blocked by cap
  assert.throws(
    () => svc.createStory({ userId: 'alice', content: 'Fazla 11', nowMs: now + 20_000 }),
    err => err.code === 'max_active_stories_reached'
  );

  // Bob posts 3 active stories
  for (let i = 1; i <= 3; i++) {
    svc.createStory({ userId: 'bob', content: `Bob ${i}`, nowMs: now + i * 1000 });
  }
  // Expire 1 of Bob's stories
  const bobExp = svc.createStory({ userId: 'bob', content: 'Eski', nowMs: now - 30 * 3600 * 1000 });
  assert.ok(bobExp);

  const groups = svc.getGroupedStoriesFeed({ viewerId: 'viewer', nowMs: now + 50_000 });
  assert.equal(groups.length, 2); // STRICTLY 1 group for Alice, 1 for Bob!
  const aliceGrp = groups.find(g => g.userId === 'alice');
  const bobGrp = groups.find(g => g.userId === 'bob');
  assert.equal(aliceGrp.totalCount, 10);
  assert.equal(aliceGrp.hasUnseen, true);
  assert.equal(bobGrp.totalCount, 3); // expired removed

  // Viewing all of Alice's stories flips ring to allSeen=true
  for (const s of aliceStories) {
    svc.viewStory({ viewerId: 'viewer', storyId: s.story_id, nowMs: now + 60_000 });
  }
  const after = svc.getGroupedStoriesFeed({ viewerId: 'viewer', nowMs: now + 60_000 });
  assert.equal(after.find(g => g.userId === 'alice').allSeen, true);
});

test('Frontend studio: instant emoji objects, independent delete, pinch clamp, 1-user grouping, chooser & force X close', () => {
  const { w, doc, elements, getClosed, getHideKb } = loadStudio();

  // 1. Instant emoji add (no confirm button needed) + independent text + delete single emoji
  w.openNewStatusStudio('photo');
  w.addEmojiOverlayInstant('🔥');
  w.addEmojiOverlayInstant('❤️');
  assert.equal(w.ui.statusDraft.overlays.length, 2);
  const firstId = w.ui.statusDraft.overlays[0].id;

  // Add independent text object
  elements['status-text-input'] = { id: 'status-text-input', tagName: 'INPUT', value: 'Selam!', blur: () => { doc.activeElement = null; } };
  w.addTextOverlayObject();
  assert.equal(w.ui.statusDraft.overlays.length, 3);

  // Scale clamped within MIN..MAX
  w.scaleSelectedOverlay(10);
  assert.equal(w.ui.statusDraft.overlays[2].scale, w.STATUS_OBJ_MAX_SCALE);
  w.scaleSelectedOverlay(-10);
  assert.equal(w.ui.statusDraft.overlays[2].scale, w.STATUS_OBJ_MIN_SCALE);

  // Delete single emoji without affecting other emoji or text
  w.deleteStatusOverlay(firstId);
  assert.equal(w.ui.statusDraft.overlays.length, 2);
  assert.ok(w.ui.statusDraft.overlays.some(o => o.type === 'text' && o.content === 'Selam!'));

  // 2. Back priority: keyboard -> emoji panel -> subpanel -> discard warning
  doc.activeElement = elements['status-text-input'];
  w.onStatusInputFocus();
  w.handleStatusBackNavigation();
  assert.equal(getHideKb(), 2);
  w.toggleStatusEmojiPanel();
  w.handleStatusBackNavigation();
  assert.equal(w.ui.statusEmojiOpen, false);
  w.handleStatusBackNavigation();
  assert.equal(w.ui.statusDiscardConfirm, true);
  w.discardStatusAndExit();
  assert.equal(getClosed(), 1);

  // 3. Frontend grouping: 5 stories by u_a = 1 group, 1 ring!
  const now = Date.now();
  for (let i = 1; i <= 5; i++) {
    w.state.stories.push({ id: `sa_${i}`, userId: 'u_a', text: `S${i}`, createdAtMs: now + i * 100, expiresAtMs: now + 999999, seen: false });
  }
  const groups = w.getGroupedStoryUsers();
  assert.equal(groups.length, 1);
  assert.equal(groups[0].totalCount, 5);
  assert.equal(groups[0].hasUnseen, true);

  // 4. Avatar tap chooser opens avatar_choice when user has active stories, lightbox when none
  w.onProfileAvatarTap('u_a');
  assert.equal(w.ui.modal.type, 'avatar_choice');
  w.onProfileAvatarTap('u_b');
  assert.equal(w.ui.modal.type, 'photo_lightbox');

  // 5. Force X close exits immediately from middle story
  w.ui.modal = { type: 'story_viewer', payload: 'sa_3' };
  const cBefore = getClosed();
  w.forceCloseStoryViewer();
  assert.equal(getClosed(), cBefore + 1);
});
