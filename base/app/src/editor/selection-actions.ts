import type { BlockId, Position } from '@rbs/plugin-api';
import { duplicatePlace, findBlockPosition, makeTrashItem, putOnClipboard } from './block-actions';
import type { BlockEditor } from './block-editor';
import { makeDeleteManyStep, makeGroupMoveStep } from './block-steps';
import { putInTrash } from './trash';

// Each selected block keeps the place it is drawn at, so a paste keeps the selection's layout (08 §8).
function copySelectionText(editor: BlockEditor, tops: readonly BlockId[]): string {
  const project = editor.source.read();
  const stacks = tops.map((top) => ({ top, ...findBlockPosition(editor, top) }));
  return editor.fragments.copy({ ...project, stacks }, tops);
}

/** Deletes every selected block with the blocks below it as one edit step. Each goes into the trash on its own (08 §8, §9). */
export function deleteSelection(editor: BlockEditor, tops: readonly BlockId[]): void {
  const project = editor.source.read();
  const items = tops.map((top) => makeTrashItem(editor, project, top));
  editor.source.apply(makeDeleteManyStep(project, editor.registry, tops));
  for (const item of items) putInTrash(editor.trash, item);
  editor.view.setState({ selection: [] });
}

/** Copies the selected blocks to the clipboard as one fragment (08 §8). */
export async function copySelection(editor: BlockEditor, tops: readonly BlockId[]): Promise<void> {
  await putOnClipboard(editor, copySelectionText(editor, tops));
}

/** Copies the selected blocks, then deletes them as one edit step (08 §8). */
export function cutSelection(editor: BlockEditor, tops: readonly BlockId[]): void {
  void copySelection(editor, tops);
  deleteSelection(editor, tops);
}

/** Copies the selected blocks a little to the right and below as one edit step. The copies become the selection (08 §8). */
export async function duplicateSelection(
  editor: BlockEditor,
  tops: readonly BlockId[],
): Promise<void> {
  const [first] = tops;
  if (first === undefined) return;
  const at = duplicatePlace(findBlockPosition(editor, first));
  const step = await editor.fragments.paste(
    copySelectionText(editor, tops),
    at,
    'editor.steps.duplicate',
  );
  if (step === undefined) return;
  editor.source.apply(step);
  editor.view.setState({ selection: step.focus });
}

/** Moves the selected blocks by `moved` world px, keeping their layout, as one edit step (08 §8). */
export function moveSelection(
  editor: BlockEditor,
  tops: readonly BlockId[],
  moved: Position,
): void {
  const by = { x: Math.round(moved.x), y: Math.round(moved.y) };
  if (by.x === 0 && by.y === 0) return;
  const moves = tops.map((top) => {
    const from = findBlockPosition(editor, top);
    return { top, to: { x: from.x + by.x, y: from.y + by.y } };
  });
  editor.source.apply(makeGroupMoveStep(editor.source.read(), editor.registry, moves));
}
