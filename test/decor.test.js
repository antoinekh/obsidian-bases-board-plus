import { test } from 'vitest';
import assert from 'node:assert/strict';
import { BoardDecor } from '../src/decor.js';

const classList = () => {
  const names = new Set();
  return { names, remove: name => names.delete(name), contains: name => names.has(name),
    toggle: (name, force) => { if (force) names.add(name); else names.delete(name); return force; } };
};
function board(options) {
  class FakeKanbanView { updateVirtualDisplay() { this.passes = (this.passes || 0) + 1; } }
  class FakeColumn { render(group) { this.group = group; } }
  const view = Object.assign(new FakeKanbanView(), { containerEl: { isConnected: true, classList: classList() }, columns: [] });
  const column = key => Object.assign(new FakeColumn(), { view, group: { key }, containerEl: { classList: classList() } });
  view.columns.push(column('todo'), column('done'), Object.assign(new FakeColumn(), { view, group: null, containerEl: { classList: classList() } }));
  const native = { update: FakeKanbanView.prototype.updateVirtualDisplay, render: FakeColumn.prototype.render };
  const decor = new BoardDecor(options);
  decor.install(view);
  return { view, decor, native, FakeKanbanView, FakeColumn, faded: () => view.columns.map(item => item.containerEl.classList.contains('bkt-faded')) };
}

test('listed columns are faded after every pass and every render', () => {
  let fadedColumns = ['done'];
  const { view, faded } = board(() => ({ fadedColumns }));
  view.updateVirtualDisplay();
  assert.deepEqual(faded(), [false, true, false]);
  fadedColumns = ['todo'];
  view.columns[1].render({ key: 'done' });
  assert.deepEqual(faded(), [false, false, false], 'a rendered column follows the current settings');
  view.columns[0].render({ key: 'todo' });
  assert.deepEqual(faded(), [true, false, false]);
});

test('destroy restores native methods and removes the classes', () => {
  const { view, decor, native, faded, FakeKanbanView, FakeColumn } = board(() => ({ fadedColumns: ['todo', 'done'] }));
  view.updateVirtualDisplay();
  assert.notEqual(FakeColumn.prototype.render, native.render);
  decor.destroy();
  assert.deepEqual(faded(), [false, false, false]);
  assert.equal(FakeKanbanView.prototype.updateVirtualDisplay, native.update);
  assert.equal(FakeColumn.prototype.render, native.render);
});

test('refresh repaints connected boards and forgets closed ones', () => {
  const { view, decor } = board(() => ({ fadedColumns: [] }));
  view.updateVirtualDisplay();
  const passes = view.passes;
  decor.refresh();
  assert.equal(view.passes, passes + 1);
  view.containerEl.isConnected = false;
  decor.refresh();
  assert.equal(decor.views.size, 0);
});

function cardBoard(options) {
  class FakeKanbanView { updateVirtualDisplay() {} }
  class FakeColumn { render() {} }
  class FakeCard { render(entry, properties, column) { this.entry = entry; this.column = column; } }
  const prop = (name, text) => {
    const el = document.createElement('div'), lineEl = document.createElement('div');
    lineEl.textContent = text;
    el.appendChild(lineEl);
    return { prop: name, el, lineEl };
  };
  const view = Object.assign(new FakeKanbanView(), { containerEl: { isConnected: true, classList: classList() }, columns: [], unusedItems: [] });
  const values = { 'note.due': { date: new Date(2026, 11, 21) }, 'note.start': { data: '2026-12-01' } };
  const entry = { getValue: property => { if (property === 'formula.broken') throw new Error('broken'); return values[property] ?? null; } };
  const column = key => Object.assign(new FakeColumn(), { view, group: { key, entries: [] }, containerEl: { classList: classList() } });
  const todo = column('todo'), done = column('done');
  const card = Object.assign(new FakeCard(), { el: document.createElement('div'), entry, column: todo, props: [prop('file.name', 'Task'), prop('note.due', '2026-12-21'), prop('note.start', '2026-12-01'), prop('formula.broken', '')] });
  todo.items = [card];
  done.items = [];
  view.columns.push(todo, done);
  const decor = new BoardDecor(options, () => new Date(2026, 11, 20, 9));
  decor.install(view);
  const state = () => card.props.map(item => [[...item.el.classList].join(' '), item.lineEl.querySelector('.bkt-date-delay')?.textContent ?? null]);
  return { view, decor, card, todo, done, entry, values, state, FakeCard };
}
const dueOptions = (overrides = {}) => () => ({ fadedColumns: [], columnDates: {}, limits: {}, dateProperty: 'due', soonDays: 4, tagColors: {}, colorProperty: '', cardColors: {}, checklistProgress: false, ...overrides });

