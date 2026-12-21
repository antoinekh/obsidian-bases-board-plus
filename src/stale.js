import { daysUntil } from './due.js';

// Days since the note last changed, in calendar days, as the date colors count them.
export const idleDays = (mtime, now) => daysUntil(now, new Date(mtime));
// null for a card that gets no mark: a finished one, one that changed lately, or any card when staleDays is null.
export function staleFor(file, staleDays, finished, now) {
  const mtime = file?.stat?.mtime;
  if (!staleDays || finished || !Number.isFinite(mtime)) return null;
  const idle = idleDays(mtime, now);
  return idle >= staleDays ? idle : null;
}
export function markStale(cardEl, days) {
  let mark = cardEl.querySelector(':scope > .bkt-stale');
  if (days === null) { mark?.remove(); return; }
  if (!mark) { mark = cardEl.ownerDocument.createElement('span'); mark.className = 'bkt-stale'; cardEl.appendChild(mark); }
  mark.textContent = `${days} d idle`;
  mark.setAttribute('aria-label', `Not changed for ${days} days`);
}
// A line with this class keeps free space at its end for the mark.
export const STALE_SPACE = 'bkt-has-stale';
export function reserveStaleSpace(card) {
  const marked = Boolean(card.el?.querySelector?.(':scope > .bkt-stale'));
  const last = marked ? card.props.filter(prop => prop.el.style.display !== 'none').at(-1) : null;
  for (const prop of card.props) prop.lineEl?.classList.toggle(STALE_SPACE, prop === last);
}
