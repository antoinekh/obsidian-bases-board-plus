import { test } from 'vitest';
import assert from 'node:assert/strict';
import { limitFor, withLimit, parseLimit, decorateLimit, clearLimit, columnFromMenu, addLimitItem, createLimitModal } from '../src/limits.js';
import { renameKeys } from '../src/collapse.js';
import { addObsidianDom, FakeModal } from './dom.js';

const view = (path = 'a.base') => ({ queryController: { query: { file: { path } } }, config: { getViewName: () => 'Board' } });
const KEY = 'a.base\u0000Board';

test('limits come from the board, then from older plugin data', () => {
  const group = { key: 'ongoing' }, limits = { [KEY]: { ongoing: 6 } };
  assert.equal(limitFor({ limits }, view(), group), 6);
  assert.equal(limitFor({ limits }, view('b.base'), group), 0);
  assert.equal(limitFor({ limits, cardLimits: { ongoing: 2 } }, view(), group), 2);
  assert.equal(limitFor({ limits, cardLimits: {} }, view(), group), 0, 'the board has no limit');
  assert.equal(limitFor({}, {}, group), 0);
});

test('a limit of 0 removes it, and the other columns keep theirs', () => {
  const limits = { ongoing: 6 };
  assert.deepEqual(withLimit(limits, { key: 'todo' }, 10), { ongoing: 6, todo: 10 });
  assert.deepEqual(withLimit(limits, { key: 'ongoing' }, 0), {});
  assert.deepEqual(limits, { ongoing: 6 });
});

test('a limit is a positive whole number, anything else is no limit', () => {
  assert.deepEqual(['6', ' 12 ', '', '0', '-2', '2.5', 'six', null].map(parseLimit), [6, 12, 0, 0, 0, 0, 0, 0]);
});

test('renamed Base files keep their limits', () => {
  const limits = { [KEY]: { ongoing: 6 }, 'other.base\u0000Board': { todo: 1 } };
  assert.equal(renameKeys(limits, 'a.base', 'b.base'), true);
  assert.deepEqual(limits, { 'b.base\u0000Board': { ongoing: 6 }, 'other.base\u0000Board': { todo: 1 } });
  assert.equal(renameKeys(limits, 'missing.base', 'x.base'), false);
});

function column(count) {
  const columnEl = document.createElement('div');
  columnEl.className = 'bases-kanban-column';
  const add = (parent, tag, cls, text = '') => { const el = document.createElement(tag); el.className = cls; el.textContent = text; parent.appendChild(el); return el; };
  const header = add(columnEl, 'div', 'bases-kanban-column-header');
  add(header, 'div', 'bases-group-heading', 'ongoing');
  add(header, 'span', 'bases-kanban-column-count', String(count));
  add(columnEl, 'div', 'bases-kanban-card');
  return { containerEl: columnEl, headerEl: columnEl.firstElementChild, group: { key: 'ongoing', entries: Array.from({ length: count }, () => ({})) } };
}

test('the header shows the count against the limit, in a warning color past it', () => {
  const item = column(7), count = item.headerEl.querySelector('.bases-kanban-column-count');
  decorateLimit(item, 6);
  assert.equal(count.textContent, '7/6');
  assert.equal(item.containerEl.classList.contains('bkt-over-limit'), true);
  decorateLimit(item, 7);
  assert.equal(count.textContent, '7/7', 'the same span is reused');
  assert.equal(item.containerEl.classList.contains('bkt-over-limit'), false, 'a full column is not over its limit');
  decorateLimit(item, 0);
  assert.equal(count.textContent, '7');
  decorateLimit(item, 3);
  clearLimit(item);
  assert.equal(count.textContent, '7');
  assert.equal(item.containerEl.classList.contains('bkt-over-limit'), false);
});

test('the column menu target is a column of a known board, outside its cards', () => {
  const item = column(1), board = Object.assign(view(), { columns: [item] });
  assert.equal(columnFromMenu([board], item.headerEl.firstElementChild), item);
  assert.equal(columnFromMenu([board], item.containerEl.querySelector('.bases-kanban-card')), null);
  assert.equal(columnFromMenu([{ columns: [item] }], item.headerEl), null, 'a board without a key');
  assert.equal(columnFromMenu([board], document.createElement('div')), null);
});

test('the menu item says whether a limit is set, and opens the prompt', () => {
  const titles = [], opened = [];
  const menu = { addItem(callback) {
    const item = { setTitle(title) { titles.push(title); return item; }, setIcon() { return item; }, setSection() { return item; }, onClick(fn) { item.click = fn; return item; } };
    callback(item);
    item.click();
  } };
  addLimitItem(menu, 'todo', 0, (target, limit) => opened.push([target, limit]));
  addLimitItem(menu, 'ongoing', 6, (target, limit) => opened.push([target, limit]));
  assert.deepEqual(titles, ['Set card limit', 'Change card limit']);
  assert.deepEqual(opened, [['todo', 0], ['ongoing', 6]]);
});

test('the prompt saves the typed limit on Enter or Save, and an empty value removes it', () => {
  addObsidianDom();
  const LimitModal = createLimitModal(FakeModal), saved = [];
  const modal = new LimitModal({}, { headerEl: null, group: { key: 'ongoing' } }, 6, value => saved.push(value));
  modal.open();
  assert.equal(modal.title, 'Card limit for ongoing');
  const input = modal.contentEl.querySelector('input');
  assert.equal(input.value, '6');
  input.value = '4';
  input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
  assert.deepEqual(saved, [4]);
  assert.equal(modal.closed, true);
  const again = new LimitModal({}, { headerEl: null, group: { key: 'ongoing' } }, 4, value => saved.push(value));
  again.open();
  again.contentEl.querySelector('input').value = '';
  again.contentEl.querySelector('button.mod-cta').click();
  assert.deepEqual(saved, [4, 0]);
});