test('the date property gets a color class and the delay after its value', () => {
  const { view, values, card, entry, todo, state } = cardBoard(dueOptions());
  view.updateVirtualDisplay();
  assert.deepEqual(state(), [['', null], ['bkt-date-soon', 'tomorrow'], ['', null], ['', null]]);
  values['note.due'] = { date: new Date(2026, 11, 18) };
  card.render(entry, [], todo);
  assert.deepEqual(state()[1], ['bkt-date-late', '2 days ago'], 'a render updates the same delay');
  assert.equal(card.props[1].lineEl.querySelectorAll('.bkt-date-delay').length, 1);
  values['note.due'] = { date: new Date(2027, 0, 30) };
  card.render(entry, [], todo);
  assert.deepEqual(state()[1], ['', 'in 41 days'], 'a later date has the delay but no color');
});

test('text dates work, and cards in faded columns or without a value get nothing', () => {
  let options = { dateProperty: 'start' };
  const { view, card, entry, values, done, state } = cardBoard(() => dueOptions(options)());
  view.updateVirtualDisplay();
  assert.deepEqual(state()[2], ['bkt-date-late', '19 days ago']);
  options = { dateProperty: 'start', fadedColumns: ['done'] };
  card.render(entry, [], done);
  assert.deepEqual(state()[2], ['', null], 'a finished card has no deadline');
  delete values['note.start'];
  options = { dateProperty: 'start' };
  card.render(entry, [], done);
  assert.deepEqual(state()[2], ['', null]);
  options = { dateProperty: 'formula.broken' };
  card.render(entry, [], done);
  assert.deepEqual(state()[3], ['', null], 'a formula error is no date');
});

test('destroy removes the date colors and restores the card render', () => {
  const { view, decor, state, FakeCard } = cardBoard(dueOptions());
  const native = FakeCard.prototype.render;
  view.updateVirtualDisplay();
  assert.notEqual(FakeCard.prototype.render, native);
  decor.destroy();
  assert.deepEqual(state()[1], ['', null]);
  assert.equal(FakeCard.prototype.render, native);
});

test('tags on cards get their color, and destroy removes it', () => {
  const { view, decor, card } = cardBoard(dueOptions({ dateProperty: '', tagColors: { urgent: 'red' } }));
  const tag = document.createElement('a');
  tag.className = 'tag';
  tag.textContent = 'Urgent';
  card.props[0].lineEl.appendChild(tag);
  view.updateVirtualDisplay();
  assert.equal(tag.style.getPropertyValue('--bkt-tag'), 'red');
  decor.destroy();
  assert.equal(tag.classList.contains('bkt-tag-color'), false);
});

test('the card color comes from a property that the card does not show', () => {
  let options = { dateProperty: '', colorProperty: 'priority', cardColors: { High: 'red' } };
  const { view, decor, card, entry, todo, values } = cardBoard(() => dueOptions(options)());
  values['note.priority'] = { data: 'high' };
  view.updateVirtualDisplay();
  assert.equal(card.el.style.getPropertyValue('--bkt-card'), 'red');
  values['note.priority'] = { data: 'low' };
  card.render(entry, [], todo);
  assert.equal(card.el.classList.contains('bkt-card-color'), false);
  values['note.priority'] = { data: 'high' };
  options = { ...options, colorProperty: '' };
  card.render(entry, [], todo);
  assert.equal(card.el.style.getPropertyValue('--bkt-card'), '', 'no property, no color');
  options = { ...options, colorProperty: 'priority' };
  card.render(entry, [], todo);
  decor.destroy();
  assert.equal(card.el.classList.contains('bkt-card-color'), false);
});

