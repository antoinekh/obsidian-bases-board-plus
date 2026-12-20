import { CardClick } from './settings.js';

export function leafOf(workspace, view) {
  let found = null;
  workspace.iterateAllLeaves(leaf => { if (!found && leaf.view?.containerEl?.contains?.(view.containerEl)) found = leaf; });
  return found;
}
// The pane already to the right of the board is reused, so clicks do not stack new panes.
export function besideLeaf(workspace, boardLeaf) {
  if (!boardLeaf) return workspace.getLeaf('split', 'vertical');
  // Not in the public API: Obsidian uses it for its own focus commands.
  const adjacent = typeof workspace.getAdjacentLeafInDirection === 'function' ? workspace.getAdjacentLeafInDirection(boardLeaf, 'right') : null;
  if (adjacent && adjacent !== boardLeaf && !adjacent.getViewState?.().pinned) return adjacent;
  return workspace.createLeafBySplit(boardLeaf, 'vertical');
}
// Phones have no split panes, so a pane on the right opens as a tab there.
export function openCard(app, context, mode, isPhone) {
  const { workspace } = app, file = context.entry.file;
  const leaf = mode === CardClick.RIGHT && !isPhone ? besideLeaf(workspace, leafOf(workspace, context.view)) : workspace.getLeaf('tab');
  return leaf.openFile(file);
}
