import { daysUntil } from './due.js';

// Days since the note last changed, in calendar days, as the date colors count them.
export const idleDays = (mtime, now) => daysUntil(now, new Date(mtime));
export function markStale(cardEl, days) {
  let mark = cardEl.querySelector(':scope > .bkt-stale');
  if (days === null) { mark?.remove(); return; }
  if (!mark) { mark = cardEl.ownerDocument.createElement('span'); mark.className = 'bkt-stale'; cardEl.appendChild(mark); }
  mark.textContent = `${days} d idle`;
  mark.setAttribute('aria-label', `Not changed for ${days} days`);
}
