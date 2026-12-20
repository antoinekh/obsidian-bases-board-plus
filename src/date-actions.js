const pad = number => String(number).padStart(2, '0');
// Obsidian stores a date property as YYYY-MM-DD, in local time.
export const isoDate = date => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const plusDays = (date, days) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
export function dateChoices(now) {
  // Next Monday is never today: on a Monday it is a week later.
  const toMonday = (8 - now.getDay()) % 7 || 7;
  return [['Today', 0], ['Tomorrow', 1], ['Next Monday', toMonday], ['In 1 week', 7]].map(([title, days]) => ({ title, date: isoDate(plusDays(now, days)) }));
}
// Obsidian matches property names whatever their case, so a note that writes Due keeps its key.
export function propertyKey(front, property) {
  const lower = property.toLowerCase();
  return Object.keys(front || {}).find(key => key.toLowerCase() === lower) ?? property;
}
// Formulas and file properties are computed, so the card menu cannot set them.
export const writableProperty = name => Boolean(name) && !/^(file|formula)\./.test(name);
export function addDateItems(menu, file, property, current, write, now = new Date()) {
  if (!writableProperty(property) || file?.extension !== 'md') return false;
  const choices = dateChoices(now).map(choice => ({ title: choice.title, value: choice.date }));
  const hasValue = current !== undefined && current !== null && current !== '';
  if (hasValue) choices.push({ title: 'Clear', value: null });
  const title = 'Set ' + property;
  let submenu = null;
  menu.addItem(item => {
    item.setTitle(title).setIcon('lucide-calendar').setSection('action');
    submenu = typeof item.setSubmenu === 'function' ? item.setSubmenu() : null;
    if (submenu) for (const choice of choices) submenu.addItem(sub => sub.setTitle(choice.title).onClick(() => write(property, choice.value)));
    else item.setTitle(title + ': ' + choices[0].title).onClick(() => write(property, choices[0].value));
  });
  // Menus without submenus get one entry per choice instead.
  if (!submenu) for (const choice of choices.slice(1)) {
    menu.addItem(item => item.setTitle(title + ': ' + choice.title).setIcon('lucide-calendar').setSection('action').onClick(() => write(property, choice.value)));
  }
  return true;
}
