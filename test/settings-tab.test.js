import { test } from 'vitest';
import assert from 'node:assert/strict';
import { ToolboxSettingTab } from '../src/settings-tab.js';
import { normalizeSettings } from '../src/settings.js';

function setup(data = null) {
  const plugin = { settings: normalizeSettings(data), saves: 0 };
  plugin.updateSettings = async mutate => { mutate(plugin.settings); plugin.settings = normalizeSettings(plugin.settings); plugin.saves++; };
  const tab = new ToolboxSettingTab({}, plugin);
  tab.update = () => { tab.updates = (tab.updates || 0) + 1; };
  return { plugin, tab };
}
const page = (tab, name) => tab.getSettingDefinitions().find(item => item.name === name);
const leaves = definitions => definitions.flatMap(item => (item.items ? leaves(item.items) : [item]));
const items = tab => leaves(tab.getSettingDefinitions());
const colorLists = tab => page(tab, 'Colors').items.filter(item => item.type === 'list');
const control = (tab, key) => items(tab).find(item => item.control.key === key).control;

test('eight pages hold the thirty-one settings in order', () => {
  const { tab } = setup();
  const pages = tab.getSettingDefinitions();
  assert.ok(pages.every(item => item.type === 'page'));
  assert.deepEqual(pages.map(item => [item.name, leaves(item.items).map(row => [row.name, row.desc, row.control.type, row.control.key, row.control.placeholder])]), [
    ['Card layout', [
      ['Compact cards', 'Wrap long titles and size each card to the properties it shows.', 'toggle', 'features.compactCards', undefined],
      ['Hide when empty', 'Comma-separated properties to hide on a card when they have no value. Needs compact cards.', 'text', 'hideWhenEmpty', 'Reference, Due'],
      ['Hide property labels', 'Show only the values on a card, without the property names above them.', 'toggle', 'hideLabels', undefined],
      ['Card padding', 'Space above and below the lines of a card. Obsidian uses 8 px.', 'slider', 'cardPadding', undefined],
      ['Line spacing', 'Space between the lines of a card. Obsidian uses 8 px.', 'slider', 'cardGap', undefined],
    ]],
    ['Dates', [
      ['Date property', 'A date property to color on cards: one color for today and past dates, one for the next few days, with the delay such as in 3 days.', 'text', 'dateProperty', 'due'],
      ['Days ahead', 'How many days ahead a date gets the near date color.', 'number', 'soonDays', '4'],
      ['Date menu', 'Add Set date to the card menu: today, tomorrow, next Monday, in 1 week, a date from a calendar, or clear. Not for formulas and file dates.', 'toggle', 'dateMenu', undefined],
      ['Late date color', 'The color of today and past dates.', 'color', 'lateColor', undefined],
      ['Near date color', 'The color of the dates in the days ahead.', 'color', 'soonColor', undefined],
      ['Date backgrounds', 'Show late and near dates on a colored background.', 'toggle', 'dateBackgrounds', undefined],
      ['Late date background', 'The background of today and past dates. The default is a tint of the late date color.', 'color', 'lateBackground', undefined],
      ['Near date background', 'The background of the dates in the days ahead. The default is a tint of the near date color.', 'color', 'soonBackground', undefined],
    ]],
    ['Colors', [
      ['Card color property', 'A property whose value colors the whole card, such as priority. Set its colors under Card colors.', 'text', 'colorProperty', 'priority'],
    ]],
    ['Card details', [
      ['Checklist progress', 'Show how many tasks of the note are done, such as 3/5, at the end of the card title.', 'toggle', 'checklistProgress', undefined],
      ['Stale cards', 'Mark a card whose note has not changed for some days, such as 12 d idle. Not in faded columns.', 'toggle', 'staleCards', undefined],
      ['Idle days', 'How many days without a change make a card stale.', 'number', 'staleDays', '14'],
    ]],
    ['Card actions', [
      ['Card click', 'Where a click or tap on a card opens its note.', 'dropdown', 'cardClick', undefined],
      ['Move to column', 'Add a Move to column item to the card menu.', 'toggle', 'features.moveToColumn', undefined],
      ['Property menu', 'Comma-separated properties to set from the card menu, with the choices to offer first. The menu adds the values on the board.', 'text', 'menuProperties', 'priority: low | medium | high'],
    ]],
    ['Columns', [
      ['Fit columns to cards', 'End each column below its last card instead of filling the board height.', 'toggle', 'features.fitColumns', undefined],
      ['Collapsible columns', 'Add a chevron to each column header that collapses the column into a narrow strip.', 'toggle', 'features.collapsibleColumns', undefined],
      ['Column dates', 'Comma-separated column: property pairs. A card moved to the column gets today\'s date in the property, and a card moved out of it loses the date.', 'text', 'columnDates', 'done: done'],
      ['Faded columns', 'Comma-separated columns whose cards are faded, with the title struck through.', 'text', 'fadedColumns', 'done'],
      ['Card limits', 'Add Set card limit to the column menu. A column over its limit shows its count in a warning color.', 'toggle', 'columnLimits', undefined],
    ]],
    ['Card order', [
      ['Manual card order', 'Drag a card within a column to save the column\'s order in a number property.', 'toggle', 'features.manualOrder', undefined],
      ['Order property', 'The note property that stores each card\'s place in its column.', 'text', 'orderProperty', 'Position'],
      ['Sort boards automatically', 'When you reorder a card on a board that is not sorted by the order property, sort the board by it first. This changes the sort saved in the .base file.', 'toggle', 'autoSort', undefined],
    ]],
    ['Board', [
      ['Tag filter', 'Show the tags of the cards above the board. Click tags to dim the cards that have none of them.', 'toggle', 'tagFilter', undefined],
      ['Hide filtered cards', 'Hide the cards without the chosen tags instead of dimming them. Needs compact cards.', 'toggle', 'tagFilterHides', undefined],
      ['Restore scroll position', 'Return to the same scroll positions when you go back to a board.', 'toggle', 'features.scrollRestore', undefined],
    ]],
  ]);
});

