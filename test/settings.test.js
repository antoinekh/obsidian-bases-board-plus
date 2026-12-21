import { test } from 'vitest';
import assert from 'node:assert/strict';
import { FEATURE_KEYS, DEFAULT_SETTINGS, normalizeSettings, parsePropertyList, formatPropertyList, parseNameList, parsePairs, formatPairs, formatMenuProperties, parseMenuProperties } from '../src/settings.js';

const defaults = () => ({
  features: { compactCards: true, fitColumns: true, manualOrder: true, moveToColumn: true, collapsibleColumns: true, scrollRestore: true },
  cardClick: 'popup', orderProperty: 'Position', autoSort: true, hideLabels: false, cardPadding: 8, cardGap: 8, hideWhenEmpty: [], columnDates: {}, fadedColumns: [], columnLimits: false, limits: {}, dateProperty: '', dateMenu: true, soonDays: 4, lateColor: '#e93147', soonColor: '#ec7500', dateBackgrounds: false, lateBackground: '#fde2e4', soonBackground: '#fdebd3', tagFilter: true, tagFilterHides: false, menuProperties: {}, tagColors: {}, colorProperty: '', cardColors: {}, checklistProgress: false, staleCards: false, staleDays: 14, collapsed: {},
});

test('missing or empty data gets the documented defaults', () => {
  assert.deepEqual(normalizeSettings(null), defaults());
  assert.deepEqual(normalizeSettings(undefined), defaults());
  assert.deepEqual(normalizeSettings({}), defaults());
  assert.deepEqual(normalizeSettings([]), defaults());
  assert.deepEqual(normalizeSettings('x'), defaults());
  assert.deepEqual(DEFAULT_SETTINGS, defaults());
  assert.deepEqual(FEATURE_KEYS, Object.keys(defaults().features));
});

test('the card popup toggle becomes a card click choice', () => {
  assert.equal(normalizeSettings({ features: { cardPopup: true } }).cardClick, 'popup');
  assert.equal(normalizeSettings({ features: { cardPopup: false } }).cardClick, 'native');
  assert.equal(normalizeSettings({ features: { cardPopup: false }, cardClick: 'tab' }).cardClick, 'tab');
  assert.equal('cardPopup' in normalizeSettings({ features: { cardPopup: false } }).features, false);
});

test('normalizing builds fresh objects every time', () => {
  const a = normalizeSettings(null), b = normalizeSettings(null);
  assert.notEqual(a.features, b.features);
  assert.notEqual(a.hideWhenEmpty, b.hideWhenEmpty);
  assert.notEqual(a.collapsed, b.collapsed);
  assert.ok(Object.isFrozen(DEFAULT_SETTINGS));
});

test('legacy data with only collapsed keeps it and gets default features', () => {
  const settings = normalizeSettings({ collapsed: { 'a.base\u0000V': ['done'] } });
  assert.deepEqual(settings.collapsed, { 'a.base\u0000V': ['done'] });
  assert.deepEqual(settings.features, defaults().features);
});

test('invalid types fall back to defaults', () => {
  assert.equal(normalizeSettings({ features: { moveToColumn: 'no' } }).features.moveToColumn, true);
  assert.equal(normalizeSettings({ features: { moveToColumn: false } }).features.moveToColumn, false);
  assert.equal(normalizeSettings({ cardClick: 'sideways' }).cardClick, 'popup');
  assert.equal(normalizeSettings({ cardClick: 'right' }).cardClick, 'right');
  assert.equal(normalizeSettings({ orderProperty: '  note.Rank ' }).orderProperty, 'Rank');
  assert.equal(normalizeSettings({ orderProperty: '' }).orderProperty, 'Position');
  assert.equal(normalizeSettings({ orderProperty: 'note.' }).orderProperty, 'Position');
  assert.equal(normalizeSettings({ orderProperty: 4 }).orderProperty, 'Position');
  assert.equal(normalizeSettings({ autoSort: 'off' }).autoSort, true);
  assert.equal(normalizeSettings({ autoSort: false }).autoSort, false);
  assert.equal(normalizeSettings({ hideLabels: 'yes' }).hideLabels, false);
  assert.equal(normalizeSettings({ hideLabels: true }).hideLabels, true);
  const spacing = data => { const s = normalizeSettings(data); return [s.cardPadding, s.cardGap]; };
  assert.deepEqual(spacing({ cardPadding: 0, cardGap: 16 }), [0, 16]);
  assert.deepEqual(spacing({ cardPadding: 17, cardGap: 2.5 }), [8, 8], 'out of range');
  assert.deepEqual(spacing({ tightCards: true }), [6, 2], 'the old tight cards toggle');
  assert.deepEqual(spacing({ tightCards: true, cardPadding: 4 }), [4, 2]);
  assert.deepEqual(normalizeSettings({ hideWhenEmpty: 'Reference' }).hideWhenEmpty, []);
  assert.deepEqual(normalizeSettings({ collapsed: [] }).collapsed, {});
});

test('hideWhenEmpty keeps trimmed unique strings without the note. prefix', () => {
  assert.deepEqual(normalizeSettings({ hideWhenEmpty: ['Reference', ' note.Due ', '', 'Reference', 3] }).hideWhenEmpty, ['Reference', 'Due']);
});

test('collapsed drops entries that are not arrays of strings', () => {
  assert.deepEqual(normalizeSettings({ collapsed: { k: ['a', 1], ok: ['b'], bad: 'c' } }).collapsed, { ok: ['b'] });
});

