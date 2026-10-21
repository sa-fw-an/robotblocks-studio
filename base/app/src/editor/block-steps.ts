import type {
  BlockDefinition,
  BlockId,
  EditStep,
  Position,
  Project,
  ProjectBlock,
  ProjectSlotValue,
} from '@rbs/plugin-api';
import { pluggedBlockId } from '@rbs/program';
import { collectBlocks, liftBlocks } from './moving-blocks';
import type { BlockRegistry, MovingBlocks } from './moving-blocks';
import { isGrowing } from './project-places';
import { addBlock, addStack, finishStep, removeBlock, startStep } from './step-builder';

/** A few blocks outside the project, with their top: dragged from a palette, copied, or in the trash. */
export type LooseBlocks = { top: BlockId; blocks: Record<BlockId, ProjectBlock> };

const ID_LETTERS = 'abcdefghijklmnopqrstuvwxyz0123456789';
const ID_LENGTH = 6;

// Ids are short, random and unique only inside one project (05 §3.1).
function makeBlockId(taken: Set<BlockId>): BlockId {
  for (;;) {
    const numbers = crypto.getRandomValues(new Uint8Array(ID_LENGTH));
    const id = [...numbers].map((number) => ID_LETTERS[number % ID_LETTERS.length]).join('');
    if (!taken.has(id)) return id;
  }
}

function renameSlotValue(value: ProjectSlotValue, newIds: Map<BlockId, BlockId>): ProjectSlotValue {
  if (isGrowing(value)) return value.map((item) => renameSlotValue(item, newIds));
  const plugged = pluggedBlockId(value);
  return plugged === undefined ? value : { block: newIds.get(plugged) ?? plugged };
}

function renameLinks(block: ProjectBlock, newIds: Map<BlockId, BlockId>): ProjectBlock {
  const renamed: ProjectBlock = structuredClone(block);
  if (block.next !== undefined) renamed.next = newIds.get(block.next) ?? block.next;
  if (block.inside !== undefined) {
    renamed.inside = Object.fromEntries(
      Object.entries(block.inside).map(([mouth, id]) => [mouth, newIds.get(id) ?? id]),
    );
  }
  if (block.slots !== undefined) {
    renamed.slots = Object.fromEntries(
      Object.entries(block.slots).map(([slot, value]) => [slot, renameSlotValue(value, newIds)]),
    );
  }
  return renamed;
}

/** The same blocks with new ids that the project doesn't use yet, as paste does (05 §10). */
export function giveNewIds(loose: LooseBlocks, project: Project): LooseBlocks {
  const taken = new Set(Object.keys(project.blocks));
  const newIds = new Map<BlockId, BlockId>();
  for (const id of Object.keys(loose.blocks)) {
    const newId = makeBlockId(taken);
    taken.add(newId);
    newIds.set(id, newId);
  }
  const blocks = Object.fromEntries(
    Object.entries(loose.blocks).map(([id, block]) => [
      newIds.get(id) ?? id,
      renameLinks(block, newIds),
    ]),
  );
  return { top: newIds.get(loose.top) ?? loose.top, blocks };
}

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
  return giveNewIds({ top: 'new', blocks: { new: block } }, project);
}

/** Copies a block and everything below it, or just the block with what is inside it (08 §8). */
export function copyBlocks(project: Project, block: BlockId, justThis: boolean): LooseBlocks {
  const ids = collectBlocks(project.blocks, block, justThis);
  const blocks = Object.fromEntries(
    [...ids].flatMap((id) => {
      const found = project.blocks[id];
      return found === undefined ? [] : [[id, structuredClone(found)]];
    }),
  );
  const top = blocks[block];
  if (justThis && top !== undefined) delete top.next;
  return { top: block, blocks };
}

/** Adds blocks as a new stack at a position: one edit step for paste, duplicate and restore (08 §8, §9). */
export function makeAddStep(
  project: Project,
  loose: LooseBlocks,
  at: Position,
  label: string,
): EditStep {
  const builder = startStep(project);
  for (const [id, block] of Object.entries(loose.blocks)) addBlock(builder, id, block);
  addStack(builder, { top: loose.top, x: at.x, y: at.y });
  return finishStep(builder, label, [loose.top]);
}

/** Deletes the moving blocks as one edit step, and gives back what was deleted, for the trash (08 §9). */
export function makeDeleteStep(
  project: Project,
  registry: BlockRegistry,
  moving: MovingBlocks,
): { step: EditStep; deleted: LooseBlocks } {
  const builder = startStep(project);
  liftBlocks(builder, registry, moving);
  const top = moving.kind === 'new' ? moving.top : moving.block;
  const ids = collectBlocks(builder.project.blocks, top, false);
  const blocks: Record<BlockId, ProjectBlock> = {};
  for (const id of ids) {
    const block = builder.project.blocks[id];
    if (block !== undefined) blocks[id] = structuredClone(block);
    removeBlock(builder, id);
  }
  return { step: finishStep(builder, 'editor.steps.delete', [top]), deleted: { top, blocks } };
}
