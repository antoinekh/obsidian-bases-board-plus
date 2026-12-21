import { test, beforeEach, vi } from 'vitest';
import assert from 'node:assert/strict';
import { setApiVersion, resetNotices } from 'obsidian';
import { fixture } from './fixture.js';

beforeEach(() => { setApiVersion('1.14.4'); resetNotices(); });

const set = (plugin, key, value) => plugin.updateSettings(s => { s.features[key] = value; });

test('turning collapsible columns off drops only the collapse module', async () => {
  const f = await fixture();
  f.plugin.install(f.view);
  await set(f.plugin, 'collapsibleColumns', false);
  assert.equal(f.plugin.collapse, null);
  assert.notEqual(f.plugin.compact, null);
  assert.notEqual(f.plugin.scroll, null);
});

test('turning a module back on rebuilds it and re-renders every connected view', async () => {
  const f = await fixture();
  f.plugin.install(f.view);
  await set(f.plugin, 'collapsibleColumns', false);
  const passes = f.view.passes || 0;
  await set(f.plugin, 'collapsibleColumns', true);
  assert.notEqual(f.plugin.collapse, null);
  // The teardown repaints once to restore native layout; the rebuilt modules then lay the view out again.
  assert.ok(f.view.passes > passes);
  assert.ok(f.plugin.collapse.views.has(f.view), 'the rebuilt collapse module laid the view out');
});

test('wrappers install, follow the modules, and unload to the native method', async () => {
  const f = await fixture();
  const native = f.FakeKanbanView.prototype.updateVirtualDisplay;
  f.plugin.install(f.view);
  assert.notEqual(Object.getPrototypeOf(f.view).updateVirtualDisplay, native);
  await f.plugin.updateSettings(s => { s.features.compactCards = false; s.features.fitColumns = false; s.features.collapsibleColumns = false; s.features.scrollRestore = false; });
  assert.deepEqual([f.plugin.compact, f.plugin.collapse, f.plugin.scroll], [null, null, null]);
  assert.notEqual(f.plugin.decor, null, 'a board can turn on decor in its own settings');
  await f.plugin.updateSettings(s => { s.features.compactCards = true; s.features.fitColumns = true; s.features.collapsibleColumns = true; s.features.scrollRestore = true; });
  assert.notEqual(Object.getPrototypeOf(f.view).updateVirtualDisplay, native);
  f.plugin.onunload();
  assert.equal(Object.getPrototypeOf(f.view).updateVirtualDisplay, native);
});

test('compact layout exists while either compact cards or fitted columns is on', async () => {
  const f = await fixture();
  await set(f.plugin, 'compactCards', false);
  assert.notEqual(f.plugin.compact, null);
  await set(f.plugin, 'fitColumns', false);
  assert.equal(f.plugin.compact, null);
});

test('restore scroll position can be turned off and on', async () => {
  const f = await fixture();
  await set(f.plugin, 'scrollRestore', false);
  assert.equal(f.plugin.scroll, null);
  await set(f.plugin, 'scrollRestore', true);
  assert.notEqual(f.plugin.scroll, null);
});

test('hiding property labels marks every board and measures it again', async () => {
  const f = await fixture();
  f.plugin.install(f.view);
  const labelsHidden = () => f.view.containerEl.classList.contains('bkt-hide-labels');
  assert.equal(labelsHidden(), false, 'off by default');
  const passes = f.view.passes || 0;
  await f.plugin.updateSettings(s => { s.hideLabels = true; });
  assert.equal(labelsHidden(), true);
  assert.ok(f.view.passes > passes, 'native Kanban measures the rows again');
  await f.plugin.updateSettings(s => { s.hideLabels = false; });
  assert.equal(labelsHidden(), false);
  await f.plugin.updateSettings(s => { s.hideLabels = true; });
  f.plugin.onunload();
  assert.equal(labelsHidden(), false, 'unloading shows the labels again');
});

