import type {
  BlockDefinition,
  BlockId,
  EditStep,
  Position,
  Project,
  ProjectBlock,
  ProjectSlotValue,
} from '@rbs/plugin-api';
import { markStack } from '@rbs/program';
import { makeBlockId } from './fragments';
import { liftBlocks, movingTop } from './moving-blocks';
import type { BlockRegistry, MovingBlocks } from './moving-blocks';
import { findPlaces } from './project-places';
import { addStack, finishStep, moveStack, removeBlock, startStep } from './step-builder';
import type { StepBuilder } from './step-builder';

/** A few blocks outside the project, with their top: dragged from a palette. */
export type LooseBlocks = { top: BlockId; blocks: Record<BlockId, ProjectBlock> };

/** One new block as a palette gives it: every slot holds its default (08 §5). */
export function makeNewBlock(
  fullName: string,
  definition: BlockDefinition,
  project: Project,
): LooseBlocks {
  const slots: Record<string, ProjectSlotValue> = {};
  for (const [name, slot] of Object.entries(definition.slots ?? {})) {
    slots[name] =
      slot.many === undefined
        ? slot.default
        : Array.from({ length: slot.many.count }, () => slot.default);
  }
  const block: ProjectBlock =
    Object.keys(slots).length > 0 ? { name: fullName, slots } : { name: fullName };
  let id = makeBlockId();
  while (id in project.blocks) id = makeBlockId();
  return { top: id, blocks: { [id]: block } };
}

function removeMoving(builder: StepBuilder, registry: BlockRegistry, moving: MovingBlocks): void {
  liftBlocks(builder, registry, moving);
  const ids = new Set<BlockId>();
  markStack(builder.project, movingTop(moving), ids);
  for (const id of ids) removeBlock(builder, id);
}

/** Deletes the moving blocks as one edit step (08 §8). */
export function makeDeleteStep(
  project: Project,
  registry: BlockRegistry,
  moving: MovingBlocks,
): EditStep {
  const builder = startStep(project);
  removeMoving(builder, registry, moving);
  return finishStep(builder, 'editor.steps.delete', [movingTop(moving)]);
}

/** Deletes each block with the blocks below it, all as one edit step: a selection (08 §8). */
export function makeDeleteManyStep(
  project: Project,
  registry: BlockRegistry,
  tops: readonly BlockId[],
): EditStep {
  const builder = startStep(project);
  for (const top of tops) {
    removeMoving(builder, registry, { kind: 'existing', block: top, justThis: false });
  }
  return finishStep(builder, 'editor.steps.delete', [...tops]);
}

/** Moves each block, with the blocks below it, to a new stack at its new place, all as one edit step. Nothing snaps (08 §8). */
export function makeGroupMoveStep(
  project: Project,
  registry: BlockRegistry,
  moves: readonly { top: BlockId; to: Position }[],
): EditStep {
  const builder = startStep(project);
  const places = findPlaces(project);
  for (const { top, to } of moves) {
    if (places.get(top)?.kind === 'newStack') {
      moveStack(builder, top, to);
      continue;
    }
    liftBlocks(builder, registry, { kind: 'existing', block: top, justThis: false });
    addStack(builder, { top, x: to.x, y: to.y });
  }
  return finishStep(
    builder,
    'editor.steps.move',
    moves.map((move) => move.top),
  );
}
