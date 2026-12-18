import { fieldOf } from '../json.ts';

/** A slot's value in a read project: a plain value, nothing (an empty slot, saved as null), a file,
 * or a Value block plugged in. */
export type TreeSlot =
  | { kind: 'plain'; value: unknown }
  | { kind: 'empty' }
  | { kind: 'file' }
  | { kind: 'block'; block: TreeBlock };

/** One block of a read project, with its slots, and the blocks in each mouth in order. */
export type TreeBlock = {
  name: string;
  slots: [string, TreeSlot][];
  mouths: [string, TreeBlock[]][];
};

/** A project as a tree: each stack is its blocks from the top down. */
export type ProjectTree = TreeBlock[][];

// Deeper than any real program; a project file this deep, or with a loop in its links, is cut there.
const MOST_DEPTH = 100;

/** What the reader needs while it reads: every saved block by id, and the ids already read. */
type Reading = { blocks: unknown; seen: Set<string> };

function readSlot(reading: Reading, value: unknown, depth: number): TreeSlot {
  if (value === null) return { kind: 'empty' };
  const plugged = fieldOf(value, 'block');
  if (typeof plugged === 'string') {
    const block = readBlock(reading, plugged, depth + 1);
    return block === undefined ? { kind: 'empty' } : { kind: 'block', block };
  }
  if (typeof fieldOf(value, 'asset') === 'string') return { kind: 'file' };
  return { kind: 'plain', value };
}

function readParts(saved: unknown): [string, unknown][] {
  const parts = fieldOf(saved, 'slots');
  return typeof parts === 'object' && parts !== null ? Object.entries(parts) : [];
}

function readMouths(reading: Reading, saved: unknown, depth: number): [string, TreeBlock[]][] {
  const inside = fieldOf(saved, 'inside');
  if (typeof inside !== 'object' || inside === null) return [];
  return Object.entries(inside).map(([mouth, top]) => [mouth, readChain(reading, top, depth + 1)]);
}

// One block by its id, or undefined when it is missing, already read, or too deep.
function readBlock(reading: Reading, id: string, depth: number): TreeBlock | undefined {
  const saved = fieldOf(reading.blocks, id);
  const name = fieldOf(saved, 'name');
  if (typeof name !== 'string' || reading.seen.has(id) || depth > MOST_DEPTH) return undefined;
  reading.seen.add(id);
  return {
    name,
    slots: readParts(saved).map(([slot, value]) => [slot, readSlot(reading, value, depth)]),
    mouths: readMouths(reading, saved, depth),
  };
}

// The blocks from `top` down, each one's `next` after it.
function readChain(reading: Reading, top: unknown, depth: number): TreeBlock[] {
  const chain: TreeBlock[] = [];
  let id = top;
  while (typeof id === 'string') {
    const block = readBlock(reading, id, depth);
    if (block === undefined) break;
    chain.push(block);
    id = fieldOf(fieldOf(reading.blocks, id), 'next');
  }
  return chain;
}

/** A project file's stacks as trees, or undefined when it has no list of stacks or no blocks. It
 * comes from outside, so every part is checked as it is read. */
export function readProject(project: unknown): ProjectTree | undefined {
  const stacks = fieldOf(project, 'stacks');
  const blocks = fieldOf(project, 'blocks');
  if (!Array.isArray(stacks) || typeof blocks !== 'object' || blocks === null) return undefined;
  const reading: Reading = { blocks, seen: new Set() };
  return stacks
    .map((stack) => readChain(reading, fieldOf(stack, 'top'), 0))
    .filter((chain) => chain.length > 0);
}

/** Every block in a stack and in its mouths and slots, the outer ones first. */
export function allBlocks(blocks: readonly TreeBlock[]): TreeBlock[] {
  return blocks.flatMap((block) => [
    block,
    ...block.slots.flatMap(([, slot]) => (slot.kind === 'block' ? allBlocks([slot.block]) : [])),
    ...block.mouths.flatMap(([, inside]) => allBlocks(inside)),
  ]);
}
