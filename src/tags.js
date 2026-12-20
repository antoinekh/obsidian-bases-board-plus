const CLASS = 'bkt-tag-color';

// An exact tag wins over a prefix that ends with /, and a longer prefix over a shorter one.
export function tagColor(tagColors, tag) {
  const name = tag.replace(/^#/, '').toLowerCase();
  let color = null, length = 0;
  for (const [key, value] of Object.entries(tagColors)) {
    const rule = key.toLowerCase();
    if (rule === name) return value;
    if (rule.endsWith('/') && name.startsWith(rule) && rule.length > length) { color = value; length = rule.length; }
  }
  return color;
}
// Obsidian styles a.tag from --tag-* variables, which styles.css derives from --bkt-tag.
export function colorTags(element, tagColors) {
  for (const tag of element.querySelectorAll('a.tag')) {
    const color = tagColor(tagColors, tag.textContent ?? '');
    tag.classList.toggle(CLASS, color !== null);
    if (color === null) tag.style.removeProperty('--bkt-tag'); else tag.style.setProperty('--bkt-tag', color);
  }
}
