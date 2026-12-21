const bare = name => name.replace(/^note\./, '').toLowerCase();
const same = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();

// Obsidian matches property names whatever their case, so a note that writes Due keeps its key.
export function propertyKey(front, property) {
  if (front && Object.hasOwn(front, property)) return property;
  return Object.keys(front || {}).find(key => same(key, property)) ?? property;
}
// Bases names a note property note.due, and the settings keep it as due.
export const sameProperty = (a, b) => bare(a) === bare(b);
// Formulas and file properties are computed, so the card menu cannot set them.
export const writableProperty = name => Boolean(name) && !/^(file|formula)\./.test(name);
