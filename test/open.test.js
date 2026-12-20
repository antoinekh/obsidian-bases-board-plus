import { test } from 'vitest';
import assert from 'node:assert/strict';
import { besideLeaf, leafOf, openCard } from '../src/open.js';

const boardEl = {};
function workspace({ adjacent = null } = {}) {
  const leaf = (name, pinned = false) => ({ name, getViewState: () => ({ pinned }), openFile: async file => { opened.push([name, file.path]); } });
  const opened = [];
  const board = Object.assign(leaf('board'), { view: { containerEl: { contains: el => el === boardEl } } });
  const right = adjacent && leaf('right', adjacent === 'pinned');
  return {
    opened, board,
    getLeaf: (type, direction) => leaf(direction ? type + ':' + direction : type),
    iterateAllLeaves: callback => [right, board].filter(Boolean).forEach(callback),
    getAdjacentLeafInDirection: (from, direction) => (from === board && direction === 'right' ? right : null),
    createLeafBySplit: (from, direction) => leaf('split:' + from.name + ':' + direction),
  };
}
const context = { view: { containerEl: boardEl }, entry: { file: { path: 'items/A.md' } } };

test('the board leaf is the one that holds the board', () => {
  const ws = workspace({ adjacent: 'open' });
  assert.equal(leafOf(ws, context.view), ws.board);
  assert.equal(leafOf(ws, { containerEl: {} }), null);
});

test('a pane on the right of the board is reused, unless it is pinned', () => {
  const ws = workspace({ adjacent: 'open' });
  assert.equal(besideLeaf(ws, ws.board).name, 'right');
  const pinned = workspace({ adjacent: 'pinned' });
  assert.equal(besideLeaf(pinned, pinned.board).name, 'split:board:vertical');
  const alone = workspace();
  assert.equal(besideLeaf(alone, alone.board).name, 'split:board:vertical');
  assert.equal(besideLeaf(alone, null).name, 'split:vertical');
});

test('cards open beside the board, in a new tab, or in a tab on phones', async () => {
  const ws = workspace({ adjacent: 'open' });
  const app = { workspace: ws };
  await openCard(app, context, 'right', false);
  await openCard(app, context, 'tab', false);
  await openCard(app, context, 'right', true);
  assert.deepEqual(ws.opened, [['right', 'items/A.md'], ['tab', 'items/A.md'], ['tab', 'items/A.md']]);
});
