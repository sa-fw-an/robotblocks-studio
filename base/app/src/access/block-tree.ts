import type { BlockId, Project } from '@rbs/plugin-api';
import type { EditorView } from '../editor-view';
import { listMouths, listPlugged, listSlots } from './block-places';
import { sortStacks } from '../editor/project-places';
import type { FindBlock } from '../editor/block-form';
import type { BlockPlace } from './block-places';

/** A block, or one slot on it, that the keyboard can stand on (08 §13.3). */
export type Focus = NonNullable<EditorView['focus']>;

/** The arrow-key steps through the workspace in navigate mode (08 §13.3). */
export type FocusStep =
  'down' | 'up' | 'inside' | 'outside' | 'stackStart' | 'stackEnd' | 'nextStack' | 'previousStack';

/** The project as a tree the keyboard walks: what navigating needs to know. */
export type BlockTree = {
  project: Project;
  places: ReadonlyMap<BlockId, BlockPlace>;
  findBlock: FindBlock;
};

// A block's children: each slot, then every block in each mouth (08 §13.3 "→").
function listChildren(tree: BlockTree, focus: Focus): Focus[] {
  const block = tree.project.blocks[focus.block];
  if (block === undefined) return [];
  if (focus.slot !== undefined) {
    return listPlugged(block, focus.slot).map((value) => ({ block: value }));
  }
  const definition = tree.findBlock(block.name);
  const slots = listSlots(block, definition).map((slot) => ({ block: focus.block, slot }));
  const mouthBlocks = listMouths(block, definition).flatMap((mouth) => {
    const first = block.inside?.[mouth];
    return first === undefined ? [] : (tree.places.get(first)?.row ?? []);
  });
  return [...slots, ...mouthBlocks.map((id) => ({ block: id }))];
}

function findParent(tree: BlockTree, focus: Focus): Focus | undefined {
  if (focus.slot !== undefined) return { block: focus.block };
  const holder = tree.places.get(focus.block)?.holder;
  if (holder === undefined) return undefined;
  return 'slot' in holder ? { block: holder.block, slot: holder.slot } : { block: holder.block };
}

function listSiblings(tree: BlockTree, focus: Focus): Focus[] {
  const parent = findParent(tree, focus);
  if (parent !== undefined) return listChildren(tree, parent);
  return (tree.places.get(focus.block)?.row ?? []).map((id) => ({ block: id }));
}

function isSame(first: Focus, second: Focus): boolean {
  return first.block === second.block && first.slot === second.slot;
}

function stepAlong(tree: BlockTree, focus: Focus, by: number): Focus | undefined {
  const siblings = listSiblings(tree, focus);
  const index = siblings.findIndex((sibling) => isSame(sibling, focus));
  return index === -1 ? undefined : siblings[index + by];
}

// Every block of one stack in reading order, leaving out Values in slots.
function listStackBlocks(tree: BlockTree, stackTop: BlockId): BlockId[] {
  return [...tree.places]
    .filter(([, place]) => place.stackTop === stackTop)
    .filter(([, place]) => place.holder === undefined || !('slot' in place.holder))
    .map(([id]) => id);
}

function stepToEnd(tree: BlockTree, focus: Focus, isLast: boolean): Focus | undefined {
  const stackTop = tree.places.get(focus.block)?.stackTop;
  if (stackTop === undefined) return undefined;
  const blocks = listStackBlocks(tree, stackTop);
  const id = isLast ? blocks.at(-1) : blocks[0];
  return id === undefined ? undefined : { block: id };
}

function stepToStack(tree: BlockTree, focus: Focus, by: number): Focus | undefined {
  const stacks = sortStacks(tree.project.stacks);
  const stackTop = tree.places.get(focus.block)?.stackTop;
  const index = stacks.findIndex((stack) => stack.top === stackTop);
  const stack = stacks[index + by];
  return stack === undefined || index === -1 ? undefined : { block: stack.top };
}

/** Where focus goes for one step, or undefined when there is nowhere to go and it stays (08 §13.3). */
export function findNextFocus(tree: BlockTree, focus: Focus, step: FocusStep): Focus | undefined {
  switch (step) {
    case 'down':
      return stepAlong(tree, focus, 1);
    case 'up':
      return stepAlong(tree, focus, -1);
    case 'inside':
      return listChildren(tree, focus)[0];
    case 'outside':
      return findParent(tree, focus);
    case 'stackStart':
      return stepToEnd(tree, focus, false);
    case 'stackEnd':
      return stepToEnd(tree, focus, true);
    case 'nextStack':
      return stepToStack(tree, focus, 1);
    case 'previousStack':
      return stepToStack(tree, focus, -1);
  }
}

/** The block a keyboard user lands on first: the top of the first stack in reading order. */
export function findFirstBlock(project: Project): BlockId | undefined {
  return sortStacks(project.stacks)[0]?.top;
}