test('the Colors page has the tag list, the card color property and the card list', () => {
  const { tab } = setup();
  assert.deepEqual(page(tab, 'Colors').items.map(item => item.heading ?? item.name), ['Tag colors', 'Card color property', 'Card colors']);
});

test('the Dates entry shows the date property', () => {
  const { tab, plugin } = setup();
  assert.equal(page(tab, 'Dates').displayValue(), '');
  plugin.settings.dateProperty = 'due';
  assert.equal(page(tab, 'Dates').displayValue(), 'due');
});

test('getControlValue returns the current value for every key', () => {
  const { tab, plugin } = setup({ hideWhenEmpty: ['Reference', 'Due'], orderProperty: 'Rank', autoSort: false, cardClick: 'tab', features: { moveToColumn: false } });
  assert.equal(tab.getControlValue('hideWhenEmpty'), 'Reference, Due');
  assert.equal(tab.getControlValue('orderProperty'), 'Rank');
  assert.equal(tab.getControlValue('autoSort'), false);
  assert.equal(tab.getControlValue('cardClick'), 'tab');
  assert.equal(tab.getControlValue('features.moveToColumn'), false);
  for (const item of items(tab)) {
    const key = item.control.key, value = tab.getControlValue(key);
    if (key.startsWith('features.')) assert.equal(value, plugin.settings.features[key.slice(9)], key);
    else assert.notEqual(value, undefined, key);
  }
});

test('setControlValue saves once and refreshes dependent rows', async () => {
  const { tab, plugin } = setup();
  await tab.setControlValue('features.moveToColumn', false);
  assert.equal(plugin.settings.features.moveToColumn, false);
  assert.equal(plugin.saves, 1);
  assert.equal(tab.refreshes, 1);
});

test('the spacing sliders go from 0 to 16 px', () => {
  const { tab } = setup();
  for (const key of ['cardPadding', 'cardGap']) {
    const slider = control(tab, key);
    assert.deepEqual([slider.min, slider.max, slider.step, slider.displayFormat(6)], [0, 16, 1, '6 px'], key);
    assert.equal(tab.getControlValue(key), 8, key);
  }
});

test('the card click list offers every choice', () => {
  const { tab } = setup();
  assert.deepEqual(control(tab, 'cardClick').options, { popup: 'Popup over the board', right: 'Pane on the right', tab: 'New tab', native: 'Obsidian default' });
});

