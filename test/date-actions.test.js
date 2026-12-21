import { test } from 'vitest';
import assert from 'node:assert/strict';
import { addDateItems, createDateModal, dateChoices, dateValue, isoDate, propertyKey, writableProperty } from '../src/date-actions.js';
import { addObsidianDom, FakeModal } from './dom.js';

function fakeMenu(withSubmenus = true) {
  const items = [];
  const makeItem = () => {
    const item = { title: null, click: null, sub: null };
    item.setTitle = title => { item.title = title; return item; };
    item.setIcon = () => item; item.setSection = () => item;
    item.onClick = fn => { item.click = fn; return item; };
    if (withSubmenus) item.setSubmenu = () => (item.sub = fakeMenu());
    return item;
  };
  return { items, addItem(callback) { const item = makeItem(); callback(item); items.push(item); return this; } };
}
const sunday = new Date(2026, 11, 20, 23, 30);
const file = { extension: 'md' };

test('choices are local dates from today, and next Monday is never today', () => {
  assert.equal(isoDate(new Date(2026, 0, 5)), '2026-01-05');
  assert.deepEqual(dateChoices(sunday), [
    { title: 'Today', date: '2026-12-20' }, { title: 'Tomorrow', date: '2026-12-21' },
    { title: 'Next Monday', date: '2026-12-21' }, { title: 'In 1 week', date: '2026-12-27' },
  ]);
  assert.equal(dateChoices(new Date(2026, 11, 21))[2].date, '2026-12-28', 'on a Monday');
  assert.equal(dateChoices(new Date(2026, 11, 31))[1].date, '2027-01-01');
});

test('a submenu offers every choice, and Clear only when the note has a date', () => {
  const writes = [], write = (property, value) => writes.push([property, value]);
  const menu = fakeMenu();
  assert.equal(addDateItems(menu, file, 'due', undefined, write, sunday), true);
  assert.equal(menu.items[0].title, 'Set due');
  assert.deepEqual(menu.items[0].sub.items.map(item => item.title), ['Today', 'Tomorrow', 'Next Monday', 'In 1 week']);
  menu.items[0].sub.items[3].click();
  const withDate = fakeMenu();
  addDateItems(withDate, file, 'due', '2026-12-01', write, sunday);
  withDate.items[0].sub.items[4].click();
  assert.deepEqual(writes, [['due', '2026-12-27'], ['due', null]]);
});

test('computed properties and other files get no date items', () => {
  for (const property of ['formula.deadline', 'file.mtime', '']) assert.equal(writableProperty(property), false, property);
  assert.equal(addDateItems(fakeMenu(), file, 'formula.deadline', undefined, () => {}), false);
  assert.equal(addDateItems(fakeMenu(), { extension: 'canvas' }, 'due', undefined, () => {}), false);
});

test('the note keeps the case of its property key', () => {
  assert.equal(propertyKey({ Due: '2026-12-01', done: '' }, 'due'), 'Due');
  assert.equal(propertyKey({ done: '' }, 'due'), 'due', 'a new key uses the setting');
  assert.equal(propertyKey(undefined, 'due'), 'due');
});

test('Pick a date comes before Clear and gets the property and its current value', () => {
  const picks = [], menu = fakeMenu();
  addDateItems(menu, file, 'due', '2026-12-01', () => {}, sunday, (property, current) => picks.push([property, current]));
  assert.deepEqual(menu.items[0].sub.items.map(item => item.title), ['Today', 'Tomorrow', 'Next Monday', 'In 1 week', 'Pick a date…', 'Clear']);
  menu.items[0].sub.items[4].click();
  assert.deepEqual(picks, [['due', '2026-12-01']]);
});

test('the calendar opens on the note date, or today, and writes only a chosen date', () => {
  addObsidianDom();
  assert.equal(dateValue('2026-12-01T10:30'), '2026-12-01');
  assert.equal(dateValue(42), '');
  const DateModal = createDateModal(FakeModal), saved = [];
  const open = current => { const modal = new DateModal({}, 'due', current, date => saved.push(date), sunday); modal.open(); return modal; };
  const withDate = open('2026-12-01T10:30');
  const input = withDate.contentEl.querySelector('input[type="date"]');
  assert.equal(withDate.title, 'Set due');
  assert.equal(input.value, '2026-12-01');
  input.value = '2027-01-15';
  input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
  assert.equal(withDate.closed, true);
  const empty = open(undefined);
  const emptyInput = empty.contentEl.querySelector('input');
  assert.equal(emptyInput.value, '2026-12-20', 'today');
  emptyInput.value = '';
  empty.contentEl.querySelector('button.mod-cta').click();
  assert.deepEqual(saved, ['2027-01-15'], 'an empty input changes nothing');
});
