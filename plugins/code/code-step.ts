import type {
  BlockId,
  Change,
  EditStep,
  Project,
  ProjectBlock,
  ProjectSlotValue,
} from '@rbs/plugin-api';
import type { ReadBlock, ReadItem, ReadSlot } from './read-block';

const ID_START = 'code';
// Room between stacks for a stack the old project had no place for, since the tool doesn't know how wide blocks are.
const STACK_GAP_X = 320;
const FIRST_STACK = { x: 40, y: 40 };

type Adder = { changes: Change[]; makeId: () => BlockId };

// Ids only need to be unique in this project, so a counter that skips taken ids is enough.
function makeIdMaker(project: Project): () => BlockId {
  let number = 0;
  return () => {
    do number += 1;
    while (project.blocks[`${ID_START}${String(number)}`] !== undefined);
    return `${ID_START}${String(number)}`;
  };
}

function addItem(adder: Adder, item: ReadItem): ProjectSlotValue {
  return 'plain' in item ? item.plain : { block: addBlock(adder, item.block) };
}

function addSlot(adder: Adder, slot: ReadSlot): ProjectSlotValue {
  return 'list' in slot ? slot.list.map((item) => addItem(adder, item)) : addItem(adder, slot);
}

function addBlock(adder: Adder, read: ReadBlock, next?: BlockId): BlockId {
  const id = adder.makeId();
  const block: ProjectBlock = { name: read.name };
  const slots = Object.entries(read.slots);
  if (slots.length > 0) {
    block.slots = Object.fromEntries(slots.map(([name, slot]) => [name, addSlot(adder, slot)]));
  }
  for (const [mouth, chain] of Object.entries(read.inside)) {
    const top = addChain(adder, chain);
    if (top !== undefined) block.inside = { ...block.inside, [mouth]: top };
  }
  if (next !== undefined) block.next = next;
  adder.changes.push({ kind: 'addBlock', id, block });
  return id;
}

// Adds the chain from the bottom up, so each block knows the id of the one below it.
function addChain(adder: Adder, chain: readonly ReadBlock[]): BlockId | undefined {
  let below: BlockId | undefined;
  for (const read of chain.toReversed()) below = addBlock(adder, read, below);
  return below;
}

// A new stack takes the place of the old stack at its number; any more go to the right of them.
function placeOf(project: Project, index: number): { x: number; y: number } {
  const old = project.stacks[index];
  if (old !== undefined) return { x: old.x, y: old.y };
  if (project.stacks.length === 0) {
    return { x: FIRST_STACK.x + index * STACK_GAP_X, y: FIRST_STACK.y };
  }
  const rightmost = Math.max(...project.stacks.map((stack) => stack.x));
  const extra = index - project.stacks.length + 1;
  return { x: rightmost + extra * STACK_GAP_X, y: FIRST_STACK.y };
}

/** One edit step that swaps every stack of the project for the stacks read from the code, so one undo brings the old ones back. */
export function replaceStacksStep(
  project: Project,
  stacks: readonly ReadBlock[][],
  label: string,
): EditStep {
  const changes: Change[] = [];
  project.stacks.toReversed().forEach((stack, reversedIndex) => {
    changes.push({ kind: 'removeStack', index: project.stacks.length - 1 - reversedIndex, stack });
  });
  for (const [id, block] of Object.entries(project.blocks))
    changes.push({ kind: 'removeBlock', id, block });
  const adder: Adder = { changes, makeId: makeIdMaker(project) };
  const tops = stacks.flatMap((chain, index) => {
    const top = addChain(adder, chain);
    if (top === undefined) return [];
    changes.push({ kind: 'addStack', index, stack: { top, ...placeOf(project, index) } });
    return [top];
  });
  return { label, source: 'tool', changes, focus: tops };
}
