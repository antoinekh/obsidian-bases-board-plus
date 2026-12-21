import { groupKey } from './collapse.js';
import { patchMethod } from './patch.js';
import { clearLimit, decorateLimit, limitFor } from './limits.js';
import { DueState, dateOf, daysUntil, delayText, dueState } from './due.js';
import { colorTags } from './tags.js';
import { colorCard, valueColor } from './card-color.js';
import { checklistCount, markProgress } from './checklist.js';
import { DIMMED } from './tag-filter.js';
import { sameProperty } from './properties.js';
import { markStale, reserveStaleSpace, staleFor } from './stale.js';

const FADED = 'bkt-faded';
const FINISH_DATE = 'bkt-finish-date';
const DATE_CLASSES = { [DueState.LATE]: 'bkt-date-late', [DueState.SOON]: 'bkt-date-soon' };

export function decorOptions(settings) {
  return { fadedColumns: settings.fadedColumns, columnDates: settings.columnDates, columnLimits: settings.columnLimits, limits: settings.columnLimits ? settings.limits : {},
    cardLimits: settings.columnLimits ? settings.cardLimits : undefined,
    dateProperty: settings.dateProperty, soonDays: settings.soonDays, tagColors: settings.tagColors,
    colorProperty: settings.colorProperty, cardColors: settings.colorProperty ? settings.cardColors : {},
    checklistProgress: settings.checklistProgress, staleDays: settings.staleCards ? settings.staleDays : null };
}
// Settings keep note properties without their note. prefix, as the Bases property list shows them.
const propertyId = name => (/^(file|formula|note)\./.test(name) ? name : 'note.' + name);
// A formula with an error throws instead of returning a value.
function valueOf(entry, property) {
  try { return entry.getValue(property); } catch { return null; }
}
// days is null for a property that gets no date color.
function markDate(prop, days, soonDays) {
  prop.el.classList.remove(...Object.values(DATE_CLASSES));
  let delay = prop.lineEl?.querySelector(':scope > .bkt-date-delay');
  if (days === null) { delay?.remove(); return; }
  const state = dueState(days, soonDays);
  if (DATE_CLASSES[state]) prop.el.classList.add(DATE_CLASSES[state]);
  if (!prop.lineEl) return;
  // Obsidian only renders the value again when it changes, so the delay is updated in place.
  if (!delay) { delay = prop.lineEl.ownerDocument.createElement('span'); delay.className = 'bkt-date-delay'; prop.lineEl.appendChild(delay); }
  delay.textContent = delayText(days);
}

