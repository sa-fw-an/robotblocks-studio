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

// Deeper and bigger than any real program, and small enough to walk in a moment.
const MOST_DEPTH = 100;
const MOST_BLOCKS = 5_000;

/** What the reader needs while it reads: every saved block by id, the ids already read, and whether one was too deep. */
type Reading = { blocks: unknown; seen: Set<string>; isTooDeep: boolean };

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

// One block by its id, or undefined when it is missing, already read (a loop in the links), or too deep.
function readBlock(reading: Reading, id: string, depth: number): TreeBlock | undefined {
  const saved = fieldOf(reading.blocks, id);
  const name = fieldOf(saved, 'name');
  if (typeof name !== 'string' || reading.seen.has(id)) return undefined;
  if (depth > MOST_DEPTH) {
    reading.isTooDeep = true;
    return undefined;
  }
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

/** Whether a value has a project file's stacks and blocks. One that `readProject` can't read is then too big or too deep. */
export function isProject(value: unknown): value is { stacks: unknown[]; blocks: object } {
  const blocks = fieldOf(value, 'blocks');
  return Array.isArray(fieldOf(value, 'stacks')) && typeof blocks === 'object' && blocks !== null;
}

/** A project file's stacks as trees, or undefined when it has no list of stacks or no blocks, or is too big
 * or too deep. It comes from outside, so every part is checked as it is read. */
export function readProject(project: unknown): ProjectTree | undefined {
  if (!isProject(project)) return undefined;
  const { stacks, blocks } = project;
  if (Object.keys(blocks).length > MOST_BLOCKS) return undefined;
  const reading: Reading = { blocks, seen: new Set(), isTooDeep: false };
  const chains = stacks.map((stack) => readChain(reading, fieldOf(stack, 'top'), 0));
  return reading.isTooDeep ? undefined : chains.filter((chain) => chain.length > 0);
}

/** The blocks right inside a block: those plugged in its slots, and those in its mouths. */
export function blocksInside(block: TreeBlock): { plugged: TreeBlock[]; held: TreeBlock[] } {
  return {
    plugged: block.slots.flatMap(([, slot]) => (slot.kind === 'block' ? [slot.block] : [])),
    held: block.mouths.flatMap(([, inside]) => inside),
  };
}

function addAll(found: TreeBlock[], blocks: readonly TreeBlock[]): void {
  for (const block of blocks) {
    found.push(block);
    const { plugged, held } = blocksInside(block);
    addAll(found, plugged);
    addAll(found, held);
  }
}

/** Every block in a stack and in its mouths and slots, the outer ones first. */
export function allBlocks(blocks: readonly TreeBlock[]): TreeBlock[] {
  // One list for the whole walk: a list for each level would copy the deepest blocks again and again.
  const found: TreeBlock[] = [];
  addAll(found, blocks);
  return found;
}
