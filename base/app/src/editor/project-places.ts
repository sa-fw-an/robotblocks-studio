import { isList } from '@rbs/plugin-api';
import type { BlockId, Project, ProjectBlock, ProjectSlotValue, Stack } from '@rbs/plugin-api';
import { pluggedBlockId } from '@rbs/program';
import type { Spot } from '../spots';

/** Where every block sits now, as the spot it fills. A stack top fills a `newStack` spot at its position. */
export type Places = Map<BlockId, Spot>;

/** A slot's saved items: its one value, or each item of a slot that grows. */
export function slotItems(value: ProjectSlotValue): readonly ProjectSlotValue[] {
  return isList(value) ? value : [value];
}

function addSlotPlaces(places: Places, id: BlockId, slot: string, value: ProjectSlotValue): void {
  slotItems(value).forEach((item, index) => {
    const plugged = pluggedBlockId(item);
    if (plugged === undefined) return;
    const place: Spot = isList(value)
      ? { kind: 'slot', block: id, slot, index }
      : { kind: 'slot', block: id, slot };
    places.set(plugged, place);
  });
}

// The project only keeps downward links, so the places are worked out from them (05 §3.1).
export function findPlaces(project: Project): Places {
  const places: Places = new Map();
  for (const stack of project.stacks) {
    places.set(stack.top, { kind: 'newStack', x: stack.x, y: stack.y });
  }
  for (const [id, block] of Object.entries(project.blocks)) {
    if (block.next !== undefined) places.set(block.next, { kind: 'next', block: id });
    for (const [mouth, first] of Object.entries(block.inside ?? {})) {
      places.set(first, { kind: 'mouth', block: id, mouth });
    }
    for (const [slot, value] of Object.entries(block.slots ?? {})) {
      addSlotPlaces(places, id, slot, value);
    }
  }
  return places;
}

/** The block and every block under it, following `next`. */
export function listChain(
  blocks: Record<BlockId, ProjectBlock>,
  first: BlockId | undefined,
): BlockId[] {
  const chain: BlockId[] = [];
  for (let id = first; id !== undefined; id = blocks[id]?.next) chain.push(id);
  return chain;
}

/** Stacks top to bottom, then left to right: reading order, which Ctrl ↓ and tidy up follow (08 §7, §13.3). */
export function sortStacks<Placed extends Stack>(stacks: readonly Placed[]): Placed[] {
  return stacks.toSorted((first, second) => first.y - second.y || first.x - second.x);
}

/** The blocks that hold this one, nearest first: the block above it, or around it, up to the stack top. */
function listHolders(places: Places, id: BlockId): BlockId[] {
  const holders: BlockId[] = [];
  for (let place = places.get(id); place !== undefined;) {
    if (place.kind !== 'next' && place.kind !== 'mouth' && place.kind !== 'slot') break;
    holders.push(place.block);
    place = places.get(place.block);
  }
  return holders;
}

/** The top of the stack this block is in. */
export function findStackTop(places: Places, id: BlockId): BlockId {
  return listHolders(places, id).at(-1) ?? id;
}
