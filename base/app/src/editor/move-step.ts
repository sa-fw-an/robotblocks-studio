import { START_MOUTH } from '@rbs/plugin-api';
import type { BlockId, EditStep, LinkPlace, Project } from '@rbs/plugin-api';
import { pluggedBlockId } from '@rbs/program';
import type { Spot } from '../spots';
import { readBlockForm } from './block-form';
import { liftBlocks, movingLast, movingTop } from './moving-blocks';
import type { BlockRegistry, MovingBlocks } from './moving-blocks';
import { findPlaces, findStackTop } from './project-places';
import {
  addStack,
  findStack,
  finishStep,
  getBlock,
  moveStack,
  readLink,
  readSlot,
  removeStack,
  setLink,
  setSlot,
  startStep,
} from './step-builder';
import type { StepBuilder } from './step-builder';

// Where a Value that is pushed out of its slot lands, from the top-left of the stack it was in (08 §6.4).
const POP_OUT_OFFSET = 40;

/** A short text that names a spot, so two spots can be compared. */
function spotKey(spot: Spot): string {
  switch (spot.kind) {
    case 'next':
      return `next ${spot.block}`;
    case 'mouth':
      return `mouth ${spot.block} ${spot.mouth}`;
    case 'slot':
      return `slot ${spot.block} ${spot.slot} ${spot.index ?? ''}`;
    case 'aboveStack':
      return `aboveStack ${spot.top}`;
    case 'newStack':
      return `newStack ${spot.x} ${spot.y}`;
  }
}

// A value pulled out of a slot is still in that slot until it is dropped somewhere else.
function placeOf(project: Project, moving: MovingBlocks): Spot | undefined {
  return moving.kind === 'existing' ? findPlaces(project).get(moving.block) : moving.from;
}

// The value that was in the slot goes to a loose stack beside the stack (08 §6.4).
function popOut(builder: StepBuilder, spot: Extract<Spot, { kind: 'slot' }>): void {
  const old = pluggedBlockId(readSlot(getBlock(builder, spot.block), spot.slot, spot.index));
  if (old === undefined) return;
  const top = findStackTop(findPlaces(builder.project), spot.block);
  const { stack } = findStack(builder, top);
  addStack(builder, { top: old, x: stack.x + POP_OUT_OFFSET, y: stack.y + POP_OUT_OFFSET });
}

function placeAboveStack(
  builder: StepBuilder,
  registry: BlockRegistry,
  moving: MovingBlocks,
  below: BlockId,
): void {
  const top = movingTop(moving);
  const { index, stack } = removeStack(builder, below);
  const topBlock = getBlock(builder, top);
  const shape = readBlockForm((name) => registry.blocks.get(name), topBlock, false).shape;
  // A moving Start takes the stack into its mouth (08 §6.2).
  if (shape === 'start') setLink(builder, top, { kind: 'mouth', mouth: START_MOUTH }, below);
  else setLink(builder, movingLast(builder.project.blocks, moving), { kind: 'next' }, below);
  addStack(builder, { top, x: stack.x, y: stack.y }, index);
}

// Between two blocks, the lower ones move down under the moving blocks (08 §6.2).
function placeUnder(
  builder: StepBuilder,
  moving: MovingBlocks,
  parent: BlockId,
  place: LinkPlace,
): void {
  const old = readLink(getBlock(builder, parent), place);
  setLink(builder, parent, place, movingTop(moving));
  if (old !== undefined)
    setLink(builder, movingLast(builder.project.blocks, moving), { kind: 'next' }, old);
}

function placeBlocks(
  builder: StepBuilder,
  registry: BlockRegistry,
  moving: MovingBlocks,
  spot: Spot,
): void {
  const top = movingTop(moving);
  if (spot.kind === 'next') placeUnder(builder, moving, spot.block, { kind: 'next' });
  if (spot.kind === 'mouth') {
    placeUnder(builder, moving, spot.block, { kind: 'mouth', mouth: spot.mouth });
  }
  if (spot.kind === 'aboveStack') placeAboveStack(builder, registry, moving, spot.top);
  if (spot.kind === 'slot') {
    popOut(builder, spot);
    setSlot(builder, spot, { block: top });
  }
  if (spot.kind === 'newStack') addStack(builder, { top, x: spot.x, y: spot.y });
}

// A whole stack dropped on empty space only changes its position, never its place in the stack order (05 §3.2).
function isWholeStackMove(project: Project, moving: MovingBlocks, spot: Spot): boolean {
  if (moving.kind !== 'existing' || spot.kind !== 'newStack') return false;
  if (placeOf(project, moving)?.kind !== 'newStack') return false;
  return !moving.justThis || project.blocks[moving.block]?.next === undefined;
}

// Builds the changes that move blocks to a spot, or undefined when they are already there (08 §6.4).
function buildMove(
  project: Project,
  registry: BlockRegistry,
  moving: MovingBlocks,
  spot: Spot,
): StepBuilder | undefined {
  const place = placeOf(project, moving);
  if (place !== undefined && spotKey(place) === spotKey(spot)) return undefined;
  const builder = startStep(project);
  if (isWholeStackMove(project, moving, spot) && spot.kind === 'newStack') {
    moveStack(builder, movingTop(moving), { x: spot.x, y: spot.y });
  } else {
    liftBlocks(builder, registry, moving);
    placeBlocks(builder, registry, moving, spot);
  }
  return builder;
}

/** The one edit step that moves blocks to a spot, or undefined when they are already there (08 §6.4). */
export function makeMoveStep(
  project: Project,
  registry: BlockRegistry,
  moving: MovingBlocks,
  spot: Spot,
): EditStep | undefined {
  const builder = buildMove(project, registry, moving, spot);
  if (builder === undefined) return undefined;
  const label = moving.kind === 'new' ? 'editor.steps.add' : 'editor.steps.move';
  return finishStep(builder, label, [movingTop(moving)]);
}

/** The project as a drop on `spot` would leave it, for the drop preview. Nothing is applied (08 §6.3). */
export function projectAfterMove(
  project: Project,
  registry: BlockRegistry,
  moving: MovingBlocks,
  spot: Spot,
): Project {
  return buildMove(project, registry, moving, spot)?.project ?? project;
}
