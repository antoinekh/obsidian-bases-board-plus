import { test } from 'vitest';
import assert from 'node:assert/strict';
import { checklistCount, markProgress } from '../src/checklist.js';

test('x is done, a cancelled task is not counted, and any other mark is open', () => {
  assert.deepEqual(checklistCount({ listItems: [{ task: ' ' }, { task: 'x' }, { task: 'X' }, { task: '/' }, { task: '-' }, {}, { task: undefined }] }), { done: 2, total: 4 });
  assert.deepEqual(checklistCount({ listItems: [{ task: '-' }] }), { done: 0, total: 0 });
  assert.deepEqual(checklistCount({}), { done: 0, total: 0 });
  assert.deepEqual(checklistCount(null), { done: 0, total: 0 });
});

test('the badge stays the last child of the title line', () => {
  const line = document.createElement('div');
  line.textContent = 'Title';
  markProgress(line, { done: 1, total: 2 });
  line.appendChild(document.createElement('span'));
  markProgress(line, { done: 2, total: 2 });
  assert.equal(line.lastChild.className, 'bkt-progress is-complete');
  assert.equal(line.querySelectorAll('.bkt-progress').length, 1);
  markProgress(line, { done: 0, total: 0 });
  assert.equal(line.querySelector('.bkt-progress'), null);
});
