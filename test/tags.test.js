import { test } from 'vitest';
import assert from 'node:assert/strict';
import { tagColor, colorTags } from '../src/tags.js';

const colors = { urgent: 'red', 'who/': 'blue', 'who/me': 'green', 'who/team/': 'orange' };

test('an exact tag wins, then the longest prefix, case ignored', () => {
  assert.deepEqual(['urgent', '#Urgent', 'who/me', 'who/ana', 'who/team/x', 'who', 'urgently', 'perso'].map(tag => tagColor(colors, tag)),
    ['red', 'red', 'green', 'blue', 'orange', null, null, null]);
});

test('matching tags get the color, and a tag without a rule loses it', () => {
  const line = document.createElement('div');
  for (const name of ['urgent', 'perso']) {
    const tag = document.createElement('a');
    tag.className = 'tag';
    tag.textContent = name;
    line.appendChild(tag);
  }
  const [urgent, perso] = line.querySelectorAll('a.tag');
  colorTags(line, colors);
  assert.equal(urgent.classList.contains('bkt-tag-color'), true);
  assert.equal(urgent.style.getPropertyValue('--bkt-tag'), 'red');
  assert.equal(perso.classList.contains('bkt-tag-color'), false);
  colorTags(line, {});
  assert.equal(urgent.classList.contains('bkt-tag-color'), false);
  assert.equal(urgent.style.getPropertyValue('--bkt-tag'), '');
});