test('dependent rows are disabled while their feature is off', () => {
  const { tab, plugin } = setup();
  for (const key of ['hideWhenEmpty', 'orderProperty', 'autoSort']) assert.equal(control(tab, key).disabled(), false, key);
  plugin.settings.features.compactCards = false;
  assert.equal(control(tab, 'hideWhenEmpty').disabled(), true);
  plugin.settings.features.compactCards = true;
  for (const key of ['soonDays', 'dateMenu', 'lateColor', 'soonColor', 'dateBackgrounds', 'lateBackground']) assert.equal(control(tab, key).disabled(), true, key);
  plugin.settings.dateProperty = 'due';
  assert.equal(control(tab, 'soonDays').disabled(), false);
  assert.equal(control(tab, 'dateBackgrounds').disabled(), false);
  assert.equal(control(tab, 'soonBackground').disabled(), true, 'date backgrounds off');
  plugin.settings.dateBackgrounds = true;
  assert.equal(control(tab, 'soonBackground').disabled(), false);
  plugin.settings.features.manualOrder = false;
  assert.equal(control(tab, 'orderProperty').disabled(), true);
  assert.equal(control(tab, 'autoSort').disabled(), true);
});

test('text controls store parsed values and reject an empty order property', async () => {
  const { tab, plugin } = setup();
  await tab.setControlValue('hideWhenEmpty', 'Reference, Due');
  assert.deepEqual(plugin.settings.hideWhenEmpty, ['Reference', 'Due']);
  await tab.setControlValue('menuProperties', 'priority: low | high');
  assert.deepEqual(plugin.settings.menuProperties, { priority: ['low', 'high'] });
  assert.equal(tab.getControlValue('menuProperties'), 'priority: low | high');
  await tab.setControlValue('columnDates', 'done: note.done');
  assert.deepEqual(plugin.settings.columnDates, { done: 'done' });
  assert.equal(tab.getControlValue('columnDates'), 'done: done');
  await tab.setControlValue('fadedColumns', 'done, archive');
  assert.deepEqual(plugin.settings.fadedColumns, ['done', 'archive']);
  assert.equal(tab.getControlValue('fadedColumns'), 'done, archive');
  const validate = control(tab, 'orderProperty').validate;
  assert.ok(validate(''));
  assert.ok(validate('note.'));
  assert.equal(validate(' Rank '), undefined);
  await tab.setControlValue('orderProperty', 'Rank');
  assert.equal(plugin.settings.orderProperty, 'Rank');
});

test('each color has its own row with a color picker, and changes it in place', async () => {
  const { tab, plugin } = setup({ tagColors: { urgent: '#ff0a2b', 'who/': '#008080' }, cardColors: { high: '#e03131' } });
  const [tags, cards] = colorLists(tab);
  assert.deepEqual(tags.items.map(item => [item.name, item.control.type, tab.getControlValue(item.control.key)]), [['#urgent', 'color', '#ff0a2b'], ['#who/', 'color', '#008080']]);
  assert.deepEqual(cards.items.map(item => [item.name, tab.getControlValue(item.control.key)]), [['high', '#e03131']]);
  await tab.setControlValue(tags.items[1].control.key, '#00a0a0');
  assert.deepEqual(plugin.settings.tagColors, { urgent: '#ff0a2b', 'who/': '#00a0a0' });
});

test('a color row is deleted by its button, and + adds a row from the dialog', async () => {
  const { tab, plugin } = setup({ tagColors: { urgent: '#ff0a2b', perso: '#e64696' } });
  const settled = () => new Promise(resolve => window.setTimeout(resolve, 0));
  colorLists(tab)[0].onDelete(0);
  await settled();
  assert.deepEqual(plugin.settings.tagColors, { perso: '#e64696' });
  assert.equal(tab.updates, 1, 'the list is drawn again');
  const opened = [];
  tab.ColorModal = class { constructor(app, title, placeholder, onSubmit) { opened.push({ title, placeholder, onSubmit }); } open() {} };
  colorLists(tab)[1].addItem.action();
  assert.deepEqual([opened[0].title, opened[0].placeholder], ['Add card color', 'high']);
  opened[0].onSubmit('high', '#e03131');
  await settled();
  assert.deepEqual(plugin.settings.cardColors, { high: '#e03131' });
  assert.equal(tab.updates, 2);
});

test('the tab is declarative and does not implement display()', () => {
  assert.equal(Object.hasOwn(ToolboxSettingTab.prototype, 'display'), false);
});