test('column dates read the rules on every move', async () => {
  const f = await fixture();
  const dates = f.plugin.dates;
  assert.deepEqual(dates.rules(), {});
  await f.plugin.updateSettings(s => { s.columnDates = { done: 'done' }; });
  assert.equal(f.plugin.dates, dates);
  assert.deepEqual(dates.rules(), { done: 'done' });
});

test('faded columns repaint on a change without a rebuild', async () => {
  const f = await fixture();
  f.plugin.install(f.view);
  const decor = f.plugin.decor;
  await f.plugin.updateSettings(s => { s.fadedColumns = ['Done']; });
  assert.equal(f.plugin.decor, decor);
  assert.equal(f.done.containerEl.classList.contains('bkt-faded'), true);
  await f.plugin.updateSettings(s => { s.fadedColumns = ['Todo']; });
  assert.equal(f.plugin.decor, decor, 'a new list only repaints');
  assert.equal(f.done.containerEl.classList.contains('bkt-faded'), false);
  assert.equal(f.column.containerEl.classList.contains('bkt-faded'), true);
  await f.plugin.updateSettings(s => { s.fadedColumns = []; });
  assert.equal(f.column.containerEl.classList.contains('bkt-faded'), false);
});

// Gives the fixture's board a config that stores its .base block.
function keepBoard(f, stored = {}) {
  Object.assign(f.view.config, { get: key => stored[key], set: (key, value) => { if (value === null) delete stored[key]; else stored[key] = value; } });
  return stored;
}
const limitItems = (Menu, event) => Menu.forEvent(event).items.filter(item => item.title.includes('limit'));

test('card limits add a column menu item only while they are on, and save the typed limit', async () => {
  const f = await wired();
  Object.assign(f.view.config, { getViewName: () => 'Board' });
  f.view.queryController.query = { file: { path: 'a.base' } };
  const stored = keepBoard(f);
  const rightClick = () => { const event = { target: f.target }; f.doc.bubbleListeners.contextmenu(event); return event; };
  const { Menu } = await import('obsidian');
  assert.equal(limitItems(Menu, rightClick()).length, 0, 'off by default');
  await f.plugin.updateSettings(s => { s.columnLimits = true; });
  const items = limitItems(Menu, rightClick());
  assert.deepEqual(items.map(item => item.title), ['Set card limit']);
  const prompts = [];
  f.plugin.LimitModal = class { constructor(app, column, limit, onSubmit) { prompts.push({ column, limit, onSubmit }); } open() {} };
  items[0].click();
  assert.equal(prompts[0].column, f.column);
  prompts[0].onSubmit(2);
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(stored.boardPlus, { cardLimits: { Todo: 2 } }, 'the limit is in the .base file');
  assert.deepEqual(f.plugin.settings.limits, {});
  assert.equal(f.column.containerEl.classList.contains('bkt-over-limit'), true, 'three cards over a limit of two');
  assert.deepEqual(limitItems(Menu, rightClick()).map(item => item.title), ['Change card limit']);
  await f.plugin.updateSettings(s => { s.columnLimits = false; });
  assert.equal(f.column.containerEl.classList.contains('bkt-over-limit'), false, 'limits turned off keep their values but show nothing');
  assert.deepEqual(stored.boardPlus, { cardLimits: { Todo: 2 } });
  prompts[0].onSubmit(0);
  assert.equal('boardPlus' in stored, false);
});

test('older limits of the plugin data move to the .base file with the next limit change', async () => {
  const f = await fixture({ columnLimits: true, limits: { 'a.base\u0000Board': { Todo: 2, Done: 5 }, 'b.base\u0000Board': { x: 1 } } });
  f.view.config.getViewName = () => 'Board';
  f.view.queryController.query = { file: { path: 'a.base' } };
  const stored = keepBoard(f, { boardPlus: { dateProperty: 'due' } });
  f.plugin.saveLimit(f.view, f.group, 4);
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(stored.boardPlus, { dateProperty: 'due', cardLimits: { Todo: 4, Done: 5 } });
  assert.deepEqual(f.plugin.savedData.limits, { 'b.base\u0000Board': { x: 1 } });
});

