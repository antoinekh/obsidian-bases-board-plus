import { test } from 'vitest';
import assert from 'node:assert/strict';
import { createColorModal } from '../src/color-modal.js';
import { addObsidianDom, FakeModal } from './dom.js';

test('the color dialog adds a name without # and its color, and needs a name', () => {
  addObsidianDom();
  const ColorModal = createColorModal(FakeModal), added = [];
  const modal = new ColorModal({}, 'Add tag color', 'urgent or who/', (name, color) => added.push([name, color]));
  modal.open();
  assert.equal(modal.title, 'Add tag color');
  const [name, color] = modal.contentEl.querySelectorAll('input');
  modal.contentEl.querySelector('button.mod-cta').click();
  assert.deepEqual(added, [], 'no name');
  assert.equal(modal.closed, undefined);
  name.value = ' #urgent ';
  color.value = '#ff0a2b';
  name.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
  assert.deepEqual(added, [['urgent', '#ff0a2b']]);
  assert.equal(modal.closed, true);
});