test('unknown keys are dropped', () => {
  const settings = normalizeSettings({ extra: 1, features: { compactCards: false, other: true } });
  assert.equal('extra' in settings, false);
  assert.equal('other' in settings.features, false);
  assert.equal(settings.features.compactCards, false);
});

test('property lists parse from and format to comma-separated text', () => {
  assert.deepEqual(parsePropertyList(' Reference, ,note.Due '), ['Reference', 'Due']);
  assert.deepEqual(parsePropertyList(''), []);
  assert.equal(formatPropertyList(['Reference', 'Due']), 'Reference, Due');
  assert.equal(formatPropertyList([]), '');
});

test('column dates keep string pairs with a clean property name', () => {
  assert.deepEqual(normalizeSettings({ columnDates: { ' done ': ' note.done ', ongoing: 3, '': 'x', waiting: ' ' } }).columnDates, { done: 'done' });
  assert.deepEqual(normalizeSettings({ columnDates: ['done'] }).columnDates, {});
});

test('pairs parse from and format to comma-separated key: value text', () => {
  assert.deepEqual(parsePairs(' done: done , ongoing:started, broken, :x, y:, a: b: c'), { done: 'done', ongoing: 'started', a: 'b: c' });
  assert.deepEqual(parsePairs(''), {});
  assert.equal(formatPairs({ done: 'done', ongoing: 'started' }), 'done: done, ongoing: started');
});

test('faded columns keep trimmed unique names, note. included', () => {
  assert.deepEqual(normalizeSettings({ fadedColumns: [' done ', 'done', '', 4, 'note.x'] }).fadedColumns, ['done', 'note.x']);
  assert.deepEqual(normalizeSettings({ fadedColumns: 'done' }).fadedColumns, []);
  assert.deepEqual(parseNameList('done, , archive'), ['done', 'archive']);
});

test('card limits keep positive whole numbers for each board', () => {
  const settings = normalizeSettings({ columnLimits: 'yes', limits: { 'a.base\u0000V': { ongoing: 6, todo: 0, done: 2.5, waiting: '3' }, 'b.base\u0000V': { x: -1 }, bad: [] } });
  assert.equal(settings.columnLimits, false);
  assert.deepEqual(settings.limits, { 'a.base\u0000V': { ongoing: 6 } });
  assert.equal(normalizeSettings({ columnLimits: true }).columnLimits, true);
});

test('date colors keep a clean property and a whole number of days', () => {
  assert.equal(normalizeSettings({ dateProperty: ' note.due ' }).dateProperty, 'due');
  assert.equal(normalizeSettings({ dateProperty: 'formula.next' }).dateProperty, 'formula.next');
  assert.deepEqual([0, 7, -1, 2.5, '3'].map(soonDays => normalizeSettings({ soonDays }).soonDays), [0, 7, 4, 4, 4]);
});

test('tag colors drop the # of a tag and keep #rrggbb colors only', () => {
  assert.deepEqual(normalizeSettings({ tagColors: { ' #urgent ': ' #FF0A2B ', 'who/': '#3a7bd5', '#': '#000000', perso: 'red', x: '#abc', y: 3 } }).tagColors, { urgent: '#ff0a2b', 'who/': '#3a7bd5' });
});

test('card colors keep a clean property and value: color pairs', () => {
  const settings = normalizeSettings({ colorProperty: ' note.priority ', cardColors: { ' high ': ' #E03131 ', low: 'gray', medium: 2 } });
  assert.equal(settings.colorProperty, 'priority');
  assert.deepEqual(settings.cardColors, { high: '#e03131' });
});

test('date colors keep a #rrggbb color and fall back to Obsidian red and orange', () => {
  const colors = data => { const s = normalizeSettings(data); return [s.lateColor, s.soonColor]; };
  assert.deepEqual(colors({ lateColor: ' #FF0000 ', soonColor: '#00aa00' }), ['#ff0000', '#00aa00']);
  assert.deepEqual(colors({ lateColor: 'red', soonColor: 3 }), ['#e93147', '#ec7500']);
});

test('date backgrounds are off by default and keep #rrggbb colors', () => {
  const s = normalizeSettings({ dateBackgrounds: true, lateBackground: '#FFEEEE', soonBackground: 'yellow' });
  assert.deepEqual([s.dateBackgrounds, s.lateBackground, s.soonBackground], [true, '#ffeeee', '#fdebd3']);
  assert.equal(normalizeSettings({ dateBackgrounds: 'yes' }).dateBackgrounds, false);
});

test('stale cards are off by default, after 14 idle days', () => {
  assert.deepEqual([normalizeSettings({ staleCards: true, staleDays: 3 }).staleDays, normalizeSettings({ staleDays: 0 }).staleDays, normalizeSettings({ staleDays: 2.5 }).staleDays], [3, 14, 14]);
});

test('the property menu keeps the choices of each property, and its text round trips', () => {
  const text = 'priority: low | medium | high, tags';
  assert.deepEqual(parseMenuProperties(' note.priority : low | medium|high | low, tags ,'), { priority: ['low', 'medium', 'high'], tags: [] });
  assert.equal(formatMenuProperties(parseMenuProperties(text)), text);
  assert.deepEqual(normalizeSettings({ menuProperties: { size: [1, 2, null], tags: 'x' } }).menuProperties, { size: ['1', '2'], tags: [] });
  assert.deepEqual(normalizeSettings({ menuProperties: ['priority'] }).menuProperties, {});
});
