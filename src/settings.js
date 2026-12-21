// Settings model. No imports: the vault migration runs this file directly with Node.
export const FEATURE_KEYS = ['compactCards', 'fitColumns', 'manualOrder', 'moveToColumn', 'collapsibleColumns', 'scrollRestore'];
export const CardClick = Object.freeze({ POPUP: 'popup', RIGHT: 'right', TAB: 'tab', NATIVE: 'native' });
export const DEFAULT_ORDER_PROPERTY = 'Position';
// Native cards use var(--size-4-2), 8 px, above and below their lines and between them.
export const NATIVE_SPACING = 8;
export const MAX_SPACING = 16;
// Obsidian's red and orange in the light theme, and light tints of them.
export const DEFAULT_LATE_COLOR = '#e93147';
export const DEFAULT_SOON_COLOR = '#ec7500';
export const DEFAULT_LATE_BACKGROUND = '#fde2e4';
export const DEFAULT_SOON_BACKGROUND = '#fdebd3';

const plain = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const propertyName = value => typeof value === 'string' ? value.trim().replace(/^note\./, '') : '';
const stringMap = (value, clean, cleanKey = key => key.trim()) => plain(value)
  ? Object.fromEntries(Object.entries(value).map(([key, item]) => [cleanKey(key), typeof item === 'string' ? clean(item) : '']).filter(([key, item]) => key && item))
  : {};
// The color picker of the settings tab reads and writes #rrggbb only.
const hexColor = (color, fallback = '') => (typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color.trim()) ? color.trim().toLowerCase() : fallback);
const spacing = (value, fallback) => (Number.isInteger(value) && value >= 0 && value <= MAX_SPACING ? value : fallback);
const nameList = items => [...new Set(items.filter(item => typeof item === 'string').map(item => item.trim()).filter(Boolean))];
const propertyList = items => [...new Set(items.filter(item => typeof item === 'string').map(propertyName).filter(Boolean))];

// Each property of the card menu with the choices it offers first; an empty list offers only the values on the board.
const menuChoices = value => (plain(value)
  ? Object.fromEntries(Object.entries(value).map(([name, choices]) => [propertyName(name), nameList((Array.isArray(choices) ? choices : []).map(item => (typeof item === 'number' ? String(item) : item)))]).filter(([name]) => name))
  : {});
// Column limits of one board: whole numbers above 0.
export const cleanLimits = value => (plain(value) ? Object.fromEntries(Object.entries(value).filter(([, limit]) => Number.isInteger(limit) && limit > 0)) : {});

// Always returns fresh objects and arrays, so callers can mutate the result.
export function normalizeSettings(raw) {
  const data = plain(raw) ? raw : {};
  const features = plain(data.features) ? data.features : {};
  const collapsed = {};
  if (plain(data.collapsed)) {
    for (const [key, groups] of Object.entries(data.collapsed)) {
      if (Array.isArray(groups) && groups.every(group => typeof group === 'string')) collapsed[key] = [...groups];
    }
  }
  const limits = {};
  if (plain(data.limits)) {
    for (const [key, columns] of Object.entries(data.limits)) {
      const valid = cleanLimits(columns);
      if (Object.keys(valid).length) limits[key] = valid;
    }
  }
  return {
    features: Object.fromEntries(FEATURE_KEYS.map(key => [key, typeof features[key] === 'boolean' ? features[key] : true])),
    // Older data has a cardPopup toggle instead; off meant Obsidian's own click.
    cardClick: Object.values(CardClick).includes(data.cardClick) ? data.cardClick : features.cardPopup === false ? CardClick.NATIVE : CardClick.POPUP,
    orderProperty: propertyName(data.orderProperty) || DEFAULT_ORDER_PROPERTY,
    autoSort: typeof data.autoSort === 'boolean' ? data.autoSort : true,
    hideLabels: data.hideLabels === true,
    // Older data has a tightCards toggle instead, for 6 px above and below the lines and 2 px between them.
    cardPadding: spacing(data.cardPadding, data.tightCards === true ? 6 : NATIVE_SPACING),
    cardGap: spacing(data.cardGap, data.tightCards === true ? 2 : NATIVE_SPACING),
    hideWhenEmpty: Array.isArray(data.hideWhenEmpty) ? propertyList(data.hideWhenEmpty) : [],
    columnDates: stringMap(data.columnDates, propertyName),
    fadedColumns: Array.isArray(data.fadedColumns) ? nameList(data.fadedColumns) : [],
    columnLimits: data.columnLimits === true,
    dateProperty: propertyName(data.dateProperty),
    dateMenu: typeof data.dateMenu === 'boolean' ? data.dateMenu : true,
    soonDays: Number.isInteger(data.soonDays) && data.soonDays >= 0 ? data.soonDays : 4,
    lateColor: hexColor(data.lateColor, DEFAULT_LATE_COLOR),
    soonColor: hexColor(data.soonColor, DEFAULT_SOON_COLOR),
    dateBackgrounds: data.dateBackgrounds === true,
    lateBackground: hexColor(data.lateBackground, DEFAULT_LATE_BACKGROUND),
    soonBackground: hexColor(data.soonBackground, DEFAULT_SOON_BACKGROUND),
    tagFilter: typeof data.tagFilter === 'boolean' ? data.tagFilter : true,
    tagFilterHides: data.tagFilterHides === true,
    menuProperties: menuChoices(data.menuProperties),
    tagColors: stringMap(data.tagColors, color => hexColor(color), tag => tag.trim().replace(/^#/, '')),
    colorProperty: propertyName(data.colorProperty),
    cardColors: stringMap(data.cardColors, color => hexColor(color)),
    checklistProgress: data.checklistProgress === true,
    staleCards: data.staleCards === true,
    staleDays: Number.isInteger(data.staleDays) && data.staleDays >= 1 ? data.staleDays : 14,
    limits,
    collapsed,
  };
}

const freeze = value => { if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); } return value; };
export const DEFAULT_SETTINGS = freeze(normalizeSettings(null));

export function parsePropertyList(text) { return propertyList(String(text ?? '').split(',')); }
export function formatPropertyList(list) { return list.join(', '); }
export function parseNameList(text) { return nameList(String(text ?? '').split(',')); }
// "key: value" pairs, split at the first colon.
export function parsePairs(text) {
  const pairs = {};
  for (const part of String(text ?? '').split(',')) {
    const index = part.indexOf(':');
    const key = part.slice(0, index).trim(), value = part.slice(index + 1).trim();
    if (index > 0 && key && value) pairs[key] = value;
  }
  return pairs;
}
export function formatPairs(pairs) { return Object.entries(pairs).map(([key, value]) => key + ': ' + value).join(', '); }
// "property: choice | choice" entries; the choices are optional.
export function parseMenuProperties(text) {
  return menuChoices(Object.fromEntries(String(text ?? '').split(',').map(part => {
    const [name, ...choices] = part.split(':');
    return [name, choices.join(':').split('|')];
  })));
}
export function formatMenuProperties(properties) {
  return Object.entries(properties).map(([name, choices]) => (choices.length ? name + ': ' + choices.join(' | ') : name)).join(', ');
}
