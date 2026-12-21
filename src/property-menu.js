import { addChoices } from './menu.js';
import { hasItem, listItems, propertyKey, setListItem, setProperty, writableProperty } from './properties.js';

const scalar = value => ['string', 'number', 'boolean'].includes(typeof value);
const distinct = values => values.filter((value, index) => scalar(value) && !hasItem(values.slice(0, index), value));
const sorted = values => distinct(values).sort((a, b) => String(a).localeCompare(String(b), undefined, { numeric: true }));
// The values that the notes of a board have for a property; list is true when a note keeps several.
export function boardValues(fronts, property) {
  const found = fronts.map(front => front?.[propertyKey(front, property)]);
  return { values: sorted(found.flatMap(listItems)), list: found.some(Array.isArray) };
}
// edit(change) runs change on the frontmatter of the note. choices come first, in their own order; extra holds values to offer that no card has yet.
export function addPropertyItems(menu, file, property, { fronts, current, choices: set = [], extra = [] }, edit) {
  if (!writableProperty(property) || file?.extension !== 'md') return false;
  const { values, list } = boardValues(fronts, property);
  const items = listItems(current?.[propertyKey(current, property)]);
  // The settings keep choices as text, so a number or checkbox value on the board keeps its type.
  const typed = set.map(choice => values.find(value => typeof value !== 'string' && hasItem([value], choice)) ?? choice);
  const choices = distinct([...typed, ...sorted([...values, ...extra])]).map(value => {
    const checked = hasItem(items, value);
    return { title: String(value), checked, run: () => edit(front => (list ? setListItem(front, property, value, !checked) : setProperty(front, property, value))) };
  });
  if (items.length) choices.push({ title: 'Clear', run: () => edit(front => setProperty(front, property, null)) });
  if (!choices.length) return false;
  addChoices(menu, 'Set ' + property, 'lucide-list-checks', choices);
  return true;
}
