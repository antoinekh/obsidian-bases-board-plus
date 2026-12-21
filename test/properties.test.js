import { test } from 'vitest';
import assert from 'node:assert/strict';
import { propertyKey, sameProperty, setListItem, setProperty } from '../src/properties.js';

test('the note keeps the case of its property key', () => {
  assert.equal(propertyKey({ Due: '2026-12-01', done: '' }, 'due'), 'Due');
  assert.equal(propertyKey({ done: '' }, 'due'), 'due', 'a new key uses the setting');
  assert.equal(propertyKey(undefined, 'due'), 'due');
  assert.equal(propertyKey({ Due: '', due: '' }, 'due'), 'due', 'an exact key wins');
});

test('a Bases property matches a name from the settings, whatever its case', () => {
  assert.equal(sameProperty('note.Due', 'due'), true);
  assert.equal(sameProperty('Due', 'note.due'), true);
  assert.equal(sameProperty('formula.due', 'due'), false);
  assert.equal(sameProperty('formula.Due', 'formula.due'), true);
});

test('a value replaces the one under the key of the note, and null removes it', () => {
  const front = { Priority: 'low' };
  setProperty(front, 'priority', 'high');
  assert.deepEqual(front, { Priority: 'high' });
  setProperty(front, 'priority', 0);
  assert.deepEqual(front, { Priority: 0 });
  setProperty(front, 'priority', null);
  assert.deepEqual(front, {});
});

test('a list gets or loses one item, and an empty list is removed', () => {
  const front = { Who: 'ana' };
  setListItem(front, 'who', 'bob', true);
  assert.deepEqual(front, { Who: ['ana', 'bob'] });
  setListItem(front, 'who', 'Bob', true);
  assert.deepEqual(front, { Who: ['ana', 'bob'] }, 'an item is not added twice');
  setListItem(front, 'who', 'ANA', false);
  setListItem(front, 'who', 'bob', false);
  assert.deepEqual(front, {});
});
