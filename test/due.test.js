import { test } from 'vitest';
import assert from 'node:assert/strict';
import { dateOf, daysUntil, delayText, dueState } from '../src/due.js';

test('a date comes from a date value or from YYYY-MM-DD text', () => {
  const date = new Date(2026, 11, 24);
  assert.equal(dateOf({ date }), date);
  assert.deepEqual(dateOf({ data: '2026-12-24' }), date);
  assert.deepEqual(dateOf({ data: '2026-12-24T18:30' }), date);
  for (const value of [null, {}, { data: 'soon' }, { data: 20261224 }]) assert.equal(dateOf(value), null);
});

test('days count calendar days in local time', () => {
  const now = new Date(2026, 11, 20, 23, 30);
  assert.equal(daysUntil(new Date(2026, 11, 20, 0, 5), now), 0);
  assert.equal(daysUntil(new Date(2026, 11, 21, 0, 1), now), 1);
  assert.equal(daysUntil(new Date(2026, 11, 17), now), -3);
  assert.equal(daysUntil(new Date(2027, 3, 1), new Date(2027, 2, 20)), 12, 'across a daylight saving change');
});

test('the delay reads like the vault formula', () => {
  assert.deepEqual([0, 1, -1, 3, -4].map(delayText), ['today', 'tomorrow', 'yesterday', 'in 3 days', '4 days ago']);
});

test('today and past dates are late, the next days are soon', () => {
  assert.deepEqual([-2, 0, 1, 4, 5].map(days => dueState(days, 4)), ['late', 'late', 'soon', 'soon', 'later']);
  assert.equal(dueState(1, 0), 'later');
});
