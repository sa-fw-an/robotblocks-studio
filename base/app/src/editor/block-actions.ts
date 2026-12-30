import type { BlockId, EditStep, Position, Project } from '@rbs/plugin-api';
import { markStack } from '@rbs/program';
import type { Spot } from '../spots';
import type { BlockEditor } from './block-editor';
import { makeDeleteStep } from './block-steps';
import { findBlockPlace, findBox } from './find-box';
import { makeMoveStep } from './move-step';
import { withoutBlocksBelow } from './moving-blocks';
import type { MovingBlocks } from './moving-blocks';
import { findOpenPlace } from './open-place';
import { panToBlock } from './pan-zoom';
import { placePaste } from './paste-place';
import { putInTrash } from './trash';
import type { TrashItem } from './trash';

// Copies of a selection appear a little to the right and below the blocks they copy, and stay selected.
const DUPLICATE_OFFSET = 20;
// A block duplicated or taken out of its stack sits this far to the right of that stack.
const BESIDE_STACK_GAP = 40;

/** Where a block sits in the world now, from the stack layouts. */
export function findBlockPosition(editor: BlockEditor, block: BlockId): Position {
  const place = findBlockPlace(editor.layoutsFor(editor.source.read()), block);
  if (place === undefined) throw new Error(`Block ${block} is not drawn in any stack`);
  return place;
}

/** Where the copies of selected blocks that sit at `from` go. */
export function duplicatePlace(from: Position): Position {
  return { x: from.x + DUPLICATE_OFFSET, y: from.y + DUPLICATE_OFFSET };
}

type OneBlock = Extract<MovingBlocks, { kind: 'existing' }>;

// Beside the block's stack, level with the block, or further down where another stack is in the way.
function placeBesideStack(editor: BlockEditor, project: Project, moving: OneBlock): Position {
  const { block } = moving;
  const found = findBox(editor.layoutsFor(project), block);
  if (found === undefined) throw new Error(`Block ${block} is not drawn in any stack`);
  const { stack, box } = found;
  const at = { x: stack.x + stack.width + BESIDE_STACK_GAP, y: stack.y + box.y };
  return findOpenPlace(editor.layoutsFor(project), at, editor.layoutMoving(project, moving));
}

/** Makes blocks just added or taken out the chosen ones, so the next key acts on them, and brings them into view. */
export function chooseBlocks(editor: BlockEditor, tops: readonly BlockId[]): void {
  const [first] = tops;
  if (first === undefined) return;
  editor.view.setState({ focus: { block: first }, selection: tops.length > 1 ? [...tops] : [] });
  panToBlock(editor, first);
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

/** Copies a block and the blocks below it, or just the block, as a new stack beside its stack. Gives back the copy's top block. */
export async function duplicateBlocks(
  editor: BlockEditor,
  block: BlockId,
  justThis: boolean,
): Promise<BlockId | undefined> {
  const project = editor.source.read();
  const copied = justThis ? withoutBlocksBelow(project, block) : project;
  const step = await editor.fragments.paste(
    editor.fragments.copy(copied, [block]),
    placeBesideStack(editor, project, { kind: 'existing', block, justThis }),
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

/** Pastes the copied blocks with new ids, clear of other stacks: at a world position, or in the middle of what shows. */
export async function pasteClipboard(editor: BlockEditor, at?: Position): Promise<void> {
  for (const text of await readClipboard(editor)) {
    const step = await editor.fragments.paste(text, { x: 0, y: 0 }, 'editor.steps.paste');
    if (step === undefined) continue;
    editor.source.apply(placePaste(editor, step, at));
    chooseBlocks(editor, step.focus);
    return;
  }
}

/** The edit step that takes just this block out to a new stack beside its own: the blocks below close up. */
export function makeTakeOutStep(editor: BlockEditor, block: BlockId): EditStep | undefined {
  const project = editor.source.read();
  const moving: OneBlock = { kind: 'existing', block, justThis: true };
  const place = placeBesideStack(editor, project, moving);
  const spot: Spot = { kind: 'newStack', x: place.x, y: place.y };
  return makeMoveStep(project, editor.registry, moving, spot);
}

/** The menu's way to move one block, since only Alt-drag does it with a mouse. */
export function takeOutJustThis(editor: BlockEditor, block: BlockId): void {
  const step = makeTakeOutStep(editor, block);
  if (step === undefined) return;
  editor.source.apply(step);
  chooseBlocks(editor, [block]);
}
