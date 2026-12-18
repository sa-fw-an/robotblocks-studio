import { clearProjectChanges } from '@rbs/plugin-api';
import type {
  BlockId,
  Change,
  EditStep,
  Project,
  ProjectBlock,
  ProjectSlotValue,
  Stack,
} from '@rbs/plugin-api';
import type { ReadBlock, ReadItem, ReadSlot, ReadStack } from './read-block';
import type { PutWay } from './services';

const ID_START = 'code';
// Room between stacks for a stack the old project had no place for, since the tool doesn't know how wide blocks are.
const STACK_GAP_X = 320;
const FIRST_STACK = { x: 40, y: 40 };

// `lines` keeps each new block's code line, for a run of the code that pauses and points at lines.
type Adder = { changes: Change[]; makeId: () => BlockId; lines?: Map<BlockId, number> };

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

function addBlock(adder: Adder, read: ReadBlock, next?: BlockId, keptId?: BlockId): BlockId {
  const id = keptId ?? adder.makeId();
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
  if (read.collapsed === true) block.collapsed = true;
  adder.changes.push({ kind: 'addBlock', id, block });
  adder.lines?.set(id, read.line);
  return id;
}

// Adds the chain from the bottom up, so each block knows the id of the one below it.
// The top block can keep an old id, so data kept for that block still finds it.
function addChain(adder: Adder, chain: readonly ReadBlock[], topId?: BlockId): BlockId | undefined {
  let below: BlockId | undefined;
  chain.toReversed().forEach((read, index) => {
    const isTop = index === chain.length - 1;
    below = addBlock(adder, read, below, isTop ? topId : undefined);
  });
  return below;
}

type Place = { x: number; y: number };

// The stack the code view wrote as `stack3` is the old third stack. Any other name gives undefined.
function oldStackIndex(name: string): number | undefined {
  const found = /^stack(\d+)$/.exec(name);
  return found === null ? undefined : Number(found[1]) - 1;
}

// The place of the `count`th stack that has no old place: right of the old stacks, one after another.
function placeBeside(project: Project, count: number): Place {
  if (project.stacks.length === 0) {
    return { x: FIRST_STACK.x + (count - 1) * STACK_GAP_X, y: FIRST_STACK.y };
  }
  const rightmost = Math.max(...project.stacks.map((stack) => stack.x));
  return { x: rightmost + count * STACK_GAP_X, y: FIRST_STACK.y };
}

// The old stack each new stack replaces: the one its function is named after, used once at most.
// `stack2` means the second stack when the code was written, which may have moved or gone since.
function findOldStacks(
  project: Project,
  stacks: readonly ReadStack[],
  writtenTops: readonly BlockId[],
): (Stack | undefined)[] {
  const taken = new Set<number>();
  return stacks.map((stack) => {
    const index = oldStackIndex(stack.name);
    if (index === undefined || taken.has(index)) return undefined;
    taken.add(index);
    return project.stacks.find((old) => old.top === writtenTops[index]);
  });
}

// A stack keeps the place of the old stack it replaces, even when the functions moved.
function placeStacks(project: Project, olds: readonly (Stack | undefined)[]): Place[] {
  let besideCount = 0;
  return olds.map((old) => {
    if (old !== undefined) return { x: old.x, y: old.y };
    besideCount += 1;
    return placeBeside(project, besideCount);
  });
}

// The top keeps the old top's id only when it is the same kind of block, so a Start's Mute, Solo
// and kept tool work stay with it, and never pass to a different block.
function keptTopId(
  project: Project,
  old: Stack | undefined,
  stack: ReadStack,
): BlockId | undefined {
  if (old === undefined) return undefined;
  return project.blocks[old.top]?.name === stack.blocks[0]?.name ? old.top : undefined;
}

/** One edit step that swaps every stack of the project for the stacks read from the code, so one undo brings the old ones back. `writtenTops` are the stack tops the code was written from. */
export function replaceStacksStep(
  project: Project,
  stacks: readonly ReadStack[],
  writtenTops: readonly BlockId[],
  label: string,
): EditStep {
  const changes = clearProjectChanges(project);
  const adder: Adder = { changes, makeId: makeIdMaker(project) };
  const olds = findOldStacks(project, stacks, writtenTops);
  const places = placeStacks(project, olds);
  const tops: BlockId[] = [];
  stacks.forEach((stack, index) => {
    const top = addChain(adder, stack.blocks, keptTopId(project, olds[index], stack));
    const place = places[index];
    if (top === undefined || place === undefined) return;
    changes.push({ kind: 'addStack', index: tops.length, stack: { top, ...place } });
    tops.push(top);
  });
  return { label, source: 'tool', changes, focus: tops };
}

/** One edit step that puts the stacks read from the code in the project: in place of every stack
 * (`replace`), from the top left, or to the right of them (`add`). One undo takes it back. */
export function putStacksStep(
  project: Project,
  stacks: readonly ReadStack[],
  way: PutWay,
  label: string,
): EditStep {
  const changes: Change[] = way === 'replace' ? clearProjectChanges(project) : [];
  // Replaced stacks are gone, so the new ones start where the first stack of an empty project goes.
  const placedBeside = way === 'replace' ? { ...project, stacks: [] } : project;
  const adder: Adder = { changes, makeId: makeIdMaker(project) };
  const tops: BlockId[] = [];
  for (const stack of stacks) {
    const top = addChain(adder, stack.blocks);
    if (top === undefined) continue;
    const place = placeBeside(placedBeside, tops.length + 1);
    changes.push({ kind: 'addStack', index: tops.length, stack: { top, ...place } });
    tops.push(top);
  }
  return { label, source: 'tool', changes, focus: tops };
}

/** The read stacks as a project of their own, made from `project`'s settings, plugins and files: for a run that never touches the project. Gives each block's code line too. */
export function makeCodeProject(
  project: Project,
  stacks: readonly ReadStack[],
): { project: Project; lines: Map<BlockId, number> } {
  const empty: Project = { ...project, stacks: [], blocks: {} };
  const lines = new Map<BlockId, number>();
  // New ids skip the real project's, so the editor's highlights never land on a real block.
  const adder: Adder = { changes: [], makeId: makeIdMaker(project), lines };
  const made: Project = structuredClone(empty);
  for (const stack of stacks) {
    const top = addChain(adder, stack.blocks);
    // Nobody sees this project, so every stack can sit in one place.
    if (top !== undefined) made.stacks.push({ top, ...FIRST_STACK });
  }
  for (const change of adder.changes) {
    if (change.kind === 'addBlock') made.blocks[change.id] = change.block;
  }
  return { project: made, lines };
}