test('a deleted Base file takes its saved state with it', async () => {
  const f = await fixture({ limits: { 'a.base\u0000Board': { Todo: 2 } }, collapsed: { 'a.base\u0000Board': ['Todo'], 'b.base\u0000Board': ['Todo'] } });
  for (const handler of f.app.vault.handlers.delete) handler({ path: 'a.base' });
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual([f.plugin.savedData.limits, f.plugin.savedData.collapsed], [{}, { 'b.base\u0000Board': ['Todo'] }]);
});

test('open boards are drawn again when the day changes', async () => {
  const f = await fixture();
  f.plugin.install(f.view);
  assert.equal(f.plugin.intervals.length, 1);
  const now = new Date(), tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  f.plugin.refreshDay(now);
  const passes = f.view.passes || 0;
  f.plugin.refreshDay(tomorrow);
  assert.ok(f.view.passes > passes);
  const after = f.view.passes;
  f.plugin.refreshDay(tomorrow);
  assert.equal(f.view.passes, after, 'once a day');
});

test('a renamed Base file keeps its card limits', async () => {
  const f = await fixture({ limits: { 'a.base\u0000Board': { Todo: 2 } } });
  for (const handler of f.app.vault.handlers.rename) handler({ path: 'b.base' }, 'a.base');
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(f.plugin.settings.limits, { 'b.base\u0000Board': { Todo: 2 } });
});

test('compact cards keep space for the count only on titles of notes with tasks', async () => {
  const f = await fixture();
  assert.equal(f.plugin.layoutOptions().titleCount, null, 'off by default');
  await f.plugin.updateSettings(s => { s.checklistProgress = true; });
  f.plugin.app.metadataCache.getFileCache = file => ({ listItems: file.path === 'A.md' ? [{ task: ' ' }] : [{}] });
  const { titleCount } = f.plugin.layoutOptions();
  assert.equal(titleCount({ file: { path: 'A.md' } }), true);
  assert.equal(titleCount({ file: { path: 'B.md' } }), false, 'a list without tasks');
});

test('the date property is hidden in faded columns only', async () => {
  const f = await fixture({ dateProperty: 'due', fadedColumns: ['Done'] });
  const { hiddenIn } = f.plugin.layoutOptions();
  assert.deepEqual(hiddenIn(f.done), ['due']);
  assert.deepEqual(hiddenIn(f.column), []);
  await f.plugin.updateSettings(s => { s.dateProperty = ''; });
  assert.deepEqual(f.plugin.layoutOptions().hiddenIn(f.done), []);
});

test('date colors are set on every board', async () => {
  const f = await fixture({ dateProperty: 'due' });
  f.plugin.install(f.view);
  const { style } = f.view.containerEl;
  assert.deepEqual([style['--bkt-date-late'], style['--bkt-date-soon']], ['#e93147', '#ec7500']);
  await f.plugin.updateSettings(s => { s.lateColor = '#ff0000'; });
  assert.equal(style['--bkt-date-late'], '#ff0000');
  const { classList } = f.view.containerEl;
  assert.equal(classList.contains('bkt-date-backgrounds'), false, 'no background by default');
  await f.plugin.updateSettings(s => { s.dateBackgrounds = true; s.soonBackground = '#ffffcc'; });
  assert.equal(classList.contains('bkt-date-backgrounds'), true);
  assert.equal(style['--bkt-date-soon-background'], '#ffffcc');
  f.plugin.onunload();
  assert.equal(style['--bkt-date-late'], undefined);
  assert.equal(classList.contains('bkt-date-backgrounds'), false);
});

