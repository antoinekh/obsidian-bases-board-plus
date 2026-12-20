import { test } from 'vitest';
import assert from 'node:assert/strict';
import { idleDays, markStale } from '../src/stale.js';

test('idle days count calendar days, and the mark has a spoken label', () => {
  const now = new Date(2026, 11, 20, 9);
  assert.equal(idleDays(new Date(2026, 11, 19, 23).getTime(), now), 1);
  assert.equal(idleDays(new Date(2026, 11, 20, 1).getTime(), now), 0);
  const card = document.createElement('div');
  markStale(card, 12);
  const mark = card.querySelector('.bkt-stale');
  assert.deepEqual([mark.textContent, mark.getAttribute('aria-label')], ['12 d idle', 'Not changed for 12 days']);
  markStale(card, null);
  assert.equal(card.querySelector('.bkt-stale'), null);
});
