import type { Change, EditStep, Position } from './edit-steps';
import { firstFreeName } from './incoming';
import { nameKey } from './name-key';
import type { BlockId, Project, ProjectBlock, ProjectSlotValue } from './project';

// Room between new stacks, since a plugin doesn't know how wide its blocks are.
const STACK_GAP_X = 320;
const FIRST_STACK: Position = { x: 40, y: 40 };

/** A block about to be written, with the blocks in its mouths, before it has an id. */
export type NewBlock = {
  name: string;
  slots?: Record<string, ProjectSlotValue>;
  inside?: Record<string, NewBlock[]>;
  // A Value block plugged into a slot, by slot name, like `times` in a `hertz` block's `hz`.
  plugged?: Record<string, NewBlock>;
  // A name slot no other block of this name may share, like an action's name: a taken name gets a number.
  uniqueSlot?: string;
};

/** What `newStacksStep` writes: each list of blocks as one new stack, side by side, left to right. */
export type NewStacks = {
  label: string;
  // Each new id starts with this, like `pm`.
  idStart: string;
  stacks: readonly (readonly NewBlock[])[];
  // The stacks go right of the stack this block starts; without one, right of the rightmost stack.
  beside?: BlockId;
};

/** Gives a new block id each time it is called, `idStart` and a number, one the project doesn't use yet.
 * It counts, so the same program makes the same ids every run. A tool uses `makeIdMaker`. */
export function makeCountedIdMaker(project: Project, idStart: string): () => BlockId {
  let number = 0;
  return () => {
    do number += 1;
    while (project.blocks[`${idStart}${String(number)}`] !== undefined);
    return `${idStart}${String(number)}`;
  };
}

const RANDOM_LETTERS = 'abcdefghijklmnopqrstuvwxyz';
const RANDOM_LENGTH = 5;

/** Gives new block ids for a tool: `idStart`, a few random letters and a number. With the letters, two people
 * in a Live room who each add blocks at the same moment never get the same ids. */
export function makeIdMaker(project: Project, idStart: string): () => BlockId {
  const numbers = crypto.getRandomValues(new Uint8Array(RANDOM_LENGTH));
  const letters = [...numbers].map((number) => RANDOM_LETTERS[number % RANDOM_LETTERS.length]);
  return makeCountedIdMaker(project, idStart + letters.join(''));
}

type Writer = { project: Project; makeId: () => BlockId; changes: Change[]; used: Set<string> };

function textKey(blockName: string, slot: string, text: string): string {
  return `${blockName} ${slot} ${nameKey(text)}`;
}

function isTextTaken(writer: Writer, blockName: string, slot: string, text: string): boolean {
  if (writer.used.has(textKey(blockName, slot, text))) return true;
  return Object.values(writer.project.blocks).some((block) => {
    const value = block.slots?.[slot];
    return (
      block.name === blockName && typeof value === 'string' && nameKey(value) === nameKey(text)
    );
  });
}

// The block's slots, with its unique slot's text changed to a free one when it is taken.
function freeSlots(writer: Writer, newBlock: NewBlock): ProjectBlock['slots'] {
  const slot = newBlock.uniqueSlot;
  const text = slot === undefined ? undefined : newBlock.slots?.[slot];
  if (slot === undefined || typeof text !== 'string') return newBlock.slots;
  const free = firstFreeName(text, (name) => isTextTaken(writer, newBlock.name, slot, name));
  writer.used.add(textKey(newBlock.name, slot, free));
  return { ...newBlock.slots, [slot]: free };
}

// Adds the chain's blocks to the changes, each with its links already set, and gives back the top's id.
function addChain(writer: Writer, chain: readonly NewBlock[]): BlockId | undefined {
  const ids = chain.map(() => writer.makeId());
  chain.forEach((newBlock, index) => {
    const block: ProjectBlock = { name: newBlock.name };
    const slots = freeSlots(writer, newBlock);
    if (slots !== undefined) block.slots = slots;
    const next = ids[index + 1];
    if (next !== undefined) block.next = next;
    for (const [mouth, inside] of Object.entries(newBlock.inside ?? {})) {
      const mouthTop = addChain(writer, inside);
      if (mouthTop !== undefined) block.inside = { ...block.inside, [mouth]: mouthTop };
    }
    for (const [slot, plugged] of Object.entries(newBlock.plugged ?? {})) {
      const pluggedId = addChain(writer, [plugged]);
      if (pluggedId !== undefined) block.slots = { ...block.slots, [slot]: { block: pluggedId } };
    }
    writer.changes.push({ kind: 'addBlock', id: ids[index] ?? '', block });
  });
  return ids[0];
}

function firstPlace(project: Project, beside: BlockId | undefined): Position {
  const besideStack = project.stacks.find((stack) => stack.top === beside);
  if (besideStack !== undefined) return { x: besideStack.x + STACK_GAP_X, y: besideStack.y };
  if (project.stacks.length === 0) return FIRST_STACK;
  const rightmost = Math.max(...project.stacks.map((stack) => stack.x));
  const highest = Math.min(...project.stacks.map((stack) => stack.y));
  return { x: rightmost + STACK_GAP_X, y: highest };
}

/** One edit step from a tool that adds each list of blocks as a new stack, with unused ids, so one undo takes it all back. */
export function newStacksStep(project: Project, newStacks: NewStacks): EditStep {
  const makeId = makeIdMaker(project, newStacks.idStart);
  const writer: Writer = { project, makeId, changes: [], used: new Set() };
  const place = firstPlace(project, newStacks.beside);
  const tops = newStacks.stacks.map((blocks, index) => {
    const top = addChain(writer, blocks);
    if (top === undefined) throw new Error('A new stack has no blocks');
    const stack = { top, x: place.x + index * STACK_GAP_X, y: place.y };
    writer.changes.push({ kind: 'addStack', index: project.stacks.length + index, stack });
    return top;
  });
  return { label: newStacks.label, source: 'tool', changes: writer.changes, focus: tops };
}
