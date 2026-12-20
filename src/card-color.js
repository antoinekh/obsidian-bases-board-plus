const CLASS = 'bkt-card-color';

const text = item => (item == null ? '' : typeof item.data === 'string' || typeof item.data === 'number' ? String(item.data) : String(item));

// A list value, such as a multitext property, takes the color of its first item that has one.
export function valueColor(value, colors) {
  if (value == null || value.data == null) return null;
  const byName = new Map(Object.entries(colors).map(([name, color]) => [name.toLowerCase(), color]));
  for (const item of Array.isArray(value.data) ? value.data : [value]) {
    const color = byName.get(text(item).trim().toLowerCase());
    if (color) return color;
  }
  return null;
}
// Obsidian styles a card from --bases-kanban-card-* variables, which styles.css derives from --bkt-card.
export function colorCard(el, color) {
  el.classList.toggle(CLASS, color !== null);
  if (color === null) el.style.removeProperty('--bkt-card'); else el.style.setProperty('--bkt-card', color);
}