test('card spacing styles every board and measures it again', async () => {
  const f = await fixture();
  f.plugin.install(f.view);
  const { classList, style } = f.view.containerEl;
  assert.equal(classList.contains('bkt-spacing'), false, 'the native spacing by default');
  const passes = f.view.passes || 0;
  await f.plugin.updateSettings(s => { s.cardPadding = 6; s.cardGap = 2; });
  assert.equal(classList.contains('bkt-spacing'), true);
  assert.deepEqual([style['--bkt-card-padding'], style['--bkt-card-gap']], ['6px', '2px']);
  assert.ok(f.view.passes > passes);
  await f.plugin.updateSettings(s => { s.cardPadding = 8; s.cardGap = 8; });
  assert.equal(classList.contains('bkt-spacing'), false);
  await f.plugin.updateSettings(s => { s.cardGap = 3; });
  f.plugin.onunload();
  assert.equal(classList.contains('bkt-spacing'), false);
  assert.equal(style['--bkt-card-gap'], undefined);
});

test('disconnected views drop out of the registry', async () => {
  const f = await fixture();
  f.plugin.install(f.view);
  assert.deepEqual(f.plugin.liveViews(), [f.view]);
  f.view.containerEl.isConnected = false;
  assert.deepEqual(f.plugin.liveViews(), []);
  assert.equal(f.plugin.views.has(f.view), false);
});

// Events reach the plugin through the document listeners, so install the view first:
// the fixture's iterateAllLeaves yields nothing, and liveViews() would be empty.
async function wired(data = null) {
  const f = await fixture(data);
  f.plugin.install(f.view);
  f.plugin.registerDocuments();
  const click = () => ({ button: 0, target: f.cardEl, defaultPrevented: false, preventDefault() { this.prevented = true; } });
  const menu = () => {
    const m = { items: [], addItem(cb) {
      const item = { setTitle(title) { item.title = title; return item; }, setIcon() { return item; }, setSection() { return item; }, onClick(fn) { item.click = fn; return item; } };
      m.items.push(item); cb(item);
    } };
    return m;
  };
  // file-menu must run synchronously after contextmenu, before its window.setTimeout(…, 0) clears cardMenu.
  const openMenu = () => {
    assert.equal(typeof f.doc.listeners.contextmenu, 'function');
    const m = menu();
    f.doc.listeners.contextmenu({ target: f.cardEl });
    for (const handler of f.app.workspace.handlers['file-menu']) handler(m, f.group.entries[0].file);
    return m;
  };
  return { ...f, click, openMenu };
}

test('card popup opens on a plain click only while the feature is on', async () => {
  const f = await wired();
  assert.equal(typeof f.doc.listeners.click, 'function');
  const on = f.click();
  f.doc.listeners.click(on);
  assert.equal(on.prevented, true);
  assert.notEqual(f.plugin.cardModal, null);
  await f.plugin.updateSettings(s => { s.cardClick = 'native'; });
  assert.equal(f.plugin.cardModal, null, 'turning the popup off closes an open one');
  const off = f.click();
  f.doc.listeners.click(off);
  assert.equal(off.prevented, undefined);
  assert.equal(f.plugin.cardModal, null);
});

test('Enter on a focused card opens it like a click, and other keys stay native', async () => {
  const f = await wired();
  const key = (name, extra = {}) => ({ type: 'keydown', key: name, target: f.cardEl, defaultPrevented: false, preventDefault() { this.prevented = true; }, ...extra });
  const tab = key('Tab');
  f.doc.listeners.keydown(tab);
  assert.equal(tab.prevented, undefined);
  for (const held of [key('Enter', { repeat: true }), key('Enter', { isComposing: true }), key('Enter', { metaKey: true })]) {
    f.doc.listeners.keydown(held);
    assert.equal(held.prevented, undefined);
  }
  const enter = key('Enter');
  f.doc.listeners.keydown(enter);
  assert.equal(enter.prevented, true);
  assert.notEqual(f.plugin.cardModal, null, 'the popup opens');
});

