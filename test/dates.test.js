import { test } from 'vitest';
import assert from 'node:assert/strict';
import { stampDates, sourceColumn, ColumnDates } from '../src/dates.js';

const rules = { done: 'done', ongoing: 'started' };
const stamped = (front, from, to) => { stampDates(front, rules, from, to, '2026-12-20'); return front; };

test('a card entering a column gets today unless it has a date', () => {
  assert.deepEqual(stamped({ status: 'done' }, 'todo', 'done'), { status: 'done', done: '2026-12-20' });
  assert.deepEqual(stamped({ status: 'done', done: '' }, 'todo', 'done'), { status: 'done', done: '2026-12-20' });
  assert.deepEqual(stamped({ status: 'done', done: '2026-01-02' }, 'todo', 'done'), { status: 'done', done: '2026-01-02' });
});

test('a card leaving a column loses its date, and other moves keep it', () => {
  assert.deepEqual(stamped({ status: 'todo', done: '2026-01-02', started: '2026-01-01' }, 'done', 'todo'), { status: 'todo', started: '2026-01-01' });
  assert.deepEqual(stamped({ status: 'waiting', done: '2026-01-02' }, 'todo', 'waiting'), { status: 'waiting', done: '2026-01-02' });
  const shared = { done: '2026-01-02' };
  stampDates(shared, { done: 'done', archive: 'done' }, 'done', 'archive', '2026-12-20');
  assert.deepEqual(shared, { done: '2026-01-02' }, 'a column with the same property keeps the date');
});

test('the date goes to the key the note already has, whatever its case', () => {
  assert.deepEqual(stamped({ Done: '' }, 'todo', 'done'), { Done: '2026-12-20' });
  assert.deepEqual(stamped({ Done: '2026-01-02' }, 'todo', 'done'), { Done: '2026-01-02' });
  assert.deepEqual(stamped({ Done: '2026-01-02' }, 'done', 'todo'), {});
  const shared = { done: '2026-01-02' };
  stampDates(shared, { done: 'done', archive: 'Done' }, 'done', 'archive', '2026-12-20');
  assert.deepEqual(shared, { done: '2026-01-02' });
});

test('the source column is the one that holds the card', () => {
  const file = {};
  const view = { columns: [{ group: { key: 'todo', entries: [] } }, { group: { key: 'done', entries: [{ file }] } }] };
  assert.equal(sourceColumn(view, file), 'done');
  assert.equal(sourceColumn(view, {}), null);
});

// Records frontmatter writes and their undo snapshots, as native moveCardToColumn does.
function board(currentRules = rules) {
  const notes = new Map();
  const fileManager = {
    writes: [],
    async processFrontMatter(file, callback) {
      const front = notes.get(file);
      callback(front);
      this.writes.push([file.path, structuredClone(front)]);
    },
  };
  const app = { fileManager };
  class FakeKanbanView {
    async moveCardToColumn(file, key) {
      await this.app.fileManager.processFrontMatter(file, front => { this.undo = { start: { ...front } }; front.status = String(key); this.undo.end = front; });
    }
  }
  const card = (path, front) => { const file = { path }; notes.set(file, front); return file; };
  const a = card('a.md', { status: 'todo' }), b = card('b.md', { status: 'done', done: '2026-01-02' });
  const view = Object.assign(new FakeKanbanView(), { app, isGroupedByFolder: false, columns: [
    { group: { key: 'todo', entries: [{ file: a }] } }, { group: { key: 'done', entries: [{ file: b }] } }] });
  const native = FakeKanbanView.prototype.moveCardToColumn;
  const dates = new ColumnDates(() => currentRules, () => '2026-12-20');
  dates.install(view);
  return { view, dates, fileManager, notes, a, b, FakeKanbanView, native };
}
const key = name => ({ toString: () => name });

test('a move writes the date in the same write that native undo records', async () => {
  const { view, fileManager, notes, a } = board();
  await view.moveCardToColumn(a, key('done'));
  assert.deepEqual(notes.get(a), { status: 'done', done: '2026-12-20' });
  assert.equal(fileManager.writes.length, 1);
  assert.equal(view.undo.end, notes.get(a), 'undo compares the note with this object');
  assert.deepEqual(view.undo.start, { status: 'todo' });
});

test('moving out of the column clears the date, and other writes are untouched', async () => {
  const { view, fileManager, notes, a, b } = board();
  await view.moveCardToColumn(b, key('todo'));
  assert.deepEqual(notes.get(b), { status: 'todo' });
  await fileManager.processFrontMatter(a, front => { front.status = 'done'; });
  assert.deepEqual(notes.get(a), { status: 'done' }, 'a write outside a move gets no date');
});

test('two moves at the same time each get their own change', async () => {
  const { view, notes, a, b } = board();
  await Promise.all([view.moveCardToColumn(a, key('done')), view.moveCardToColumn(b, key('todo'))]);
  assert.deepEqual(notes.get(a), { status: 'done', done: '2026-12-20' });
  assert.deepEqual(notes.get(b), { status: 'todo' });
});

test('no rules and folder boards keep the native move', async () => {
  const { view, dates, notes, a } = board({});
  await view.moveCardToColumn(a, key('done'));
  assert.deepEqual(notes.get(a), { status: 'done' });
  assert.equal(dates.fileManager, undefined, 'the file manager is only hooked when a rule applies');
  const folder = board();
  folder.view.isGroupedByFolder = true;
  await folder.view.moveCardToColumn(folder.a, key('done'));
  assert.deepEqual(folder.notes.get(folder.a), { status: 'done' });
});

test('destroy restores the native move and the file manager', async () => {
  const { view, dates, fileManager, notes, a, FakeKanbanView, native } = board();
  await view.moveCardToColumn(a, key('done'));
  assert.equal(Object.hasOwn(fileManager, 'processFrontMatter'), true);
  dates.destroy();
  assert.equal(FakeKanbanView.prototype.moveCardToColumn, native);
  assert.equal(Object.hasOwn(fileManager, 'processFrontMatter'), true, 'the fake defines it on the object itself');
  notes.get(a).done = undefined;
  await view.moveCardToColumn(a, key('todo'));
  await view.moveCardToColumn(a, key('done'));
  assert.equal(notes.get(a).done, undefined);
});
