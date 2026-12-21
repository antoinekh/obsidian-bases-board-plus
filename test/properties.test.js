import { test } from 'vitest';
import assert from 'node:assert/strict';
import { propertyKey, sameProperty } from '../src/properties.js';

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