test('a click on a card opens it in a new tab or beside the board', async () => {
  const f = await wired();
  const opened = [];
  const leaf = name => ({ name, openFile: async file => { opened.push([name, file.path]); } });
  const board = leaf('board'), right = leaf('right');
  board.view = { containerEl: { contains: el => el === f.view.containerEl } };
  Object.assign(f.app.workspace, {
    getLeaf: type => leaf(type),
    iterateAllLeaves: callback => [board, right].forEach(callback),
    getAdjacentLeafInDirection: (from, direction) => (from === board && direction === 'right' ? right : null),
    createLeafBySplit: () => leaf('split'),
  });
  await f.plugin.updateSettings(s => { s.cardClick = 'tab'; });
  const tab = f.click();
  f.doc.listeners.click(tab);
  assert.equal(tab.prevented, true);
  assert.equal(f.plugin.cardModal, undefined, 'no popup');
  await f.plugin.updateSettings(s => { s.cardClick = 'right'; });
  f.doc.listeners.click(f.click());
  assert.deepEqual(opened, [['tab', 'items/A.md'], ['right', 'items/A.md']]);
});

test('Move to column adds its item only while the feature is on', async () => {
  const f = await wired();
  assert.equal(f.openMenu().items.length, 1);
  await f.plugin.updateSettings(s => { s.features.moveToColumn = false; });
  assert.equal(f.openMenu().items.length, 0);
});

test('following a link to a note closes the popup over it', async () => {
  const f = await wired();
  f.doc.listeners.click(f.click());
  assert.notEqual(f.plugin.cardModal, null);
  const opened = file => { for (const handler of f.app.workspace.handlers['file-open'] || []) handler(file); };
  // Web Viewer opens a web link in a leaf without a file.
  opened(null);
  assert.notEqual(f.plugin.cardModal, null, 'a web link leaves the popup open');
  // Obsidian reports the linked note once it has replaced the board.
  opened({ path: 'items/B.md' });
  assert.equal(f.plugin.cardModal, null);
});

test('popup and Move to column work with compact cards and fitted columns off', async () => {
  const f = await wired();
  await f.plugin.updateSettings(s => { s.features.compactCards = false; s.features.fitColumns = false; });
  assert.equal(f.plugin.compact, null);
  const click = f.click();
  f.doc.listeners.click(click);
  assert.equal(click.prevented, true);
  assert.notEqual(f.plugin.cardModal, null);
  assert.equal(f.openMenu().items.length, 1);
});

test('manual order off leaves drops native and hides the undo command', async () => {
  const f = await fixture();
  const undo = f.plugin.commands.find(cmd => cmd.id === 'undo-reorder');
  assert.equal(undo.checkCallback(true), true);
  await f.plugin.updateSettings(s => { s.features.manualOrder = false; });
  const drop = f.event(168);
  f.plugin.handleDrag(drop, true);
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(f.files.map(file => file.fm.Position), [1, 2, 3]);
  assert.equal(drop.prevented, false);
  assert.equal(undo.checkCallback(true), false);
});

test('settings that are read per event do not rebuild the modules', async () => {
  const f = await fixture();
  const { collapse, scroll } = f.plugin;
  await f.plugin.updateSettings(s => { s.cardClick = 'tab'; });
  await f.plugin.updateSettings(s => { s.orderProperty = 'Rank'; });
  await f.plugin.updateSettings(s => { s.autoSort = false; });
  assert.equal(f.plugin.collapse, collapse);
  assert.equal(f.plugin.scroll, scroll);
});

// dropSlot decides the slot: clientY 100 is the top (slot 0), 300 is the third card's own slot (slot 2).
const useDropSlot = plugin => { if (plugin.compact) vi.spyOn(plugin.compact, 'forColumn').mockReturnValue(null); };
const settle = () => new Promise(resolve => setImmediate(resolve));

