import { Modal, PluginSettingTab } from 'obsidian';
import { CardClick, MAX_SPACING, formatMenuProperties, formatPairs, formatPropertyList, parseMenuProperties, parseNameList, parsePairs, parsePropertyList } from './settings.js';
import { createColorModal } from './color-modal.js';

const pixels = value => `${value} px`;
const COLOR_LISTS = ['tagColors', 'cardColors'];
// A color row's key is its list and its name, as tagColors\u0000urgent.
const colorKey = key => { const index = key.indexOf('\u0000'); return index > 0 && COLOR_LISTS.includes(key.slice(0, index)) ? [key.slice(0, index), key.slice(index + 1)] : null; };

// Declarative settings (Obsidian 1.13+): Obsidian renders the tab and indexes it for settings search.
export class ToolboxSettingTab extends PluginSettingTab {
  constructor(app, plugin) { super(app, plugin); this.plugin = plugin; this.ColorModal = createColorModal(Modal); }
  // One row per name with a color picker; + adds a row and the row button deletes it.
  colorList(list, heading, emptyState, label, addName, placeholder) {
    const names = Object.keys(this.plugin.settings[list]);
    const change = async mutate => { await this.plugin.updateSettings(s => mutate(s[list])); this.update(); };
    return { type: 'list', heading, emptyState,
      items: names.map(name => ({ name: label(name), control: { type: 'color', key: list + '\u0000' + name } })),
      onDelete: index => void change(colors => { delete colors[names[index]]; }),
      addItem: { name: addName, action: () => new this.ColorModal(this.app, addName, placeholder, (name, color) => void change(colors => { colors[name] = color; })).open() } };
  }
  getSettingDefinitions() {
    const features = () => this.plugin.settings.features;
    return [
      { type: 'page', name: 'Card layout', items: [
        { name: 'Compact cards', desc: 'Wrap long titles and size each card to the properties it shows.', control: { type: 'toggle', key: 'features.compactCards' } },
        { name: 'Hide when empty', desc: 'Comma-separated properties to hide on a card when they have no value. Needs compact cards.',
          control: { type: 'text', key: 'hideWhenEmpty', placeholder: 'Reference, Due', disabled: () => !features().compactCards } },
        { name: 'Hide property labels', desc: 'Show only the values on a card, without the property names above them.', control: { type: 'toggle', key: 'hideLabels' } },
        { name: 'Card padding', desc: 'Space above and below the lines of a card. Obsidian uses 8 px.',
          control: { type: 'slider', key: 'cardPadding', min: 0, max: MAX_SPACING, step: 1, displayFormat: pixels } },
        { name: 'Line spacing', desc: 'Space between the lines of a card. Obsidian uses 8 px.',
          control: { type: 'slider', key: 'cardGap', min: 0, max: MAX_SPACING, step: 1, displayFormat: pixels } },
      ] },
      { type: 'page', name: 'Dates', displayValue: () => this.plugin.settings.dateProperty, items: [
        { name: 'Date property', desc: 'A date property to color on cards: one color for today and past dates, one for the next few days, with the delay such as in 3 days.',
          control: { type: 'text', key: 'dateProperty', placeholder: 'due' } },
        { name: 'Days ahead', desc: 'How many days ahead a date gets the near date color.',
          control: { type: 'number', key: 'soonDays', min: 0, step: 1, placeholder: '4', disabled: () => !this.plugin.settings.dateProperty } },
        { name: 'Date menu', desc: 'Add Set date to the card menu: today, tomorrow, next Monday, in 1 week, a date from a calendar, or clear. Not for formulas and file dates.',
          control: { type: 'toggle', key: 'dateMenu', disabled: () => !this.plugin.settings.dateProperty } },
        { name: 'Late date color', desc: 'The color of today and past dates.', control: { type: 'color', key: 'lateColor', disabled: () => !this.plugin.settings.dateProperty } },
        { name: 'Near date color', desc: 'The color of the dates in the days ahead.', control: { type: 'color', key: 'soonColor', disabled: () => !this.plugin.settings.dateProperty } },
        { name: 'Date backgrounds', desc: 'Show late and near dates on a colored background.', control: { type: 'toggle', key: 'dateBackgrounds', disabled: () => !this.plugin.settings.dateProperty } },
        { name: 'Late date background', desc: 'The background of today and past dates. The default is a tint of the late date color.',
          control: { type: 'color', key: 'lateBackground', disabled: () => !this.plugin.settings.dateProperty || !this.plugin.settings.dateBackgrounds } },
        { name: 'Near date background', desc: 'The background of the dates in the days ahead. The default is a tint of the near date color.',
          control: { type: 'color', key: 'soonBackground', disabled: () => !this.plugin.settings.dateProperty || !this.plugin.settings.dateBackgrounds } },
      ] },
      { type: 'page', name: 'Colors', items: [
        this.colorList('tagColors', 'Tag colors', 'No tag colors. A tag that ends with / colors every tag under it.', name => '#' + name, 'Add tag color', 'urgent or who/'),
        { name: 'Card color property', desc: 'A property whose value colors the whole card, such as priority. Set its colors under Card colors.',
          control: { type: 'text', key: 'colorProperty', placeholder: 'priority' } },
        this.colorList('cardColors', 'Card colors', 'No card colors. Add a value of the card color property.', name => name, 'Add card color', 'high'),
      ] },
      { type: 'page', name: 'Card details', items: [
        { name: 'Checklist progress', desc: 'Show how many tasks of the note are done, such as 3/5, at the end of the card title.', control: { type: 'toggle', key: 'checklistProgress' } },
        { name: 'Stale cards', desc: 'Mark a card whose note has not changed for some days, such as 12 d idle. Not in faded columns.', control: { type: 'toggle', key: 'staleCards' } },
        { name: 'Idle days', desc: 'How many days without a change make a card stale.',
          control: { type: 'number', key: 'staleDays', min: 1, step: 1, placeholder: '14', disabled: () => !this.plugin.settings.staleCards } },
      ] },
      { type: 'page', name: 'Card actions', items: [
        { name: 'Card click', desc: 'Where a click or tap on a card opens its note.', control: { type: 'dropdown', key: 'cardClick', options: {
          [CardClick.POPUP]: 'Popup over the board', [CardClick.RIGHT]: 'Pane on the right', [CardClick.TAB]: 'New tab', [CardClick.NATIVE]: 'Obsidian default' } } },
        { name: 'Move to column', desc: 'Add a Move to column item to the card menu.', control: { type: 'toggle', key: 'features.moveToColumn' } },
        { name: 'Property menu', desc: 'Comma-separated properties to set from the card menu, with the choices to offer first. The menu adds the values on the board.',
          control: { type: 'text', key: 'menuProperties', placeholder: 'priority: low | medium | high' } },
      ] },
      { type: 'page', name: 'Columns', items: [
        { name: 'Fit columns to cards', desc: 'End each column below its last card instead of filling the board height.', control: { type: 'toggle', key: 'features.fitColumns' } },
        { name: 'Collapsible columns', desc: 'Add a chevron to each column header that collapses the column into a narrow strip.', control: { type: 'toggle', key: 'features.collapsibleColumns' } },
        { name: 'Column dates', desc: 'Comma-separated column: property pairs. A card moved to the column gets today\'s date in the property, and a card moved out of it loses the date.',
          control: { type: 'text', key: 'columnDates', placeholder: 'done: done' } },
        { name: 'Faded columns', desc: 'Comma-separated columns whose cards are faded, with the title struck through.', control: { type: 'text', key: 'fadedColumns', placeholder: 'done' } },
        { name: 'Card limits', desc: 'Add Set card limit to the column menu. A column over its limit shows its count in a warning color.', control: { type: 'toggle', key: 'columnLimits' } },
      ] },
      { type: 'page', name: 'Card order', items: [
        { name: 'Manual card order', desc: 'Drag a card within a column to save the column\'s order in a number property.', control: { type: 'toggle', key: 'features.manualOrder' } },
        { name: 'Order property', desc: 'The note property that stores each card\'s place in its column.',
          control: { type: 'text', key: 'orderProperty', placeholder: 'Position',
            validate: value => (value.trim().replace(/^note\./, '') ? undefined : 'Enter a property name.'), disabled: () => !features().manualOrder } },
        { name: 'Sort boards automatically', desc: 'When you reorder a card on a board that is not sorted by the order property, sort the board by it first. This changes the sort saved in the .base file.',
          control: { type: 'toggle', key: 'autoSort', disabled: () => !features().manualOrder } },
      ] },
      { type: 'page', name: 'Board', items: [
        { name: 'Tag filter', desc: 'Show the tags of the cards above the board. Click tags to dim the cards that have none of them.', control: { type: 'toggle', key: 'tagFilter' } },
        { name: 'Hide filtered cards', desc: 'Hide the cards without the chosen tags instead of dimming them. Needs compact cards.',
          control: { type: 'toggle', key: 'tagFilterHides', disabled: () => !this.plugin.settings.tagFilter || !features().compactCards } },
        { name: 'Restore scroll position', desc: 'Return to the same scroll positions when you go back to a board.', control: { type: 'toggle', key: 'features.scrollRestore' } },
      ] },
    ];
  }
  getControlValue(key) {
    const s = this.plugin.settings;
    if (key.startsWith('features.')) return s.features[key.slice(9)];
    if (key === 'hideWhenEmpty' || key === 'fadedColumns') return formatPropertyList(s[key]);
    if (key === 'menuProperties') return formatMenuProperties(s.menuProperties);
    if (key === 'columnDates') return formatPairs(s.columnDates);
    const color = colorKey(key);
    if (color) return s[color[0]][color[1]];
    return s[key];
  }
  async setControlValue(key, value) {
    await this.plugin.updateSettings(s => {
      if (key.startsWith('features.')) s.features[key.slice(9)] = value;
      else if (key === 'hideWhenEmpty') s.hideWhenEmpty = parsePropertyList(value);
      else if (key === 'menuProperties') s.menuProperties = parseMenuProperties(value);
      else if (key === 'columnDates') s.columnDates = parsePairs(value);
      else if (colorKey(key)) { const [list, name] = colorKey(key); s[list][name] = value; }
      else if (key === 'fadedColumns') s.fadedColumns = parseNameList(value);
      else s[key] = value;
    });
    // Dependent rows (Hide when empty, Order property, Sort boards automatically) re-check disabled.
    this.refreshDomState();
  }
}
