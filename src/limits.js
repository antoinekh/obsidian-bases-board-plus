import { groupKey, viewKey } from './collapse.js';
import { columnLabel } from './move.js';

const OVER = 'bkt-over-limit';

// limits maps a board, as viewKey gives it, to the limit of each column.
export function limitFor(limits, view, group) {
  const key = viewKey(view);
  return key === null ? 0 : limits[key]?.[groupKey(group)] || 0;
}
// A limit of 0 removes it.
export function setLimit(limits, view, group, limit) {
  const key = viewKey(view);
  if (key === null) return;
  const columns = { ...limits[key] }, id = groupKey(group);
  if (limit > 0) columns[id] = limit; else delete columns[id];
  if (Object.keys(columns).length) limits[key] = columns; else delete limits[key];
}
export function parseLimit(text) {
  const limit = Number(String(text ?? '').trim());
  return Number.isInteger(limit) && limit > 0 ? limit : 0;
}
// The limit sits inside the native count, which Obsidian only writes when it renders the header.
export function decorateLimit(column, limit) {
  const count = column.headerEl?.querySelector?.('.bases-kanban-column-count');
  let span = count?.querySelector('.bkt-limit');
  if (!limit) span?.remove();
  else if (count) {
    if (!span) { span = count.ownerDocument.createElement('span'); span.className = 'bkt-limit'; count.appendChild(span); }
    span.textContent = '/' + limit;
  }
  column.containerEl.classList.toggle(OVER, limit > 0 && column.group.entries.length > limit);
}
export function clearLimit(column) {
  column.headerEl?.querySelector?.('.bases-kanban-column-count .bkt-limit')?.remove();
  column.containerEl?.classList.remove(OVER);
}
// The native column menu, without its card and button areas.
export function columnFromMenu(views, target) {
  if (!target?.closest || target.closest('.bases-kanban-card, .bases-kanban-column-create, .text-icon-button')) return null;
  const columnEl = target.closest('.bases-kanban-column');
  if (!columnEl) return null;
  for (const view of views) {
    const column = view.columns?.find(item => item.containerEl === columnEl);
    if (column?.group && viewKey(view) !== null) return column;
  }
  return null;
}
export function addLimitItem(menu, column, limit, openPrompt) {
  menu.addItem(item => item.setTitle(limit ? 'Change card limit' : 'Set card limit').setIcon('lucide-gauge').setSection('action')
    .onClick(() => openPrompt(column, limit)));
}

export function createLimitModal(Modal) {
  return class LimitModal extends Modal {
    constructor(app, column, limit, onSubmit) { super(app); this.column = column; this.limit = limit; this.onSubmit = onSubmit; }
    onOpen() {
      this.setTitle('Card limit for ' + columnLabel(this.column));
      const input = this.contentEl.createEl('input', { type: 'number', cls: 'bkt-limit-input', attr: { min: '1', step: '1', placeholder: 'No limit' } });
      input.value = this.limit ? String(this.limit) : '';
      const submit = () => { this.onSubmit(parseLimit(input.value)); this.close(); };
      input.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); submit(); } });
      const buttons = this.contentEl.createDiv('modal-button-container');
      buttons.createEl('button', { cls: 'mod-cta', text: 'Save' }).addEventListener('click', submit);
      buttons.createEl('button', { text: 'Cancel' }).addEventListener('click', () => this.close());
      input.focus();
    }
    onClose() { this.contentEl.empty(); }
  };
}