test('a configured order property is written instead of Position', async () => {
  const f = await fixture({ orderProperty: 'Rank' });
  f.files.forEach((file, i) => { file.fm.Rank = i + 1; });
  f.view.config.getSort = () => [{ property: 'note.Rank', direction: 'ASC' }];
  useDropSlot(f.plugin);
  const drop = f.event(100);
  f.plugin.handleDrag(drop, true);
  await settle();
  assert.equal(drop.prevented, true);
  assert.deepEqual(f.files.map(file => file.fm.Rank), [2, 3, 1]);
  assert.deepEqual(f.files.map(file => file.fm.Position), [1, 2, 3]);
});

// An unsorted board whose config can sort, recording each setSortProperty call.
async function unsorted(data = null, positions = [1, 2, 3]) {
  const f = await fixture(data);
  f.files.forEach((file, i) => { if (positions[i] === undefined) delete file.fm.Position; else file.fm.Position = positions[i]; });
  f.view.config.getSort = () => [{ property: 'note.Status', direction: 'ASC' }];
  f.view.config.setSortProperty = function(p, d) { this.sortCalls = [...(this.sortCalls || []), [p, d]]; };
  useDropSlot(f.plugin);
  return f;
}
const positions = f => f.files.map(file => file.fm.Position);

test('the first reorder on an unsorted board writes ranks, then sorts the board by them', async () => {
  const f = await unsorted();
  const drop = f.event(100);
  f.plugin.handleDrag(drop, true);
  await settle();
  assert.equal(drop.prevented, true);
  assert.deepEqual(positions(f), [2, 3, 1]);
  assert.deepEqual(f.view.config.sortCalls, [['note.Position', 'ASC']]);
  assert.equal(f.notices.length, 1);
  assert.match(f.notices[0], /now sorted by Position/);
});

test('when ranks already match the new order, the board is only sorted', async () => {
  const f = await unsorted(null, [2, 3, 1]);
  let writes = 0;
  const process = f.app.fileManager.processFrontMatter;
  f.app.fileManager.processFrontMatter = async (...args) => { writes++; return process(...args); };
  const drop = f.event(100);
  f.plugin.handleDrag(drop, true);
  await settle();
  assert.equal(writes, 0);
  assert.equal(drop.prevented, true);
  assert.deepEqual(positions(f), [2, 3, 1]);
  assert.deepEqual(f.view.config.sortCalls, [['note.Position', 'ASC']]);
});

test('with automatic sorting off, unsorted boards stay native', async () => {
  const f = await unsorted({ autoSort: false });
  const drop = f.event(100);
  f.plugin.handleDrag(drop, true);
  await settle();
  assert.equal(drop.prevented, false);
  assert.deepEqual(positions(f), [1, 2, 3]);
  assert.equal(f.view.config.sortCalls, undefined);
});

test('a board already sorted by the order property is not sorted again', async () => {
  const f = await fixture();
  f.view.config.setSortProperty = function(p, d) { this.sortCalls = [...(this.sortCalls || []), [p, d]]; };
  useDropSlot(f.plugin);
  f.plugin.handleDrag(f.event(100), true);
  await settle();
  assert.deepEqual(positions(f), [2, 3, 1]);
  assert.equal(f.view.config.sortCalls, undefined);
});

test('dropping a card back into its own slot on an unsorted board does nothing', async () => {
  for (const start of [[undefined, undefined, undefined], [10, 20, 30]]) {
    const f = await unsorted(null, start);
    const drop = f.event(300);
    f.plugin.handleDrag(drop, true);
    await settle();
    assert.equal(drop.prevented, false, JSON.stringify(start));
    assert.deepEqual(positions(f), start.every(value => value === undefined) ? [undefined, undefined, undefined] : start);
    assert.equal(f.view.config.sortCalls, undefined);
  }
});

test('settings changed while the notes are saving stop the sort', async () => {
  for (const change of [s => { s.autoSort = false; }, s => { s.features.manualOrder = false; }]) {
    const f = await unsorted();
    let release;
    const held = new Promise(resolve => { release = resolve; });
    const process = f.app.fileManager.processFrontMatter;
    f.app.fileManager.processFrontMatter = async (...args) => { await held; return process(...args); };
    f.plugin.handleDrag(f.event(100), true);
    await f.plugin.updateSettings(change);
    release();
    for (let i = 0; i < 5; i++) await settle();
    assert.deepEqual(positions(f), [2, 3, 1]);
    assert.equal(f.view.config.sortCalls, undefined);
  }
});

