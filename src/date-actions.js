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
// A date property can hold a time too, and the date input takes only the day.
export const dateValue = value => (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : '');
// Formulas and file properties are computed, so the card menu cannot set them.
export const writableProperty = name => Boolean(name) && !/^(file|formula)\./.test(name);
export function addDateItems(menu, file, property, current, write, now = new Date(), pick = null) {
  if (!writableProperty(property) || file?.extension !== 'md') return false;
  const choices = dateChoices(now).map(choice => ({ title: choice.title, run: () => write(property, choice.date) }));
  if (pick) choices.push({ title: 'Pick a date…', run: () => pick(property, current) });
  const hasValue = current !== undefined && current !== null && current !== '';
  if (hasValue) choices.push({ title: 'Clear', run: () => write(property, null) });
  const title = 'Set ' + property;
  let submenu = null;
  menu.addItem(item => {
    item.setTitle(title).setIcon('lucide-calendar').setSection('action');
    submenu = typeof item.setSubmenu === 'function' ? item.setSubmenu() : null;
    if (submenu) for (const choice of choices) submenu.addItem(sub => sub.setTitle(choice.title).onClick(choice.run));
    else item.setTitle(title + ': ' + choices[0].title).onClick(choices[0].run);
  });
  // Menus without submenus get one entry per choice instead.
  if (!submenu) for (const choice of choices.slice(1)) {
    menu.addItem(item => item.setTitle(title + ': ' + choice.title).setIcon('lucide-calendar').setSection('action').onClick(choice.run));
  }
  return true;
}
// A date input opens the system calendar, the same picker as Obsidian's date properties.
export function createDateModal(Modal) {
  return class DateModal extends Modal {
    constructor(app, property, current, onSave, now = new Date()) { super(app); this.property = property; this.current = current; this.onSave = onSave; this.now = now; }
    onOpen() {
      this.setTitle('Set ' + this.property);
      const input = this.contentEl.createEl('input', { type: 'date', cls: 'bkt-date-input' });
      input.value = dateValue(this.current) || isoDate(this.now);
      const save = () => {
        if (input.value) this.onSave(input.value);
        this.close();
      };
      input.addEventListener('keydown', event => { if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); save(); } });
      const buttons = this.contentEl.createDiv('modal-button-container');
      buttons.createEl('button', { cls: 'mod-cta', text: 'Save' }).addEventListener('click', save);
      buttons.createEl('button', { text: 'Cancel' }).addEventListener('click', () => this.close());
      input.focus();
      // The browser refuses to open the calendar without a recent click; the input still opens it on click.
      try { input.showPicker?.(); } catch { /* opened by the user instead */ }
    }
    onClose() { this.contentEl.empty(); }
  };
}
