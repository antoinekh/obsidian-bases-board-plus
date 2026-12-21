import { moment } from 'obsidian';
import { groupKey } from './collapse.js';
import { patchMethod } from './patch.js';
import { propertyKey, sameProperty } from './properties.js';

const empty = value => value == null || value === '';

// rules maps a column to a date property. Entering the column sets the date
// unless one is there; leaving it clears the date unless the new column uses the same property.
export function stampDates(front, rules, from, to, today) {
  for (const [column, property] of Object.entries(rules)) {
    const key = propertyKey(front, property);
    if (column === to) { if (empty(front[key])) front[key] = today; }
    else if (column === from && !sameProperty(rules[to] ?? '', property)) delete front[key];
  }
}
export function sourceColumn(view, file) {
  const column = (view.columns || []).find(item => item.group?.entries?.some(entry => entry.file === file));
  return column ? groupKey(column.group) : null;
}

// Native moveCardToColumn, used by drags and Move to column, records the
// frontmatter it writes for its undo. The date goes into that same write, so
// undo still finds the note as the move left it.
export class ColumnDates {
  constructor(rules = () => ({}), today = () => moment().format('YYYY-MM-DD')) {
    this.rules = rules; this.today = today; this.pending = new Map(); this.restores = [];
  }
  install(view) {
    if (this.viewPrototype) return;
    const prototype = Object.getPrototypeOf(view);
    if (typeof prototype.moveCardToColumn !== 'function') return;
    this.viewPrototype = prototype;
    this.restores.push(patchMethod(prototype, 'moveCardToColumn', this, async (manager, instance, method, args) => {
      const [file, key] = args, rules = manager.rules(instance);
      if (!Object.keys(rules).length || instance.isGroupedByFolder || !instance.app?.fileManager) return method.apply(instance, args);
      const from = sourceColumn(instance, file), to = groupKey({ key }), today = manager.today();
      const stamp = front => stampDates(front, rules, from, to, today);
      manager.hook(instance.app.fileManager);
      manager.pending.set(file, stamp);
      try { return await method.apply(instance, args); }
      finally { if (manager.pending.get(file) === stamp) manager.pending.delete(file); }
    }));
  }
  // Only the next write of a moving card is changed; every other write passes through.
  hook(fileManager) {
    if (this.fileManager) return;
    const pending = this.pending, original = fileManager.processFrontMatter, own = Object.hasOwn(fileManager, 'processFrontMatter');
    const hooked = function(file, callback, ...rest) {
      const stamp = pending.get(file);
      if (!stamp) return original.call(this, file, callback, ...rest);
      pending.delete(file);
      return original.call(this, file, front => { const result = callback(front); stamp(front); return result; }, ...rest);
    };
    fileManager.processFrontMatter = hooked;
    this.fileManager = fileManager;
    this.restores.push(() => {
      if (fileManager.processFrontMatter !== hooked) return;
      if (own) fileManager.processFrontMatter = original; else delete fileManager.processFrontMatter;
    });
  }
  destroy() {
    this.restores.reverse().forEach(restore => restore());
    this.restores = []; this.pending.clear(); this.viewPrototype = null; this.fileManager = null;
  }
}