test('a failed sort keeps the written ranks and says so', async () => {
  const f = await unsorted();
  f.view.config.setSortProperty = () => { throw new Error('read-only'); };
  f.plugin.handleDrag(f.event(100), true);
  await settle();
  assert.deepEqual(positions(f), [2, 3, 1]);
  assert.match(f.notices.at(-1), /could not be sorted/);
});

test('the card menu sets and clears the date property of the note', async () => {
  const f = await wired({ dateProperty: 'due' });
  const file = f.group.entries[0].file;
  f.app.metadataCache.getFileCache = () => ({ frontmatter: file.fm });
  const titles = () => f.openMenu().items.map(item => item.title);
  assert.ok(titles()[1].startsWith('Set due: Today'), 'after Move to column, without submenus one item per choice');
  assert.equal(titles().some(title => title === 'Set due: Clear'), false, 'nothing to clear');
  await f.openMenu().items.find(item => item.title === 'Set due: Tomorrow').click();
  await new Promise(resolve => window.setTimeout(resolve, 0));
  assert.match(file.fm.due, /^\d{4}-\d{2}-\d{2}$/);
  await f.openMenu().items.find(item => item.title === 'Set due: Clear').click();
  await new Promise(resolve => window.setTimeout(resolve, 0));
  assert.equal('due' in file.fm, false);
  await f.plugin.updateSettings(s => { s.dateMenu = false; });
  assert.equal(titles().length, 1);
  await f.plugin.updateSettings(s => { s.dateMenu = true; s.dateProperty = 'formula.deadline'; });
  assert.equal(titles().length, 1, 'a formula cannot be set');
});

test('a board uses the settings kept in its .base file, and the column menu edits them', async () => {
  const f = await wired({ dateProperty: 'due', fadedColumns: ['Todo'] });
  const stored = keepBoard(f);
  Object.assign(f.view.config, { name: 'Board', getViewName: () => 'Board' });
  f.view.queryController.query = { file: { path: 'a.base' } };
  assert.equal(f.plugin.boardSettings(f.view), f.plugin.settings, 'no board settings');
  const { Menu } = await import('obsidian');
  const event = { target: f.target };
  f.doc.bubbleListeners.contextmenu(event);
  const item = Menu.forEvent(event).items.find(entry => entry.title === 'Board settings');
  const dialogs = [];
  f.plugin.BoardModal = class { constructor(app, name, raw, globals, onSave) { dialogs.push({ name, raw, globals, onSave }); } open() {} };
  item.click();
  assert.deepEqual([dialogs[0].name, dialogs[0].raw, dialogs[0].globals], ['Board', undefined, f.plugin.settings]);
  const passes = f.view.passes || 0;
  dialogs[0].onSave({ dateProperty: 'deadline', fadedColumns: ['Done'] });
  assert.ok(f.view.passes > passes, 'the board is drawn again at once');
  assert.deepEqual(stored.boardPlus, { dateProperty: 'deadline', fadedColumns: ['Done'] });
  const board = f.plugin.boardSettings(f.view);
  assert.deepEqual([board.dateProperty, board.fadedColumns, board.soonDays], ['deadline', ['Done'], 4]);
  assert.equal(f.plugin.boardSettings(f.view), board, 'kept until the board or the global settings change');
  assert.equal(f.plugin.dates.rules(f.view), board.columnDates, 'column dates follow the board');
  assert.deepEqual(f.plugin.layoutOptions(f.view).hiddenIn(f.done), ['deadline']);
  f.view.updateVirtualDisplay();
  assert.deepEqual([f.column.containerEl.classList.contains('bkt-faded'), f.done.containerEl.classList.contains('bkt-faded')], [false, true]);
  stored.boardPlus = { cardLimits: { Todo: 2 } };
  dialogs[0].onSave({ dateProperty: 'due' });
  assert.deepEqual(stored.boardPlus, { dateProperty: 'due', cardLimits: { Todo: 2 } }, 'the dialog keeps the card limits');
  delete stored.boardPlus;
  dialogs[0].onSave({});
  assert.equal('boardPlus' in stored, false, 'an empty board block is removed');
});

