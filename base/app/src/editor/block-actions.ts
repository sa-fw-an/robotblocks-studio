import type { BlockId, Position, Project } from '@rbs/plugin-api';
import { markStack } from '@rbs/program';
import type { Spot } from '../spots';
import type { BlockEditor } from './block-editor';
import { makeDeleteStep } from './block-steps';
import { makeMoveStep } from './move-step';
import { withoutBlocksBelow } from './moving-blocks';
import { putInTrash } from './trash';
import type { TrashItem } from './trash';

// A duplicate appears a little to the right and below the block it copies.
const DUPLICATE_OFFSET = 20;
// A block taken out of its stack sits this far to the right of that stack.
const TAKE_OUT_GAP = 40;

/** Where a block sits in the world now, from the stack layouts. */
export function findBlockPosition(editor: BlockEditor, block: BlockId): Position {
  for (const stack of editor.layoutsFor(editor.source.read())) {
    const box = stack.boxes.find((candidate) => candidate.id === block);
    if (box !== undefined) return { x: stack.x + box.x, y: stack.y + box.y };
  }
  throw new Error(`Block ${block} is not drawn in any stack`);
}

/** Where a duplicate of blocks that sit at `from` goes. */
export function duplicatePlace(from: Position): Position {
  return { x: from.x + DUPLICATE_OFFSET, y: from.y + DUPLICATE_OFFSET };
}

/** What the trash keeps of a block about to be deleted: it with everything below and inside it in `deleted`. */
export function makeTrashItem(editor: BlockEditor, deleted: Project, block: BlockId): TrashItem {
  const ids = new Set<BlockId>();
  markStack(deleted, block, ids);
  return {
    text: editor.fragments.copy(deleted, [block]),
    top: block,
    blockName: deleted.blocks[block]?.name ?? '',
    count: ids.size,
    at: findBlockPosition(editor, block),
    deletedAt: Date.now(),
  };
}

/** Deletes a block (and, unless `justThis`, the blocks below it) as one edit step, into the trash. */
export function deleteBlocks(editor: BlockEditor, block: BlockId, justThis: boolean): void {
  const project = editor.source.read();
  const item = makeTrashItem(
    editor,
    justThis ? withoutBlocksBelow(project, block) : project,
    block,
  );
  editor.source.apply(makeDeleteStep(project, { kind: 'existing', block, justThis }));
  putInTrash(editor.trash, item);
}

/** Copies a block and the blocks below it, or just the block, as a new stack beside it. Gives back the copy's top block. */
export async function duplicateBlocks(
  editor: BlockEditor,
  block: BlockId,
  justThis: boolean,
): Promise<BlockId | undefined> {
  const project = editor.source.read();
  const copied = justThis ? withoutBlocksBelow(project, block) : project;
  const step = await editor.fragments.paste(
    editor.fragments.copy(copied, [block]),
    duplicatePlace(findBlockPosition(editor, block)),
    'editor.steps.duplicate',
  );
  if (step === undefined) return undefined;
  editor.source.apply(step);
  return step.focus[0];
}

/** Keeps fragment text on the system clipboard, so it pastes in other tabs too. */
export async function putOnClipboard(editor: BlockEditor, text: string): Promise<void> {
  editor.workspace.setState({ clipboard: text });
  // When the browser blocks the system clipboard, the in-app copy just made is used instead.
  await navigator.clipboard.writeText(text).catch(() => undefined);
}

/** Copies a block and the blocks below it to the clipboard. */
export async function copyToClipboard(editor: BlockEditor, block: BlockId): Promise<void> {
  await putOnClipboard(editor, editor.fragments.copy(editor.source.read(), [block]));
}

// The system clipboard first, so a copy from another tab pastes; the in-app copy when it is blocked or holds no blocks.
async function readClipboard(editor: BlockEditor): Promise<string[]> {
  const inApp = editor.workspace.getState().clipboard;
  const system = await navigator.clipboard.readText().catch(() => undefined);
  return [system, inApp].filter((text) => text !== undefined);
}

/** Pastes the copied blocks as a new stack at a world position, with new ids. */
export async function pasteClipboard(editor: BlockEditor, at: Position): Promise<void> {
  for (const text of await readClipboard(editor)) {
    const step = await editor.fragments.paste(text, at, 'editor.steps.paste');
    if (step === undefined) continue;
    editor.source.apply(step);
    return;
  }
}

/** Takes just this block out to a new stack beside its own, as one edit step: the blocks below close up.
 * The menu's way to move one block, since only Alt-drag does it with a mouse. */
export function takeOutJustThis(editor: BlockEditor, block: BlockId): void {
  const project = editor.source.read();
  const stack = editor
    .layoutsFor(project)
    .find((layout) => layout.boxes.some((box) => box.id === block));
  if (stack === undefined) return;
  const x = stack.x + stack.width + TAKE_OUT_GAP;
  const spot: Spot = { kind: 'newStack', x, y: findBlockPosition(editor, block).y };
  const moving = { kind: 'existing', block, justThis: true } as const;
  const step = makeMoveStep(project, editor.registry, moving, spot);
  if (step !== undefined) editor.source.apply(step);
}
