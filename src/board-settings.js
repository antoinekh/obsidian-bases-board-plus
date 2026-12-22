import { cleanLimits, formatMenuProperties, formatPairs, formatPropertyList, normalizeSettings, parseMenuProperties, parseNameList, parsePairs, parsePropertyList } from './settings.js';

// The view's block in the .base file, so the settings follow the board through renames, copies and sync.
export const BOARD_KEY = 'boardPlus';
const text = value => String(value ?? '').trim();
export const BOARD_FIELDS = [
  { key: 'dateProperty', name: 'Date property', desc: 'The date property to color.', format: text, parse: text },
  { key: 'soonDays', name: 'Days ahead', desc: 'How many days ahead a date gets the near date color.', format: text, parse: value => (text(value) === '' ? '' : Number(value)) },
  { key: 'columnDates', name: 'Column dates', desc: 'Column: property pairs, such as done: done.', format: formatPairs, parse: parsePairs },
  { key: 'fadedColumns', name: 'Faded columns', desc: 'Columns whose cards are faded.', format: formatPropertyList, parse: parseNameList },
  { key: 'colorProperty', name: 'Card color property', desc: 'The property whose value colors the card.', format: text, parse: text },
  { key: 'hideWhenEmpty', name: 'Hide when empty', desc: 'Properties to hide on a card when they have no value.', format: formatPropertyList, parse: parsePropertyList },
  { key: 'menuProperties', name: 'Property menu', desc: 'Properties to set from the card menu, such as priority: low | high.', format: formatMenuProperties, parse: parseMenuProperties },
];
const plain = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
// Only the keys a board sets replace the global settings, after the same checks.
export function boardOverrides(raw) {
  if (!plain(raw)) return {};
  const clean = normalizeSettings(raw);
  const overrides = Object.fromEntries(BOARD_FIELDS.filter(field => Object.hasOwn(raw, field.key) && (field.key !== 'soonDays' || clean.soonDays === raw.soonDays))
    .map(field => [field.key, clean[field.key]]));
  return plain(raw.cardLimits) ? { ...overrides, cardLimits: cleanLimits(raw.cardLimits) } : overrides;
}
// Limits are set from the column menu, so the dialog has no field for them.
export function setBoardLimits(raw, limits) {
  const { cardLimits: _, ...rest } = plain(raw) ? raw : {};
  return Object.keys(limits ?? {}).length ? { ...rest, cardLimits: limits } : rest;
}
export const withBoard = (settings, raw) => ({ ...settings, ...boardOverrides(raw) });
export function boardTexts(raw) {
  const overrides = boardOverrides(raw);
  return Object.fromEntries(BOARD_FIELDS.map(field => [field.key, Object.hasOwn(overrides, field.key) ? field.format(overrides[field.key]) : '']));
}
// An empty field uses the global setting, so it is not stored.
export function boardFromTexts(texts) {
  const raw = {};
  for (const field of BOARD_FIELDS) if (text(texts[field.key]) !== '') raw[field.key] = field.parse(texts[field.key]);
  return boardOverrides(raw);
}
export function addBoardItem(menu, openDialog) {
  menu.addItem(item => item.setTitle('Board settings').setIcon('lucide-settings-2').setSection('action').onClick(openDialog));
}
export function createBoardModal(Modal) {
  return class BoardModal extends Modal {
    constructor(app, name, raw, globals, onSave) { super(app); this.name = name; this.raw = raw; this.globals = globals; this.onSave = onSave; }
    onOpen() {
      this.setTitle('Board settings: ' + this.name);
      const texts = boardTexts(this.raw);
      const inputs = {};
      const save = () => {
        this.onSave(boardFromTexts(Object.fromEntries(Object.entries(inputs).map(([key, input]) => [key, input.value]))));
        this.close();
      };
      for (const field of BOARD_FIELDS) {
        const row = this.contentEl.createDiv('setting-item');
        const info = row.createDiv('setting-item-info');
        info.createDiv({ cls: 'setting-item-name', text: field.name });
        info.createDiv({ cls: 'setting-item-description', text: field.desc });
        const global = field.format(this.globals[field.key]);
        const input = row.createDiv('setting-item-control').createEl('input', { type: 'text', attr: { placeholder: global ? 'Global: ' + global : 'Global: empty' } });
        input.value = texts[field.key];
        input.addEventListener('keydown', event => { if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); save(); } });
        inputs[field.key] = input;
      }
      const buttons = this.contentEl.createDiv('modal-button-container');
      buttons.createEl('button', { cls: 'mod-cta', text: 'Save' }).addEventListener('click', save);
      buttons.createEl('button', { text: 'Cancel' }).addEventListener('click', () => this.close());
      inputs[BOARD_FIELDS[0].key].focus();
    }
    onClose() { this.contentEl.empty(); }
  };
}
