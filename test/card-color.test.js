import { test } from 'vitest';
import assert from 'node:assert/strict';
import { valueColor, colorCard } from '../src/card-color.js';

const colors = { High: 'red', low: 'gray', '2': 'blue' };

test('a value takes the color of its name, case and spaces ignored', () => {
  assert.equal(valueColor({ data: ' high ' }, colors), 'red');
  assert.equal(valueColor({ data: 2 }, colors), 'blue');
  assert.equal(valueColor({ data: 'medium' }, colors), null);
  assert.equal(valueColor({ data: null }, colors), null);
  assert.equal(valueColor(null, colors), null);
});

test('a list takes the color of its first item that has one', () => {
  assert.equal(valueColor({ data: [{ data: 'medium' }, { data: 'low' }, { data: 'high' }] }, colors), 'gray');
  assert.equal(valueColor({ data: [] }, colors), null);
});

test('a card gets the color and loses it', () => {
  const el = document.createElement('div');
  colorCard(el, 'red');
  assert.equal(el.classList.contains('bkt-card-color'), true);
  assert.equal(el.style.getPropertyValue('--bkt-card'), 'red');
  colorCard(el, null);
  assert.equal(el.classList.contains('bkt-card-color'), false);
  assert.equal(el.style.getPropertyValue('--bkt-card'), '');
});
