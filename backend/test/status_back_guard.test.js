import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function loadStatusStudio() {
  const code = fs.readFileSync(new URL('../../js/status_studio.js', import.meta.url), 'utf8');
  let closedCount = 0;
  let hideKbCount = 0;
  const toasts = [];
  const elements = {};
  const sandbox = {
    window: {
      ui: { modal: null },
      state: { stories: [{ id: 'st_1', userId: 'u_other', text: 'Selam', time: '1 dk' }], conversations: [], users: [{ id: 'u_me', name: 'Ben' }, { id: 'u_other', name: 'Zeynep' }] },
      VexonaNative: { hideKeyboard: () => { hideKbCount++; } },
      getMe: () => sandbox.window.state.users[0],
      getUser: id => sandbox.window.state.users.find(u => u.id === id),
      openModal: (type, payload) => { sandbox.window.ui.modal = { type, payload }; },
      closeModal: () => { closedCount++; sandbox.window.ui.modal = null; },
      renderOverlays: () => {},
      renderApp: () => {},
      saveState: () => {},
      showToast: msg => toasts.push(msg),
      vibrateTap: () => {},
      esc: s => String(s || ''),
      SENTINEL: { escAttr: s => String(s || '') },
      VEXONA_ICONS: { close: 'X' },
    },
    document: {
      activeElement: null,
      getElementById: id => elements[id] || null,
    },
    Date, Math, JSON, Number, String, Array, Object, Boolean,
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox);
  return {
    w: sandbox.window,
    doc: sandbox.document,
    elements,
    getClosed: () => closedCount,
    getHideKb: () => hideKbCount,
    toasts,
  };
}

test('Status back priority: keyboard -> pending emojis -> emoji panel -> subpanel -> discard dialog -> double-publish lock -> viewer draft guard', () => {
  const env = loadStatusStudio();
  const { w, doc, elements } = env;

  // 1. Clean composer closes immediately with NO unnecessary warning
  w.openNewStatusStudio('photo');
  assert.equal(w.hasUnsavedStatusChanges(), false);
  assert.equal(w.handleStatusBackNavigation(), 'handled');
  assert.equal(env.getClosed(), 1);

  // 2. Open composer, type text & open keyboard -> Back hides keyboard ONLY, text kept
  w.openNewStatusStudio('text');
  elements['status-text-input'] = { id: 'status-text-input', tagName: 'INPUT', value: 'Bugün harika bir gün', blur: () => { doc.activeElement = null; } };
  doc.activeElement = elements['status-text-input'];
  w.onStatusInputFocus();
  assert.equal(w.handleStatusBackNavigation(), 'handled');
  assert.equal(env.getHideKb(), 1);
  assert.equal(env.getClosed(), 1); // NOT closed
  assert.equal(w.ui.statusDraft.text, 'Bugün harika bir gün');

  // 3. Open emoji panel, stage emojis -> Back clears pending & closes panel ONLY
  w.toggleStatusEmojiPanel();
  w.stageStatusEmoji('🔥');
  w.stageStatusEmoji('❤️');
  assert.equal(w.ui.statusPendingEmojis.length, 2);
  assert.equal(w.handleStatusBackNavigation(), 'handled');
  assert.equal(w.ui.statusEmojiOpen, false);
  assert.equal(w.ui.statusPendingEmojis.length, 0);
  assert.equal(w.ui.statusDraft.text, 'Bugün harika bir gün'); // text untouched

  // 4. Individual applied emoji removal does NOT touch text
  w.appendStatusEmoji('✨');
  w.appendStatusEmoji('🎮');
  assert.equal(w.ui.statusDraft.emojis.length, 2);
  w.removeAppliedStatusEmoji(0);
  assert.deepEqual([...w.ui.statusDraft.emojis], ['🎮']);
  assert.equal(w.ui.statusDraft.text, 'Bugün harika bir gün');

  // 5. Open style subpanel -> Back closes subpanel first
  w.toggleStatusSubpanel('style');
  assert.equal(w.ui.statusEditSubpanel, 'style');
  assert.equal(w.handleStatusBackNavigation(), 'handled');
  assert.equal(w.ui.statusEditSubpanel, null);
  assert.equal(env.getClosed(), 1);

  // 6. Back with unsaved changes opens discard confirmation dialog
  assert.equal(w.handleStatusBackNavigation(), 'handled');
  assert.equal(w.ui.statusDiscardConfirm, true);
  assert.equal(env.getClosed(), 1);

  // 7. Back again on discard dialog = "Düzenlemeye Devam Et" (keeps changes!)
  assert.equal(w.handleStatusBackNavigation(), 'handled');
  assert.equal(w.ui.statusDiscardConfirm, false);
  assert.equal(w.ui.statusDraft.text, 'Bugün harika bir gün');

  // 8. Publishing lock prevents double-submit & blocks accidental back during publish
  w.ui.statusPublishing = true;
  assert.equal(w.handleStatusBackNavigation(), 'handled');
  assert.equal(env.getClosed(), 1);
  w.ui.statusPublishing = false;

  // 9. Explicit "Değişiklikleri Sil ve Çık" clears state & closes
  w.discardStatusAndExit();
  assert.equal(env.getClosed(), 2);
  assert.equal(w.ui.statusDraft, null);

  // 10. Status Viewer: keyboard -> emoji panel -> unsent DM reply draft guard
  w.ui.modal = { type: 'story_viewer', payload: 'st_1' };
  elements['story-dm-reply-input'] = { id: 'story-dm-reply-input', tagName: 'INPUT', value: 'Çok güzel!', blur: () => { doc.activeElement = null; } };
  doc.activeElement = elements['story-dm-reply-input'];
  w.onStatusInputFocus();
  w.ui.storyReplyEmojiOpen = true;

  // First back hides keyboard, preserves draft
  w.handleStatusBackNavigation();
  assert.equal(env.getHideKb(), 2);
  assert.equal(w.ui.storyReplyDrafts['st_1'], 'Çok güzel!');

  // Second back closes emoji panel, preserves draft
  w.handleStatusBackNavigation();
  assert.equal(w.ui.storyReplyEmojiOpen, false);
  assert.equal(w.ui.storyReplyDrafts['st_1'], 'Çok güzel!');

  // Third back triggers draft discard warning instead of silently dropping message
  w.handleStatusBackNavigation();
  assert.equal(w.ui.storyReplyDiscardConfirm, true);
  assert.equal(env.getClosed(), 2);

  // Confirm discard exits viewer and clears draft
  w.discardStoryReplyAndExit('st_1');
  assert.equal(env.getClosed(), 3);
  assert.equal(w.ui.storyReplyDrafts['st_1'], undefined);
});