test('the title shows the checklist count, and only a title with a count keeps space for it', () => {
  let options = { dateProperty: '', checklistProgress: true };
  const { view, decor, card, entry, todo } = cardBoard(() => dueOptions(options)());
  const listItems = [{ task: ' ' }, { task: 'x' }, {}, { task: '-' }];
  card.view = { app: { metadataCache: { getFileCache: () => ({ listItems }) } } };
  const badge = () => card.props[0].lineEl.querySelector('.bkt-progress');
  const space = () => card.props[0].lineEl.classList.contains('bkt-has-progress');
  view.updateVirtualDisplay();
  assert.equal(badge().textContent, '1/2');
  assert.equal(space(), true);
  assert.equal(badge().classList.contains('is-complete'), false);
  listItems[0].task = 'x';
  card.render(entry, [], todo);
  assert.equal(badge().textContent, '2/2');
  assert.equal(badge().classList.contains('is-complete'), true);
  card.props[0].lineEl.textContent = 'Renamed';
  card.render(entry, [], todo);
  assert.equal(badge().textContent, '2/2', 'the badge comes back after Obsidian renders the title again');
  listItems.length = 0;
  card.render(entry, [], todo);
  assert.equal(badge(), null, 'a note without tasks shows no count');
  assert.equal(space(), false, 'and keeps no space');
  options = { dateProperty: '', checklistProgress: true };
  listItems.push({ task: ' ' });
  view.updateVirtualDisplay();
  assert.equal(badge().textContent, '0/1');
  decor.destroy();
  assert.equal(badge(), null);
  assert.equal(space(), false);
});

test('in a faded column, the date the column writes is marked as the finish date', () => {
  let options = { dateProperty: 'due', fadedColumns: ['done'], columnDates: { done: 'start' } };
  const { view, card, entry, todo, done } = cardBoard(() => dueOptions(options)());
  const finish = () => card.props.map(prop => prop.el.classList.contains('bkt-finish-date'));
  view.updateVirtualDisplay();
  assert.deepEqual(finish(), [false, false, false, false], 'not in a faded column');
  card.render(entry, [], done);
  assert.deepEqual(finish(), [false, false, true, false]);
  options = { ...options, columnDates: {} };
  card.render(entry, [], done);
  assert.deepEqual(finish(), [false, false, false, false], 'no column date');
  options = { ...options, columnDates: { done: 'start' } };
  card.render(entry, [], todo);
  assert.deepEqual(finish(), [false, false, false, false]);
});

test('the date property matches whatever its case', () => {
  const { view, card } = cardBoard(dueOptions({ dateProperty: 'Due' }));
  view.updateVirtualDisplay();
  assert.equal(card.props[1].el.classList.contains('bkt-date-soon'), true);
});

test('a card idle for the idle days shows its age, except in faded columns', () => {
  let options = { dateProperty: '', staleDays: 14, fadedColumns: ['done'] };
  const { view, card, entry, done, todo } = cardBoard(() => dueOptions(options)());
  const mark = () => card.el.querySelector('.bkt-stale')?.textContent ?? null;
  entry.file = { stat: { mtime: new Date(2026, 11, 7, 18).getTime() } };
  view.updateVirtualDisplay();
  assert.equal(mark(), null, '13 days');
  entry.file.stat.mtime = new Date(2026, 11, 6, 8).getTime();
  card.render(entry, [], todo);
  assert.equal(mark(), '14 d idle');
  card.render(entry, [], done);
  assert.equal(mark(), null, 'a finished card is not stale');
  card.render(entry, [], todo);
  options = { ...options, staleDays: null };
  card.render(entry, [], todo);
  assert.equal(mark(), null, 'turned off');
  options = { ...options, staleDays: 1 };
  card.render(entry, [], todo);
  assert.equal(card.el.querySelectorAll('.bkt-stale').length, 1);
});
