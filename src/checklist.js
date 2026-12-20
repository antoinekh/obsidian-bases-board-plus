// A space marks an open task; any other character marks a done one.
export function checklistCount(cache) {
  const tasks = (cache?.listItems || []).filter(item => item.task !== undefined);
  return { done: tasks.filter(item => item.task !== ' ').length, total: tasks.length };
}
// A title line with this class keeps free space at its end for the count.
export const PROGRESS_SPACE = 'bkt-has-progress';
export function markProgress(lineEl, count) {
  let badge = lineEl.querySelector(':scope > .bkt-progress');
  lineEl.classList.toggle(PROGRESS_SPACE, Boolean(count?.total));
  if (!count?.total) { badge?.remove(); return; }
  if (!badge) { badge = lineEl.ownerDocument.createElement('span'); badge.className = 'bkt-progress'; }
  // Obsidian empties the line when the title changes, and the badge must stay its last child.
  if (lineEl.lastChild !== badge) lineEl.appendChild(badge);
  badge.textContent = count.done + '/' + count.total;
  badge.classList.toggle('is-complete', count.done === count.total);
}
