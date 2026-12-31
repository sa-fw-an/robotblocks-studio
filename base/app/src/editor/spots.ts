import { START_MOUTH, isList, listChain, pluggedBlockId } from '@rbs/plugin-api';
import type { BlockId, Position, Project, Shape, SlotDefinition } from '@rbs/plugin-api';
import type { Spot } from '../spots';
import type { BlockForm } from './block-form';
import { isSlotHidden, readBlockForm } from './block-form';
import { formOf, listMovingIds, movingLast, movingTop } from './moving-blocks';
import type { BlockRegistry, MovingBlocks } from './moving-blocks';
import { findPlaces, slotItems, sortStacks } from './project-places';
import type { Places } from './project-places';
import { slotWants, valueFits } from './value-fit';

// What every spot check needs: the project as it is, and what moves.
type SpotSearch = {
  project: Project;
  registry: BlockRegistry;
  places: Places;
  moving: Set<BlockId>;
  form: BlockForm;
  endsWithEnd: boolean;
  hasEmptyMouth: boolean;
};

type SlotSpot = Extract<Spot, { kind: 'slot' }>;

function hasTab(shape: Shape): boolean {
  return shape === 'command' || shape === 'holder';
}

// A spot is free if nothing is there, or only blocks that are moving away from it.
function isFree(search: SpotSearch, id: BlockId | undefined): boolean {
  return id === undefined || search.moving.has(id);
}

function mouthSpots(search: SpotSearch, holder: BlockId, mouth: string): Spot[] {
  const inside = search.project.blocks[holder]?.inside?.[mouth];
  const spot: Spot[] =
    !search.endsWithEnd || isFree(search, inside) ? [{ kind: 'mouth', block: holder, mouth }] : [];
  return [...spot, ...stackSpotsFrom(search, inside)];
}

// The spots that `spotsOf` gives for each block in the chain, in reading order. Moving blocks give none.
function spotsAlongChain(
  search: SpotSearch,
  first: BlockId | undefined,
  spotsOf: (id: BlockId, form: BlockForm) => Spot[],
): Spot[] {
  const spots: Spot[] = [];
  for (const id of listChain(search.project, first)) {
    if (search.moving.has(id)) continue;
    spots.push(...spotsOf(id, formOf(search.registry, search.project, search.places, id)));
  }
  return spots;
}

// The Values plugged into a block: one of them may have a mouth.
function pluggedInto(search: SpotSearch, id: BlockId, form: BlockForm): BlockId[] {
  return Object.keys(form.slots).flatMap((slot) => {
    const items = slotItems(search.project.blocks[id]?.slots?.[slot] ?? null);
    return items.flatMap((item) => pluggedBlockId(item) ?? []);
  });
}

// An End has no tab, so a stack ending in one only goes where nothing follows.
function stackSpotsFrom(search: SpotSearch, first: BlockId | undefined): Spot[] {
  return spotsAlongChain(search, first, (id, form) => {
    const spots = [
      ...pluggedInto(search, id, form).flatMap((value) => stackSpotsFrom(search, value)),
      ...form.mouths.flatMap((mouth) => mouthSpots(search, id, mouth)),
    ];
    const below = search.project.blocks[id]?.next;
    if (hasTab(form.shape) && (!search.endsWithEnd || isFree(search, below))) {
      spots.push({ kind: 'next', block: id });
    }
    return spots;
  });
}

function fitsSlot(search: SpotSearch, slot: SlotDefinition): boolean {
  const wants = slotWants(slot.type, (name) => search.registry.slotTypes.get(name));
  return valueFits(search.form.gives ?? 'anything', wants);
}

