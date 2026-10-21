import type {
  BlockId,
  Change,
  EditStep,
  LinkPlace,
  Position,
  Project,
  ProjectBlock,
  ProjectSlotValue,
  Stack,
} from '@rbs/plugin-api';
import { isGrowing } from './project-places';

// Builds one edit step. Each change is also made on a copy, so the next change knows its `before` (05 §4.1).
export type StepBuilder = { project: Project; changes: Change[] };

export function startStep(project: Project): StepBuilder {
  return { project: structuredClone(project), changes: [] };
}

export function finishStep(builder: StepBuilder, label: string, focus: BlockId[]): EditStep {
  return { label, source: 'user', changes: builder.changes, focus };
}

export function getBlock(builder: StepBuilder, id: BlockId): ProjectBlock {
  const block = builder.project.blocks[id];
  if (block === undefined) throw new Error(`There is no block with the id ${id}`);
  return block;
}

function writeLink(block: ProjectBlock, place: LinkPlace, child: BlockId | undefined): void {
  if (place.kind === 'next') {
    if (child === undefined) delete block.next;
    else block.next = child;
    return;
  }
  const others = Object.entries(block.inside ?? {}).filter(([mouth]) => mouth !== place.mouth);
  const inside = Object.fromEntries(
    child === undefined ? others : [...others, [place.mouth, child]],
  );
  // An empty `inside` is left out, as the Program does, so later `before`s match.
  if (Object.keys(inside).length === 0) delete block.inside;
  else block.inside = inside;
}

export function readLink(block: ProjectBlock, place: LinkPlace): BlockId | undefined {
  return place.kind === 'next' ? block.next : block.inside?.[place.mouth];
}

export function setLink(
  builder: StepBuilder,
  parent: BlockId,
  place: LinkPlace,
  child: BlockId | undefined,
): void {
  const block = getBlock(builder, parent);
  const before = readLink(block, place);
  builder.changes.push({ kind: 'setLink', parent, place, before, after: child });
  writeLink(block, place, child);
}

export function readSlot(block: ProjectBlock, slot: string, index?: number): ProjectSlotValue {
  const saved = block.slots?.[slot];
  if (saved === undefined) throw new Error(`${block.name} has no saved value for ${slot}`);
  if (index === undefined) return saved;
  if (!isGrowing(saved)) throw new Error(`${block.name}'s ${slot} is not a slot that grows`);
  const item = saved[index];
  if (item === undefined) throw new Error(`${block.name}'s ${slot} has no item ${index}`);
  return item;
}

// A slot that grows is saved as one list, so changing one item sets the whole list (04 §5.5).
export function setSlot(
  builder: StepBuilder,
  place: { block: BlockId; slot: string; index?: number },
  value: ProjectSlotValue,
): void {
  const block = getBlock(builder, place.block);
  const before = readSlot(block, place.slot);
  let after = value;
  if (place.index !== undefined && isGrowing(before)) {
    after = before.map((item, index) => (index === place.index ? value : item));
  }
  builder.changes.push({ kind: 'setSlot', id: place.block, slot: place.slot, before, after });
  block.slots = { ...block.slots, [place.slot]: structuredClone(after) };
}

export function addBlock(builder: StepBuilder, id: BlockId, block: ProjectBlock): void {
  builder.changes.push({ kind: 'addBlock', id, block: structuredClone(block) });
  builder.project.blocks[id] = structuredClone(block);
}

export function removeBlock(builder: StepBuilder, id: BlockId): void {
  const block = getBlock(builder, id);
  builder.changes.push({ kind: 'removeBlock', id, block });
  builder.project.blocks = Object.fromEntries(
    Object.entries(builder.project.blocks).filter(([otherId]) => otherId !== id),
  );
}

// A new stack goes at the end of the stack order unless a place is given (05 §3.2).
export function addStack(builder: StepBuilder, stack: Stack, index?: number): void {
  const at = index ?? builder.project.stacks.length;
  builder.changes.push({ kind: 'addStack', index: at, stack: { ...stack } });
  builder.project.stacks.splice(at, 0, { ...stack });
}

export function findStack(builder: StepBuilder, top: BlockId): { index: number; stack: Stack } {
  const index = builder.project.stacks.findIndex((stack) => stack.top === top);
  const stack = builder.project.stacks[index];
  if (stack === undefined) throw new Error(`No stack starts with block ${top}`);
  return { index, stack };
}

export function removeStack(builder: StepBuilder, top: BlockId): { index: number; stack: Stack } {
  const found = findStack(builder, top);
  builder.changes.push({ kind: 'removeStack', index: found.index, stack: { ...found.stack } });
  builder.project.stacks.splice(found.index, 1);
  return found;
}

export function moveStack(builder: StepBuilder, top: BlockId, after: Position): void {
  const { stack } = findStack(builder, top);
  builder.changes.push({ kind: 'moveStack', top, before: { x: stack.x, y: stack.y }, after });
  stack.x = after.x;
  stack.y = after.y;
}
