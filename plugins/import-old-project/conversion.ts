import type { ProjectBlock, Stack } from '@rbs/plugin-api';
import { SEE_THROUGH_BLOCKS } from './block-kinds';
import type { KeptFiles } from './kept-files';
import type { OldBlock } from './old-block';

/** What one old block became: our block's id (none when it was left out), and the old dock of the block below it.
 * `firstId` is the top one when it became more than one block in a stack. */
export type Made = { id: string | undefined; nextDock: number | null; firstId?: string };

/** Turns one old block that needs more than a plain rule into ours. */
export type SpecialRule = (conversion: Conversion, block: OldBlock) => Made;

/** Everything one file's conversion builds up as it goes. */
export type Conversion = {
  oldBlocks: ReadonlyMap<number, OldBlock>;
  blocks: Record<string, ProjectBlock>;
  stacks: Stack[];
  // Old blocks we have no block for, with how many became placeholders.
  unsupported: Map<string, number>;
  // Fixed drum names our kit lacks, written as the kick drum.
  unknownDrums: Set<string>;
  // The ids of the old blocks converted so far: a broken file may link a block twice, or in a loop.
  converted: Set<number>;
  specials: Readonly<Record<string, SpecialRule>>;
  // The start block being converted, so a "set name" in its stack can name it.
  start: ProjectBlock | undefined;
  files: KeptFiles;
};

/** Our id for an old block, with a suffix for the extra blocks one old block may become. */
export function ourId(block: OldBlock, suffix = ''): string {
  return `b${String(block.id)}${suffix}`;
}

/** The old block's docks after the block above it. */
export function docksOf(block: OldBlock): (number | null)[] {
  return block.connections.slice(1);
}

/** The old block at a dock, skipping the layout blocks the old app puts in between. */
export function findBlock(conversion: Conversion, dock: number | null): OldBlock | undefined {
  let block = dock === null ? undefined : conversion.oldBlocks.get(dock);
  const seen = new Set<OldBlock>();
  while (block !== undefined && SEE_THROUGH_BLOCKS.has(block.name) && !seen.has(block)) {
    seen.add(block);
    const below = block.connections[1] ?? null;
    block = below === null ? undefined : conversion.oldBlocks.get(below);
  }
  return block;
}

/** The block without `slots` or `inside` when nothing is in them, as a project keeps it. */
export function withoutEmptyParts(block: ProjectBlock): ProjectBlock {
  const { slots, inside, ...rest } = block;
  const hasSlots = slots !== undefined && Object.keys(slots).length > 0;
  const hasInside = inside !== undefined && Object.keys(inside).length > 0;
  return { ...rest, ...(hasSlots && { slots }), ...(hasInside && { inside }) };
}

/** Adds one of our blocks, leaving out empty slots and mouths. */
export function addBlock(conversion: Conversion, id: string, block: ProjectBlock): void {
  conversion.blocks[id] = withoutEmptyParts(block);
}

/** What a block holds in its mouth: the blocks from this one down, or nothing. */
export function insideOf(first: string | undefined): Record<string, string> {
  return first === undefined ? {} : { do: first };
}

/** The turtle name of the start stack being converted, if a "set name" in it gave one. */
export function startTurtleName(conversion: Conversion): string | undefined {
  const name = conversion.start?.slots?.name;
  return typeof name === 'string' ? name : undefined;
}

/** Counts an old block that became a placeholder. */
export function countUnsupported(conversion: Conversion, name: string): void {
  conversion.unsupported.set(name, (conversion.unsupported.get(name) ?? 0) + 1);
}