// Styles native columns. options() is read on every pass, so settings changes
// only need a repaint, not a rebuild.
export class BoardDecor {
  constructor(options = () => ({ fadedColumns: [], columnDates: {}, limits: {}, dateProperty: '', soonDays: 4, tagColors: {}, colorProperty: '', cardColors: {}, checklistProgress: false }), now = () => new Date()) {
    this.options = options; this.now = now; this.restores = []; this.views = new Set();
  }
  install(view) {
    // Known before its first pass, so a settings change repaints a board that has not drawn yet.
    if (view.containerEl) this.views.add(view);
    if (this.viewPrototype) return;
    const prototype = Object.getPrototypeOf(view);
    if (typeof prototype.updateVirtualDisplay !== 'function') return;
    this.viewPrototype = prototype;
    this.restores.push(patchMethod(prototype, 'updateVirtualDisplay', this, (manager, instance, method, args) => {
      const result = method.apply(instance, args);
      manager.views.add(instance);
      manager.options(instance).onPass?.(instance);
      manager.installColumns(instance);
      manager.installCards(instance);
      for (const column of instance.columns || []) {
        manager.decorateColumn(column);
        column.items?.forEach(card => manager.decorateCard(card));
      }
      return result;
    }));
  }
  // Native render rebuilds a column when its data changes, between two passes.
  installColumns(view) {
    if (this.columnPrototype || !view.columns?.length) return;
    const prototype = Object.getPrototypeOf(view.columns[0]);
    if (typeof prototype.render !== 'function') return;
    this.columnPrototype = prototype;
    this.restores.push(patchMethod(prototype, 'render', this, (manager, column, method, args) => {
      const result = method.apply(column, args);
      manager.decorateColumn(column);
      return result;
    }));
  }
  // Cards are rendered again as they scroll into view, and reused for other notes.
  installCards(view) {
    if (this.cardPrototype) return;
    const card = (view.columns || []).flatMap(column => column.items || [])[0] || view.unusedItems?.[0];
    const prototype = card && Object.getPrototypeOf(card);
    if (typeof prototype?.render !== 'function') return;
    this.cardPrototype = prototype;
    this.restores.push(patchMethod(prototype, 'render', this, (manager, item, method, args) => {
      const result = method.apply(item, args);
      manager.decorateCard(item);
      return result;
    }));
  }
  decorateCard(card) {
    if (!card.entry || !card.props) return;
    const { dateProperty, soonDays, fadedColumns, columnDates, tagColors, colorProperty, cardColors, checklistProgress, staleDays, dimmed } = this.options(card.view);
    card.el?.classList.toggle(DIMMED, Boolean(dimmed?.(card)));
    // The property does not have to be shown on the card.
    if (card.el) colorCard(card.el, colorProperty ? valueColor(valueOf(card.entry, propertyId(colorProperty)), cardColors) : null);
    // A card in a faded column is finished, so its date is no longer a deadline.
    const column = card.column?.group ? groupKey(card.column.group) : null;
    const finished = column !== null && fadedColumns.includes(column);
    // The date this column writes on a card that enters it is when the card was finished.
    const finishDate = finished ? columnDates[column] : null;
    if (card.el) markStale(card.el, staleFor(card.entry.file, staleDays, finished, this.now()));
    reserveStaleSpace(card);
    for (const prop of card.props) {
      prop.el.classList.toggle(FINISH_DATE, Boolean(finishDate) && sameProperty(prop.prop, finishDate));
      const dated = dateProperty && !finished && sameProperty(prop.prop, dateProperty);
      const date = dated ? dateOf(valueOf(card.entry, prop.prop)) : null;
      markDate(prop, date ? daysUntil(date, this.now()) : null, soonDays);
      if (prop.lineEl) colorTags(prop.lineEl, tagColors);
    }
    const title = card.props[0]?.lineEl;
    if (title) markProgress(title, checklistProgress ? checklistCount(card.view?.app?.metadataCache?.getFileCache(card.entry.file)) : null);
  }
  decorateColumn(column) {
    if (!column.group || !column.containerEl) return;
    const options = this.options(column.view);
    column.containerEl.classList.toggle(FADED, options.fadedColumns.includes(groupKey(column.group)));
    decorateLimit(column, limitFor(options, column.view, column.group));
  }
  refresh() {
    for (const view of this.views) {
      if (!view.containerEl.isConnected) this.views.delete(view);
      else view.updateVirtualDisplay();
    }
  }
  destroy() {
    this.restores.reverse().forEach(restore => restore());
    for (const view of this.views) {
      for (const column of view.columns || []) { column.containerEl?.classList.remove(FADED); clearLimit(column); }
      for (const card of [...(view.columns || []).flatMap(column => column.items || []), ...(view.unusedItems || [])]) {
        if (card.el) { colorCard(card.el, null); card.el.classList.remove(DIMMED); markStale(card.el, null); }
        if (card.props) reserveStaleSpace(card);
        if (card.props?.[0]?.lineEl) markProgress(card.props[0].lineEl, null);
        card.props?.forEach(prop => { prop.el.classList.remove(FINISH_DATE); markDate(prop, null); if (prop.lineEl) colorTags(prop.lineEl, {}); });
      }
    }
    this.views.clear();
  }
}
