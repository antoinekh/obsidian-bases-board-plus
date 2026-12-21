import { getAllTags } from 'obsidian';
import { setTagColor, tagColor } from './tags.js';

const BAR = 'bkt-tag-filter';
export const DIMMED = 'bkt-dimmed';
const NO_COLORS = Object.freeze({});
// Lowercase and without #, so chips match tags whatever their case.
export function noteTags(cache) {
  return [...new Set((cache ? getAllTags(cache) || [] : []).map(tag => tag.replace(/^#/, '').toLowerCase()))];
}
// The tags of the board's cards, the most used first.
export function boardTags(files, tagsOf) {
  const counts = new Map();
  for (const file of files) for (const tag of tagsOf(file)) counts.set(tag, (counts.get(tag) || 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([tag]) => tag);
}
// A row of tag chips above a board; chosen tags dim the cards that have none of them.
// The choice stays in memory for the Bases pane: it is a quick look, not a saved filter.
export class TagFilter {
  constructor(cacheOf, colors = () => NO_COLORS) { this.cacheOf = cacheOf; this.colors = colors; this.boards = new WeakMap(); this.bars = new Set(); }
  tagsOf(file) { return noteTags(this.cacheOf(file)); }
  dims(view, file) {
    const selected = view?.scrollEl ? this.boards.get(view.scrollEl)?.selected : null;
    return Boolean(selected?.size) && !this.tagsOf(file).some(tag => selected.has(tag));
  }
  // The row goes before the Bases view, like the native search row, so the board shrinks instead of scrolling.
  render(view) {
    const scrollEl = view.scrollEl, parent = scrollEl?.parentElement;
    if (!parent) return;
    let board = this.boards.get(scrollEl);
    if (!board) {
      board = { selected: new Set(), data: null, colors: null, tags: [], bar: scrollEl.ownerDocument.createElement('div') };
      board.bar.className = BAR;
      this.boards.set(scrollEl, board);
      this.bars.add(board.bar);
    }
    if (board.bar.nextElementSibling !== scrollEl) parent.insertBefore(board.bar, scrollEl);
    // Passes also run on scroll, so the chips are built again only when the cards or the colors change.
    if (board.data === view.data && board.colors === this.colors()) return;
    board.data = view.data; board.colors = this.colors();
    const files = (view.columns || []).flatMap(column => column.group?.entries || []).map(entry => entry.file);
    board.tags = boardTags(files, file => this.tagsOf(file));
    const gone = [...board.selected].filter(tag => !board.tags.includes(tag));
    for (const tag of gone) board.selected.delete(tag);
    this.draw(view, board);
    // The cards were already laid out with the old choice in this pass.
    if (gone.length) view.updateVirtualDisplay();
  }
  draw(view, board) {
    const doc = board.bar.ownerDocument;
    const chip = (text, onClick) => {
      const button = doc.createElement('button');
      button.className = 'bkt-chip';
      button.textContent = text;
      button.addEventListener('click', () => { onClick(); this.draw(view, board); view.updateVirtualDisplay(); });
      board.bar.appendChild(button);
      return button;
    };
    board.bar.replaceChildren();
    board.bar.hidden = board.tags.length === 0;
    for (const tag of board.tags) {
      const button = chip('#' + tag, () => { if (!board.selected.delete(tag)) board.selected.add(tag); });
      button.classList.toggle('is-active', board.selected.has(tag));
      button.setAttribute('aria-pressed', String(board.selected.has(tag)));
      setTagColor(button, tagColor(board.colors || {}, tag));
    }
    if (board.selected.size) chip('Clear', () => board.selected.clear()).classList.add('mod-clear');
  }
  destroy() {
    for (const bar of this.bars) bar.remove();
    this.bars.clear();
    this.boards = new WeakMap();
  }
}
