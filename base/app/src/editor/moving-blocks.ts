import type { Registry } from '@rbs/kernel';
import type { BlockId, Project, ProjectBlock } from '@rbs/plugin-api';
import type { Spot } from '../spots';
import { pluggedBlockId } from '@rbs/program';
import { readBlockForm } from './block-form';
import type { BlockForm } from './block-form';
import { findPlaces, listChain, slotItems } from './project-places';
import type { Places } from './project-places';
import { addBlock, addStack, getBlock, removeStack, setLink, setSlot } from './step-builder';
import type { StepBuilder } from './step-builder';

/** What the editor reads from the registry to place blocks: their definitions and the slot types. */
export type BlockRegistry = Pick<Registry, 'blocks' | 'slotTypes'>;

/** Blocks being moved: a block with every block under it (or just that block), or new blocks from a palette (08 §6.1). */
export type MovingBlocks =
  | { kind: 'existing'; block: BlockId; justThis: boolean }
  | { kind: 'new'; top: BlockId; blocks: Record<BlockId, ProjectBlock> };

type SlotSpot = Extract<Spot, { kind: 'slot' }>;

export function formOf(
  registry: BlockRegistry,
  project: Project,
  places: Places,
  id: BlockId,
): BlockForm {
  const block = project.blocks[id];
  if (block === undefined) throw new Error(`There is no block with the id ${id}`);
  const isInSlot = places.get(id)?.kind === 'slot';
  return readBlockForm((name) => registry.blocks.get(name), block, isInSlot);
}

function listChildren(block: ProjectBlock): BlockId[] {
  const children = Object.values(block.inside ?? {});
  for (const value of Object.values(block.slots ?? {})) {
    for (const item of slotItems(value)) {
      const plugged = pluggedBlockId(item);
      if (plugged !== undefined) children.push(plugged);
    }
  }
  return children;
}

/** The block with what is inside its mouths and slots, and, unless `withoutNext`, every block under it. */
export function collectBlocks(
  blocks: Record<BlockId, ProjectBlock>,
  top: BlockId,
  withoutNext: boolean,
): Set<BlockId> {
  const found = new Set<BlockId>();
  const waiting = [top];
  for (let id = waiting.pop(); id !== undefined; id = waiting.pop()) {
    const block = blocks[id];
    if (found.has(id) || block === undefined) continue;
    found.add(id);
    waiting.push(...listChildren(block));
    const isTopWithoutNext = id === top && withoutNext;
    if (block.next !== undefined && !isTopWithoutNext) waiting.push(block.next);
  }
  return found;
}

/** The ids of every block that moves. They are never spots for themselves (08 §16). */
export function listMovingIds(project: Project, moving: MovingBlocks): Set<BlockId> {
  if (moving.kind === 'new') return new Set(Object.keys(moving.blocks));
  return collectBlocks(project.blocks, moving.block, moving.justThis);
}

export function movingTop(moving: MovingBlocks): BlockId {
  return moving.kind === 'new' ? moving.top : moving.block;
}

/** The last block of what moves, which takes the block that was below the spot. */
export function movingLast(blocks: Record<BlockId, ProjectBlock>, moving: MovingBlocks): BlockId {
  const top = movingTop(moving);
  if (moving.kind === 'existing' && moving.justThis) return top;
  return listChain(blocks, top).at(-1) ?? top;
}

function unplugValue(builder: StepBuilder, registry: BlockRegistry, place: SlotSpot): void {
  const places = findPlaces(builder.project);
  const holder = formOf(registry, builder.project, places, place.block);
  // The project doesn't keep the value a slot had before, so the slot goes back to its default.
  setSlot(builder, place, holder.slots[place.slot]?.default ?? null);
}

// `below` is the block under a block that moves on its own: it takes that block's place (08 §6.1).
function detach(
  builder: StepBuilder,
  registry: BlockRegistry,
  id: BlockId,
  below: BlockId | undefined,
): void {
  const place = findPlaces(builder.project).get(id);
  if (place?.kind === 'next') setLink(builder, place.block, { kind: 'next' }, below);
  if (place?.kind === 'mouth') {
    setLink(builder, place.block, { kind: 'mouth', mouth: place.mouth }, below);
  }
  if (place?.kind === 'slot') unplugValue(builder, registry, place);
  if (place?.kind !== 'newStack') return;
  const { index, stack } = removeStack(builder, id);
  if (below !== undefined) addStack(builder, { top: below, x: stack.x, y: stack.y }, index);
}

/** Takes the moving blocks out of where they are, or adds the new ones, as changes in the step. */
export function liftBlocks(
  builder: StepBuilder,
  registry: BlockRegistry,
  moving: MovingBlocks,
): void {
  if (moving.kind === 'new') {
    for (const [id, block] of Object.entries(moving.blocks)) addBlock(builder, id, block);
    return;
  }
  const below = moving.justThis ? getBlock(builder, moving.block).next : undefined;
  if (below !== undefined) setLink(builder, moving.block, { kind: 'next' }, undefined);
  detach(builder, registry, moving.block, below);
}