test('the tag filter dims cards through the card decor, and turns off with its setting', async () => {
  const f = await fixture();
  f.plugin.install(f.view);
  assert.notEqual(f.plugin.tagFilter, null, 'on by default');
  f.plugin.tagFilter.dims = () => true;
  f.plugin.decor.decorateCard({ entry: f.group.entries[0], props: [], el: f.cardEl, view: f.view });
  assert.equal(f.cardEl.classList.contains('bkt-dimmed'), true);
  await f.plugin.updateSettings(s => { s.tagFilter = false; });
  assert.equal(f.plugin.tagFilter, null);
  f.plugin.decor.decorateCard({ entry: f.group.entries[0], props: [], el: f.cardEl, view: f.view });
  assert.equal(f.cardEl.classList.contains('bkt-dimmed'), false);
});

test('the date menu writes the key the note already has, whatever its case', async () => {
  const f = await wired({ dateProperty: 'due' });
  const file = f.group.entries[0].file;
  file.fm.Due = '2026-01-01';
  f.app.metadataCache.getFileCache = () => ({ frontmatter: file.fm });
  const menu = f.openMenu();
  assert.ok(menu.items.some(item => item.title === 'Set due: Clear'), 'the note has a date');
  await menu.items.find(item => item.title === 'Set due: In 1 week').click();
  await new Promise(resolve => window.setTimeout(resolve, 0));
  assert.equal('due' in file.fm, false);
  assert.match(file.fm.Due, /^\d{4}-\d{2}-\d{2}$/);
});

test('the property menu sets a value found on the board, but never the grouping property', async () => {
  const f = await wired({ menuProperties: { priority: ['urgent'], Status: [] }, colorProperty: 'priority', cardColors: { high: '#ff0000' } });
  f.files[1].fm.Priority = 'low';
  const titles = f.openMenu().items.map(item => item.title);
  assert.deepEqual(titles.slice(1), ['Set priority: urgent', 'Set priority: high', 'Set priority: low']);
  f.openMenu().items.find(item => item.title === 'Set priority: low').click();
  await settle();
  assert.equal(f.files[0].fm.priority, 'low');
  assert.ok(f.openMenu().items.some(item => item.title === 'Set priority: Clear'));
});

test('the tag filter hides cards in the layout only with its setting', async () => {
  const f = await fixture();
  assert.equal(f.plugin.layoutOptions(f.view).filtered, null);
  await f.plugin.updateSettings(s => { s.tagFilterHides = true; });
  f.plugin.tagFilter.dims = (view, file) => view === f.view && file === f.files[0];
  assert.deepEqual(f.group.entries.map(f.plugin.layoutOptions(f.view).filtered), [true, false, false]);
  await f.plugin.updateSettings(s => { s.tagFilter = false; });
  assert.equal(f.plugin.layoutOptions(f.view).filtered, null);
});

test('compact cards know which cards are stale', async () => {
  const f = await fixture({ staleCards: true, staleDays: 5, fadedColumns: ['Done'] });
  const old = { file: { stat: { mtime: Date.now() - 10 * 86400000 } } };
  const { isStale } = f.plugin.layoutOptions(f.view);
  assert.deepEqual([isStale(old, f.column), isStale(old, f.done), isStale({ file: { stat: { mtime: Date.now() } } }, f.column)], [true, false, false]);
  await f.plugin.updateSettings(s => { s.staleCards = false; });
  assert.equal(f.plugin.layoutOptions(f.view).isStale, null);
});
