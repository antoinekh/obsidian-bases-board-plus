import { test } from 'vitest';
import assert from 'node:assert/strict';
import { addPropertyItems, boardValues } from '../src/property-menu.js';

function fakeMenu() {
  const items = [];
  const makeItem = () => {
    const item = { title: null, checked: false };
    item.setTitle = title => { item.title = title; return item; };
    item.setIcon = () => item; item.setSection = () => item;
    item.setChecked = checked => { item.checked = checked; return item; };
    item.onClick = fn => { item.click = fn; return item; };
    item.setSubmenu = () => (item.sub = fakeMenu());
    return item;
  };
  return { items, addItem(callback) { const item = makeItem(); callback(item); items.push(item); return this; } };
}
const file = { extension: 'md' };
const shown = menu => menu.items[0].sub.items.map(item => item.title + (item.checked ? '*' : ''));

test('board values are distinct whatever their case, sorted, and keep their type', () => {
  assert.deepEqual(boardValues([{ priority: 'low' }, { Priority: 'High' }, { priority: 'high' }, { priority: '' }, { priority: null }, {}, undefined], 'priority'),
    { values: ['High', 'low'], list: false });
  assert.deepEqual(boardValues([{ size: 10 }, { size: 2 }], 'size').values, [2, 10]);
  assert.deepEqual(boardValues([{ who: ['bob', 'ana'] }, { who: 'eve' }], 'who'), { values: ['ana', 'bob', 'eve'], list: true });
});

test('the submenu marks the current value, writes the chosen one and clears it', () => {
  const front = { Priority: 'low' }, menu = fakeMenu();
  assert.equal(addPropertyItems(menu, file, 'priority', { fronts: [front, { priority: 'high' }], current: front, extra: ['medium', 'LOW'] }, change => change(front)), true);
  assert.equal(menu.items[0].title, 'Set priority');
  assert.deepEqual(shown(menu), ['high', 'low*', 'medium', 'Clear']);
  menu.items[0].sub.items[0].click();
  assert.deepEqual(front, { Priority: 'high' });
  menu.items[0].sub.items[3].click();
  assert.deepEqual(front, {});
});

test('the set choices come first in their own order, then the other values of the board', () => {
  const front = {}, menu = fakeMenu();
  addPropertyItems(menu, file, 'priority', { fronts: [{ priority: 'High' }, { priority: 'blocked' }, { priority: 1 }], current: front, choices: ['low', 'medium', 'high', '1'] }, change => change(front));
  assert.deepEqual(shown(menu), ['low', 'medium', 'high', '1', 'blocked']);
  menu.items[0].sub.items[3].click();
  assert.deepEqual(front, { priority: 1 }, 'a number on the board stays a number');
  const empty = fakeMenu();
  assert.equal(addPropertyItems(empty, file, 'priority', { fronts: [{}], current: {}, choices: ['low'] }, () => {}), true, 'no card needs a value');
});

test('a list property gets or loses the chosen item and keeps the others', () => {
  const front = { who: ['ana', 'bob'] }, menu = fakeMenu();
  addPropertyItems(menu, file, 'who', { fronts: [front, { who: ['eve'] }], current: front }, change => change(front));
  assert.deepEqual(shown(menu), ['ana*', 'bob*', 'eve', 'Clear']);
  menu.items[0].sub.items[2].click();
  menu.items[0].sub.items[0].click();
  assert.deepEqual(front, { who: ['bob', 'eve'] });
});

test('no item for computed properties, other files, or a board without values', () => {
  const add = (target, name, fronts) => addPropertyItems(fakeMenu(), target, name, { fronts, current: {} }, () => {});
  assert.equal(add(file, 'formula.x', [{ 'formula.x': 1 }]), false);
  assert.equal(add({ extension: 'canvas' }, 'priority', [{ priority: 'high' }]), false);
  assert.equal(add(file, 'priority', [{}]), false);
});
