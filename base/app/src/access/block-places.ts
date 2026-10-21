import type {
  BlockDefinition,
  BlockId,
  PlainValue,
  Project,
  ProjectBlock,
  ProjectSlotValue,
  Stack,
} from '@rbs/plugin-api';
import { pluggedBlockId } from '@rbs/program';

/** Finds a block's definition by full name, or undefined for a placeholder (05 §9). */
export type FindBlock = (fullName: string) => BlockDefinition | undefined;

/** The block a block sits in: in one of its mouths, or plugged into one of its slots. */
export type Holder = { block: BlockId; mouth: string } | { block: BlockId; slot: string };

/** Where one block sits, for the keyboard and for screen readers (08 §13.3, §14). */
export type BlockPlace = {
  stackTop: BlockId;
  // Undefined for the blocks of a stack's own top row.
  holder: Holder | undefined;
  // The blocks in the same row: one stack, one mouth, or the Values plugged into one block.
  row: BlockId[];
  // 1 for a stack's top row, one more for each mouth or slot it is inside (aria-level).
  level: number;
};

/** A block's mouths, in definition order. A Start's one mouth is `do` (04 §4.3). */
export function listMouths(block: ProjectBlock, definition: BlockDefinition | undefined): string[] {
  if (definition === undefined) return Object.keys(block.inside ?? {});
  if (definition.shape === 'start') return ['do'];
  return 'mouths' in definition ? [...(definition.mouths ?? [])] : [];
}

/** A block's slots, in definition order (04 §9.1). */
export function listSlots(block: ProjectBlock, definition: BlockDefinition | undefined): string[] {
  return Object.keys(definition?.slots ?? block.slots ?? {});
}

/** True for the list a slot that grows holds (04 §5.5). */
export function isList(value: ProjectSlotValue): value is readonly PlainValue[] {
  return Array.isArray(value);
}

/** The Values plugged into one slot. A slot that grows can hold several (04 §5.5). */
export function listPlugged(block: ProjectBlock, slot: string): BlockId[] {
  const value = block.slots?.[slot];
  if (value === undefined) return [];
  const items: readonly ProjectSlotValue[] = isList(value) ? value : [value];
  return items.flatMap((item) => pluggedBlockId(item) ?? []);
}

function listRow(project: Project, first: BlockId): BlockId[] {
  const row: BlockId[] = [];
  for (let id: BlockId | undefined = first; id !== undefined; id = project.blocks[id]?.next) {
    row.push(id);
  }
  return row;
}

type Walk = { project: Project; findBlock: FindBlock; places: Map<BlockId, BlockPlace> };

function addInside(walk: Walk, id: BlockId, place: BlockPlace): void {
  const block = walk.project.blocks[id];
  if (block === undefined) return;
  const definition = walk.findBlock(block.name);
  for (const mouth of listMouths(block, definition)) {
    const first = block.inside?.[mouth];
    if (first === undefined) continue;
    const row = listRow(walk.project, first);
    addRow(walk, row, { ...place, holder: { block: id, mouth }, row, level: place.level + 1 });
  }
  const slots = listSlots(block, definition);
  const plugged = slots.flatMap((slot) =>
    listPlugged(block, slot).map((value) => ({ slot, value })),
  );
  const row = plugged.map(({ value }) => value);
  for (const { slot, value } of plugged) {
    addRow(walk, [value], { ...place, holder: { block: id, slot }, row, level: place.level + 1 });
  }
}

// Places go in reading order: a block, then what is inside it, then the block below.
function addRow(walk: Walk, ids: BlockId[], place: BlockPlace): void {
  for (const id of ids) {
    walk.places.set(id, place);
    addInside(walk, id, place);
  }
}

/** Where every block in the project sits, in reading order. Worked out again for each new project object. */
export function mapPlaces(project: Project, findBlock: FindBlock): Map<BlockId, BlockPlace> {
  const walk: Walk = { project, findBlock, places: new Map() };
  for (const stack of project.stacks) {
    const row = listRow(project, stack.top);
    addRow(walk, row, { stackTop: stack.top, holder: undefined, row, level: 1 });
  }
  return walk.places;
}

/** Stacks top to bottom, then left to right: the order Ctrl ↓ walks (08 §13.3). */
export function sortStacks(stacks: readonly Stack[]): Stack[] {
  return stacks.toSorted((first, second) => first.y - second.y || first.x - second.x);
}
