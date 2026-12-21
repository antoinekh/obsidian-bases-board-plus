import { test } from 'vitest';
import assert from 'node:assert/strict';
import { TagFilter, boardTags, noteTags } from '../src/tag-filter.js';

const caches = {
  a: { frontmatter: { tags: ['Urgent', 'who/ana'] } },
  b: { frontmatter: { tags: ['perso'] }, tags: [{ tag: '#urgent' }] },
  c: { frontmatter: {} },
};
function board() {
  const doc = document.implementation.createHTMLDocument('');
  const parent = doc.createElement('div'), header = doc.createElement('div'), scrollEl = doc.createElement('div');
  scrollEl.className = 'bases-view';
  parent.append(header, scrollEl);
  doc.body.appendChild(parent);
  const entries = ['a', 'b', 'c'].map(path => ({ file: { path } }));
  const view = { scrollEl, data: {}, columns: [{ group: { entries: entries.slice(0, 2) } }, { group: { entries: entries.slice(2) } }, { group: null }],
    updateVirtualDisplay() { this.passes = (this.passes || 0) + 1; } };
  return { view, parent, scrollEl, entries };
}
const chips = bar => [...bar.querySelectorAll('button')].map(button => button.textContent + (button.classList.contains('is-active') ? '*' : ''));

test('note tags are lowercase without #, and the board lists the most used first', () => {
  assert.deepEqual(noteTags(caches.a), ['urgent', 'who/ana']);
  assert.deepEqual(noteTags(null), []);
  assert.deepEqual(boardTags(['a', 'b', 'c'], path => noteTags(caches[path])), ['urgent', 'perso', 'who/ana']);
});

test('chips sit before the Bases view, and a chosen tag dims the cards without it', () => {
  const { view, parent, scrollEl, entries } = board();
  const filter = new TagFilter(file => caches[file.path], () => ({ urgent: '#ff0000' }));
  filter.render(view);
  const bar = scrollEl.previousElementSibling;
  assert.equal(bar.className, 'bkt-tag-filter');
  assert.deepEqual(chips(bar), ['#urgent', '#perso', '#who/ana']);
  assert.equal(bar.querySelector('button').style.getPropertyValue('--bkt-tag'), '#ff0000', 'a tag color colors its chip');
  assert.deepEqual([...bar.querySelectorAll('button')].map(button => button.classList.contains('bkt-tag-color')), [true, false, false], 'a chip shares the color rule of the card tags');
  assert.equal(filter.dims(view, entries[2].file), false, 'nothing chosen');
  bar.querySelectorAll('button')[1].click();
  assert.equal(view.passes, 1, 'the board is drawn again');
  assert.deepEqual(chips(bar), ['#urgent', '#perso*', '#who/ana', 'Clear']);
  assert.deepEqual([...bar.querySelectorAll('button')].slice(0, 3).map(button => button.getAttribute('aria-pressed')), ['false', 'true', 'false']);
  assert.deepEqual(entries.map(entry => filter.dims(view, entry.file)), [true, false, true]);
  bar.querySelectorAll('button')[0].click();
  assert.deepEqual(entries.map(entry => filter.dims(view, entry.file)), [false, false, true], 'any chosen tag keeps a card bright');
  [...bar.querySelectorAll('button')].at(-1).click();
  assert.deepEqual(chips(bar), ['#urgent', '#perso', '#who/ana']);
  filter.render(view);
  assert.equal(parent.querySelectorAll('.bkt-tag-filter').length, 1, 'one row per pane');
  filter.destroy();
  assert.equal(parent.querySelectorAll('.bkt-tag-filter').length, 0);
});

test('the chips change only with the cards, and a tag that left the board is no longer chosen', () => {
  const { view, scrollEl } = board();
  const filter = new TagFilter(file => caches[file.path]);
  filter.render(view);
  const bar = scrollEl.previousElementSibling;
  bar.querySelector('button').click();
  const first = bar.querySelector('button');
  filter.render(view);
  assert.equal(bar.querySelector('button'), first, 'a pass on scroll keeps the chips');
  view.columns = [{ group: { entries: [{ file: { path: 'c' } }] } }];
  view.data = {};
  filter.render(view);
  assert.equal(bar.hidden, true, 'no tags on the board');
  assert.equal(filter.dims(view, { path: 'c' }), false);
});

test('when a chosen tag leaves the board, the board is drawn again without its filter', () => {
  const { view, scrollEl } = board();
  const filter = new TagFilter(file => caches[file.path]);
  filter.render(view);
  scrollEl.previousElementSibling.querySelector('button').click();
  const passes = view.passes;
  view.columns = [{ group: { entries: [{ file: { path: 'c' } }] } }];
  view.data = {};
  filter.render(view);
  assert.equal(view.passes, passes + 1);
});
