import { groupKey } from './collapse.js';
import { addChoices } from './menu.js';

// Native Kanban builds a card's context menu through the workspace file menu.
// On mobile the same menu opens when a long press ends without moving. This
// adds "Move to" with the board's other columns and moves the card through
// native moveCardToColumn, which handles properties, folders and undo.
export function cardContext(views, target) {
  const cardEl = target?.closest?.('.bases-kanban-card');
  if (!cardEl) return null;
  for (const view of views) {
    for (const column of view.columns || []) {
      const item = column.items?.find(card => card.el === cardEl);
      if (item?.entry && column.group) return { view, column, entry: item.entry };
    }
  }
  return null;
}
export const boardFiles = view => (view.columns || []).flatMap(column => column.group?.entries || []).map(entry => entry.file);
export function columnLabel(column) {
  const heading = column.headerEl?.querySelector?.('.bases-group-heading')?.textContent?.trim();
  return heading || groupKey(column.group) || 'No value';
}
export function moveTargets(context) {
  const { view, column, entry } = context;
  if (typeof view.moveCardToColumn !== 'function' || !view.canMoveCard?.(entry.file)) return [];
  const current = groupKey(column.group);
  return (view.columns || []).filter(item => item.group && groupKey(item.group) !== current)
    .map(item => ({ label: columnLabel(item), key: item.group.key }));
}
export function addMoveItems(menu, context, onError) {
  const targets = moveTargets(context);
  if (!targets.length) return false;
  const { view, entry } = context;
  const choices = targets.map(target => ({ title: target.label,
    run: () => view.moveCardToColumn(entry.file, target.key).catch(error => onError(error, view, entry.file)) }));
  addChoices(menu, 'Move to column', 'lucide-arrow-right-left', choices, choice => 'Move to ' + choice.title);
  return true;
}