function slotSpotsOf(search: SpotSearch, id: BlockId, form: BlockForm): SlotSpot[] {
  // A Start's slots are read before anything runs, so a Value there would never be worked out.
  if (form.isPlaceholder || form.isPlain || form.shape === 'start') return [];
  const spots: SlotSpot[] = [];
  for (const [slot, definition] of Object.entries(form.slots)) {
    const saved = search.project.blocks[id]?.slots?.[slot];
    if (!fitsSlot(search, definition) || isSlotHidden(definition, saved)) continue;
    if (!isList(saved)) spots.push({ kind: 'slot', block: id, slot });
    else saved.forEach((_item, index) => spots.push({ kind: 'slot', block: id, slot, index }));
  }
  return spots;
}

function pluggedAt(search: SpotSearch, spot: SlotSpot): BlockId | undefined {
  const saved = search.project.blocks[spot.block]?.slots?.[spot.slot];
  if (saved === undefined) return undefined;
  const value = slotItems(saved)[spot.index ?? 0];
  return value === undefined ? undefined : pluggedBlockId(value);
}

// Values can go into the slots of any block but a Start, also of Values already in slots, however deep.
function valueSpotsFrom(search: SpotSearch, first: BlockId | undefined): Spot[] {
  return spotsAlongChain(search, first, (id, form) => [
    ...slotSpotsOf(search, id, form).flatMap((spot) => [
      spot,
      ...valueSpotsFrom(search, pluggedAt(search, spot)),
    ]),
    ...form.mouths.flatMap((mouth) =>
      valueSpotsFrom(search, search.project.blocks[id]?.inside?.[mouth]),
    ),
  ]);
}

// Above a stack: only on a loose stack whose top isn't a Start or a Value.
function aboveStackSpot(search: SpotSearch, top: BlockId): Spot[] {
  if (search.moving.has(top) || search.endsWithEnd) return [];
  const topShape = formOf(search.registry, search.project, search.places, top).shape;
  if (topShape === 'start' || topShape === 'value' || topShape === 'yes-no') return [];
  if (search.form.shape === 'start' && !search.hasEmptyMouth) return [];
  return [{ kind: 'aboveStack', top }];
}

function spotsInStack(search: SpotSearch, top: BlockId): Spot[] {
  const shape = search.form.shape;
  if (shape === 'value' || shape === 'yes-no') return valueSpotsFrom(search, top);
  if (shape === 'start') return aboveStackSpot(search, top);
  return [...aboveStackSpot(search, top), ...stackSpotsFrom(search, top)];
}

function readMovingForm(
  project: Project,
  registry: BlockRegistry,
  places: Places,
  moving: MovingBlocks,
): Pick<SpotSearch, 'form' | 'endsWithEnd' | 'hasEmptyMouth'> {
  const blocks = moving.kind === 'new' ? moving.blocks : project.blocks;
  const top = movingTop(moving);
  const last = movingLast(blocks, moving);
  const findBlock = (name: string) => registry.blocks.get(name);
  const read = (id: BlockId): BlockForm => {
    const block = blocks[id];
    if (block === undefined) throw new Error(`There is no block with the id ${id}`);
    return readBlockForm(findBlock, block, places.get(id)?.kind === 'slot');
  };
  return {
    form: read(top),
    endsWithEnd: read(last).shape === 'end',
    hasEmptyMouth: blocks[top]?.inside?.[START_MOUTH] === undefined,
  };
}

/** Every valid spot for the moving blocks, in reading order, ending with a new stack at `newStackAt`. */
export function findSpots(
  project: Project,
  registry: BlockRegistry,
  moving: MovingBlocks,
  newStackAt: Position,
): Spot[] {
  const places = findPlaces(project);
  const search: SpotSearch = {
    project,
    registry,
    places,
    moving: listMovingIds(project, moving),
    ...readMovingForm(project, registry, places, moving),
  };
  const tops = sortStacks(project.stacks).map((stack) => stack.top);
  const spots = tops.flatMap((top) => spotsInStack(search, top));
  return [...spots, { kind: 'newStack', x: newStackAt.x, y: newStackAt.y }];
}
