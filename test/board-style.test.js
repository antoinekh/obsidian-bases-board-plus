import { test } from 'vitest';
import assert from 'node:assert/strict';
import { applyBoardStyle, boardStyle } from '../src/board-style.js';
import { normalizeSettings } from '../src/settings.js';

test('a default date background is left to the style sheet, and a chosen one is set', () => {
  const el = document.createElement('div'), background = () => el.style.getPropertyValue('--bkt-date-late-background');
  applyBoardStyle(el, boardStyle(normalizeSettings({ lateBackground: '#ffeeee' })), true);
  assert.equal(background(), '#ffeeee');
  applyBoardStyle(el, boardStyle(normalizeSettings(null)), true);
  assert.equal(background(), '');
});
