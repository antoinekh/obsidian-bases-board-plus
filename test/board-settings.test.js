import { test } from 'vitest';
import assert from 'node:assert/strict';
import { BOARD_FIELDS, boardFromTexts, boardOverrides, boardTexts, createBoardModal, setBoardLimits, withBoard } from '../src/board-settings.js';
import { normalizeSettings } from '../src/settings.js';
import { addObsidianDom, FakeModal } from './dom.js';

test('a board replaces only the settings it sets, after the same checks', () => {
  assert.deepEqual(boardOverrides({ dateProperty: ' note.deadline ', fadedColumns: ['done', 'done', ''], tagColors: { x: '#ffffff' } }),
    { dateProperty: 'deadline', fadedColumns: ['done'] }, 'tag colors stay global');
  assert.deepEqual(boardOverrides({ soonDays: -1 }), {}, 'an invalid number uses the global value');
  assert.deepEqual(boardOverrides({ soonDays: 7 }), { soonDays: 7 });
  for (const raw of [null, 'due', ['due']]) assert.deepEqual(boardOverrides(raw), {});
  const settings = withBoard(normalizeSettings({ dateProperty: 'due', soonDays: 4 }), { soonDays: 2 });
  assert.deepEqual([settings.dateProperty, settings.soonDays], ['due', 2]);
});

test('texts round trip, and an empty field is not stored', () => {
  const raw = { dateProperty: 'deadline', soonDays: 2, columnDates: { done: 'done' }, fadedColumns: ['done', 'archive'], hideWhenEmpty: ['due'], menuProperties: { priority: ['low', 'high'] } };
  const texts = boardTexts(raw);
  assert.deepEqual(texts, { dateProperty: 'deadline', soonDays: '2', columnDates: 'done: done', fadedColumns: 'done, archive', colorProperty: '', hideWhenEmpty: 'due', menuProperties: 'priority: low | high' });
  assert.deepEqual(boardFromTexts(texts), raw);
  assert.deepEqual(boardFromTexts({ dateProperty: '  ', soonDays: 'soon' }), {});
});

test('the dialog shows the board values over the global ones and saves the fields', () => {
  addObsidianDom();
  const BoardModal = createBoardModal(FakeModal), saved = [];
  const modal = new BoardModal({}, 'Board', { fadedColumns: ['done'] }, normalizeSettings({ dateProperty: 'due' }), raw => saved.push(raw));
  modal.open();
  assert.equal(modal.title, 'Board settings: Board');
  const inputs = [...modal.contentEl.querySelectorAll('input')];
  assert.equal(inputs.length, BOARD_FIELDS.length);
  assert.deepEqual([inputs[0].value, inputs[0].placeholder], ['', 'Global: due']);
  assert.deepEqual([inputs[3].value, inputs[1].placeholder], ['done', 'Global: 4']);
  inputs[0].value = 'deadline';
  inputs[3].value = '';
  modal.contentEl.querySelector('button.mod-cta').click();
  assert.deepEqual(saved, [{ dateProperty: 'deadline' }]);
  assert.equal(modal.closed, true);
});

test('Enter in a field saves the dialog', () => {
  addObsidianDom();
  const BoardModal = createBoardModal(FakeModal), saved = [];
  const modal = new BoardModal({}, 'Board', null, normalizeSettings(null), raw => saved.push(raw));
  modal.open();
  const input = modal.contentEl.querySelectorAll('input')[1];
  input.value = '7';
  input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
  assert.deepEqual(saved, [{ soonDays: 7 }]);
  assert.equal(modal.closed, true);
});

test('card limits are kept in the board block, next to the other keys', () => {
  assert.deepEqual(boardOverrides({ cardLimits: { ongoing: 3, todo: 0, done: 'x' } }), { cardLimits: { ongoing: 3 } });
  assert.deepEqual(setBoardLimits({ dateProperty: 'due' }, { ongoing: 3 }), { dateProperty: 'due', cardLimits: { ongoing: 3 } });
  assert.deepEqual(setBoardLimits({ dateProperty: 'due', cardLimits: { ongoing: 3 } }, {}), { dateProperty: 'due' });
  assert.deepEqual(setBoardLimits(undefined, undefined), {});
});
