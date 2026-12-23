import type { BlockId, Project } from '@rbs/plugin-api';
import { markStack } from '@rbs/program';
import type { EditorViewStore } from '../editor-view';

// An undo can take a selected block away, so only blocks still in the project count.
function listExisting(project: Project, selection: readonly BlockId[]): BlockId[] {
  return selection.filter((id) => id in project.blocks);
}

/** Every block the selection covers: each selected block and everything below and inside it. */
export function listSelectedBlocks(project: Project, selection: readonly BlockId[]): Set<BlockId> {
  const covered = new Set<BlockId>();
  for (const id of listExisting(project, selection)) markStack(project, id, covered);
  return covered;
}

/** The selected blocks that no other selected block covers. Each moves, copies and deletes with the blocks below it. */
export function listSelectedTops(project: Project, selection: readonly BlockId[]): BlockId[] {
  const existing = listExisting(project, selection);
  const coveredByOthers = new Set<BlockId>();
  for (const id of existing) {
    // What is below a covered block is covered already.
    if (coveredByOthers.has(id)) continue;
    const below = new Set<BlockId>();
    markStack(project, id, below);
    below.delete(id);
    for (const other of below) coveredByOthers.add(other);
  }
  return existing.filter((id) => !coveredByOthers.has(id));
}

/** Shift-click, or a tap in select mode: adds the block to the selection. A selected block is taken out,
 * with the blocks that were selected along with it. */
export function toggleSelected(view: EditorViewStore, project: Project, block: BlockId): void {
  const { selection } = view.getState();
  const others = selection.filter((id) => !listSelectedBlocks(project, [id]).has(block));
  const isSelected = others.length < selection.length;
  view.setState({ selection: isSelected ? others : [...selection, block] });
}

/** `Ctrl/Cmd A`: selects every stack, so every block is covered. */
export function selectAll(view: EditorViewStore, project: Project): void {
  view.setState({ selection: project.stacks.map((stack) => stack.top) });
}

/** Adds blocks to the selection, each once. */
export function addToSelection(view: EditorViewStore, blocks: readonly BlockId[]): void {
  const { selection } = view.getState();
  view.setState({ selection: [...new Set([...selection, ...blocks])] });
}
