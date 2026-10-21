import type { BlockId, Position } from '@rbs/plugin-api';
import type { BlockEditor } from './block-editor';
import { copyBlocks, giveNewIds, makeAddStep, makeDeleteStep } from './block-steps';
import type { MovingBlocks } from './moving-blocks';
import { putInTrash } from './trash';

// A duplicate appears a little to the right and below the block it copies (08 §8).
const DUPLICATE_OFFSET = 20;

/** Where a block sits in the world now, from the stack layouts. */
function findBlockPosition(editor: BlockEditor, block: BlockId): Position {
  for (const stack of editor.layoutsFor(editor.source.read())) {
    const box = stack.boxes.find((candidate) => candidate.id === block);
    if (box !== undefined) return { x: stack.x + box.x, y: stack.y + box.y };
  }
  throw new Error(`Block ${block} is not drawn in any stack`);
}

/** Deletes a block (and, unless `justThis`, the blocks below it) as one edit step, into the trash (08 §8, §9). */
export function deleteBlocks(editor: BlockEditor, block: BlockId, justThis: boolean): void {
  const at = findBlockPosition(editor, block);
  const moving: MovingBlocks = { kind: 'existing', block, justThis };
  const { step, deleted } = makeDeleteStep(editor.source.read(), editor.registry, moving);
  editor.source.apply(step);
  putInTrash(editor.trash, deleted, at);
}

/** Copies a block and the blocks below it, or just the block, as a new stack beside it (08 §8). */
export function duplicateBlocks(editor: BlockEditor, block: BlockId, justThis: boolean): void {
  const project = editor.source.read();
  const copy = giveNewIds(copyBlocks(project, block, justThis), project);
  const from = findBlockPosition(editor, block);
  const at = { x: from.x + DUPLICATE_OFFSET, y: from.y + DUPLICATE_OFFSET };
  editor.source.apply(makeAddStep(project, copy, at, 'editor.steps.duplicate'));
}

/** Keeps a copy of a block and the blocks below it, for paste in this workspace. */
export function copyToClipboard(editor: BlockEditor, block: BlockId): void {
  editor.workspace.setState({ clipboard: copyBlocks(editor.source.read(), block, false) });
}

/** Pastes the copied blocks as a new stack at a world position, with new ids (05 §10). */
export function pasteClipboard(editor: BlockEditor, at: Position): void {
  const clipboard = editor.workspace.getState().clipboard;
  if (clipboard === undefined) return;
  const project = editor.source.read();
  editor.source.apply(
    makeAddStep(project, giveNewIds(clipboard, project), at, 'editor.steps.paste'),
  );
}
