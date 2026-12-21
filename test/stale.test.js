import { test } from 'vitest';
import assert from 'node:assert/strict';
import { STALE_SPACE, idleDays, markStale, reserveStaleSpace, staleFor } from '../src/stale.js';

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

test('a card is stale from the set number of days, unless it is finished', () => {
  const now = new Date(2026, 11, 20), file = days => ({ stat: { mtime: new Date(2026, 11, 20 - days).getTime() } });
  assert.deepEqual([staleFor(file(14), 14, false, now), staleFor(file(13), 14, false, now), staleFor(file(14), 14, true, now), staleFor(file(14), null, false, now), staleFor({}, 14, false, now)],
    [14, null, null, null, null]);
});

test('only the last visible line of a marked card keeps space for the mark', () => {
  const el = document.createElement('div'), props = [0, 1, 2].map(() => ({ el: document.createElement('div'), lineEl: document.createElement('div') }));
  const card = { el, props }, reserved = () => { reserveStaleSpace(card); return props.map(prop => prop.lineEl.classList.contains(STALE_SPACE)); };
  markStale(el, 20);
  assert.deepEqual(reserved(), [false, false, true]);
  Object.assign(props[2].el.style, { display: 'none' });
  assert.deepEqual(reserved(), [false, true, false]);
  markStale(el, null);
  assert.deepEqual(reserved(), [false, false, false]);
});
