const bare = name => name.replace(/^note\./, '').toLowerCase();
const same = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
const empty = value => value === undefined || value === null || value === '';

// Obsidian matches property names whatever their case, so a note that writes Due keeps its key.
export function propertyKey(front, property) {
  if (front && Object.hasOwn(front, property)) return property;
  return Object.keys(front || {}).find(key => same(key, property)) ?? property;
}
// Bases names a note property note.due, and the settings keep it as due.
export const sameProperty = (a, b) => bare(a) === bare(b);
// Formulas and file properties are computed, so the card menu cannot set them.
export const writableProperty = name => Boolean(name) && !/^(file|formula)\./.test(name);
export function setProperty(front, property, value) {
  const key = propertyKey(front, property);
  if (empty(value)) delete front[key]; else front[key] = value;
}
export const listItems = value => (Array.isArray(value) ? value : [value]).filter(item => !empty(item));
export const hasItem = (items, value) => items.some(item => same(item, value));
export function setListItem(front, property, item, present) {
  const others = listItems(front[propertyKey(front, property)]);
  const items = present ? (hasItem(others, item) ? others : [...others, item]) : others.filter(other => !same(other, item));
  setProperty(front, property, items.length ? items : null);
}
