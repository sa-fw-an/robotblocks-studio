import type {
  BlockDefinition,
  BlockId,
  EditStep,
  Project,
  ProjectBlock,
  ProjectSlotValue,
} from '@rbs/plugin-api';
import { markStack } from '@rbs/program';
import { makeBlockId } from './fragments';
import { liftBlocks } from './moving-blocks';
import type { BlockRegistry, MovingBlocks } from './moving-blocks';
import { finishStep, removeBlock, startStep } from './step-builder';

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

/** The project as it would be copied for "just this block": the block without the blocks below it (08 §8). */
export function withoutBlocksBelow(project: Project, block: BlockId): Project {
  const found = project.blocks[block];
  if (found?.next === undefined) return project;
  const alone = { ...found };
  delete alone.next;
  return { ...project, blocks: { ...project.blocks, [block]: alone } };
}

/** Deletes the moving blocks as one edit step (08 §8). */
export function makeDeleteStep(
  project: Project,
  registry: BlockRegistry,
  moving: MovingBlocks,
): EditStep {
  const builder = startStep(project);
  liftBlocks(builder, registry, moving);
  const top = moving.kind === 'new' ? moving.top : moving.block;
  const ids = new Set<BlockId>();
  markStack(builder.project, top, ids);
  for (const id of ids) removeBlock(builder, id);
  return finishStep(builder, 'editor.steps.delete', [top]);
}
