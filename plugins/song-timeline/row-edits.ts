import { isList, listChain, makeIdMaker, newStacksStep, pluggedBlockId } from '@rbs/plugin-api';
import type {
  BlockId,
  Change,
  EditStep,
  NewBlock,
  Project,
  ProjectBlock,
  ProjectSlotValue,
} from '@rbs/plugin-api';
import { lastGap } from './read-rows';
import type { Box, Row } from './read-rows';
import { ACTION_BLOCK, DO_BLOCK, listWhole, REPEAT_BLOCK, START_BLOCK } from './song-blocks';

/** An edit step, and the first block of the box to choose after it. */
export type RowEdit = { step: EditStep; chosen: BlockId | undefined };

// Without its own list, a `do` block shows an input nobody asked for.
function doBlock(name: string) {
  return { name: DO_BLOCK, slots: { name, inputs: [] } };
}

type NewBlocks = Record<BlockId, ProjectBlock>;

const ID_START = 'st';
// A first note to hear, as the note in the palette: sol 4, a quarter long.
const FIRST_NOTE: NewBlock = { name: 'music.note', inside: { do: [{ name: 'music.pitch' }] } };

function makeStep(key: string, changes: Change[], chosen: BlockId | undefined): RowEdit {
  const focus = chosen === undefined ? [] : [chosen];
  return { step: { label: `song-timeline.steps.${key}`, source: 'tool', changes, focus }, chosen };
}

function nextChange(project: Project, id: BlockId, after: BlockId | undefined): Change[] {
  const before = project.blocks[id]?.next;
  return before === after
    ? []
    : [{ kind: 'setLink', parent: id, place: { kind: 'next' }, before, after }];
}

// Makes `chain` the row's blocks, top to bottom. `added` are the blocks that are new, with the ones inside them.
function writeChain(
  project: Project,
  row: Row,
  chain: readonly BlockId[],
  added: NewBlocks = {},
): Change[] {
  const { block: parent, mouth } = row.mouth;
  const nextOf = new Map(chain.map((id, index) => [id, chain[index + 1]]));
  const adds = Object.entries(added).map(([id, block]): Change => {
    const next = nextOf.get(id);
    return { kind: 'addBlock', id, block: next === undefined ? block : { ...block, next } };
  });
  const links = chain.flatMap((id) =>
    added[id] === undefined ? nextChange(project, id, nextOf.get(id)) : [],
  );
  const [before, after] = [row.chain[0], chain[0]];
  const place = { kind: 'mouth', mouth } as const;
  const first: Change[] =
    before === after ? [] : [{ kind: 'setLink', parent, place, before, after }];
  return [...adds, ...links, ...first];
}

function removeChanges(project: Project, ids: readonly BlockId[]): Change[] {
  return ids.flatMap((id): Change[] => {
    const block = project.blocks[id];
    return block === undefined ? [] : [{ kind: 'removeBlock', id, block }];
  });
}

// Settings stay where they are: what goes in a gap goes right in front of the next box, so after the settings there.
function indexOfGap(row: Row, gap: number): number {
  const box = row.boxes[Math.min(gap, lastGap(row))];
  return box === undefined ? row.end : row.chain.indexOf(box.id);
}

function insertAt(chain: readonly BlockId[], index: number, ids: readonly BlockId[]): BlockId[] {
  return chain.toSpliced(index, 0, ...ids);
}

/** Moves a box to a gap of its row. Undefined when that is where it is, or when nothing may go there. */
export function moveBox(project: Project, row: Row, box: Box, gap: number): RowEdit | undefined {
  const from = row.boxes.indexOf(box);
  if (box.isLast || gap === from || gap === from + 1 || gap > lastGap(row)) return undefined;
  const next = row.boxes[gap];
  const rest = row.chain.filter((id) => !box.blocks.includes(id));
  const removedBefore = row.chain.slice(0, row.end).filter((id) => box.blocks.includes(id)).length;
  const index = next === undefined ? row.end - removedBefore : rest.indexOf(next.id);
  const changes = writeChain(project, row, insertAt(rest, index, box.blocks));
  return makeStep('move', changes, box.id);
}

/** How many settings stand above a box, so it plays with them. Without a box, above the row's end. */
export function settingsAbove(row: Row, box: Box | undefined): number {
  const at = box === undefined ? row.end : row.chain.indexOf(box.id);
  return row.settings.filter((id) => row.chain.indexOf(id) < at).length;
}

function wrapInRepeat(project: Project, row: Row, box: Box, times: number): RowEdit {
  const repeat = makeIdMaker(project, ID_START)();
  const chain = row.chain.map((id) => (id === box.id ? repeat : id));
  const block = { name: REPEAT_BLOCK, slots: { times }, inside: { do: box.id } };
  const changes = writeChain(project, row, chain, { [repeat]: block });
  return makeStep('repeat', [...nextChange(project, box.id, undefined), ...changes], repeat);
}

function unwrapRepeat(project: Project, row: Row, repeat: BlockId): RowEdit {
  const inside = listChain(project, project.blocks[repeat]?.inside?.do);
  const chain = row.chain.flatMap((id) => (id === repeat ? inside : [id]));
  const changes = [...writeChain(project, row, chain), ...removeChanges(project, [repeat])];
  return makeStep('repeat', changes, inside[0]);
}

/** Makes a part play this many times: with a `repeat` around it, or without one for 1. Undefined when it plays that often already. */
export function repeatBox(
  project: Project,
  row: Row,
  box: Box,
  times: number,
): RowEdit | undefined {
  if (times === box.times) return undefined;
  if (box.repeat === undefined) return wrapInRepeat(project, row, box, times);
  if (times === 1) return unwrapRepeat(project, row, box.repeat);
  const before = project.blocks[box.repeat]?.slots?.times;
  const change: Change = { kind: 'setSlot', id: box.repeat, slot: 'times', before, after: times };
  return makeStep('repeat', [change], box.id);
}

function copySlot(
  value: ProjectSlotValue,
  newIds: ReadonlyMap<BlockId, BlockId>,
): ProjectSlotValue {
  if (isList(value)) return value.map((item) => copySlot(item, newIds));
  const plugged = newIds.get(pluggedBlockId(value) ?? '');
  return plugged === undefined ? value : { block: plugged };
}

function copyBlock(block: ProjectBlock, newIds: ReadonlyMap<BlockId, BlockId>): ProjectBlock {
  const { slots, inside, next, ...rest } = block;
  const copy: ProjectBlock = { ...rest };
  if (slots !== undefined) {
    copy.slots = Object.fromEntries(
      Object.entries(slots).map(([slot, value]) => [slot, copySlot(value, newIds)]),
    );
  }
  if (inside !== undefined) {
    copy.inside = Object.fromEntries(
      Object.entries(inside).map(([mouth, id]) => [mouth, newIds.get(id) ?? id]),
    );
  }
  const newNext = newIds.get(next ?? '');
  if (newNext !== undefined) copy.next = newNext;
  return copy;
}

/** Puts a copy of a box right after it. A copied part plays the same action. */
export function copyBox(project: Project, row: Row, box: Box): RowEdit | undefined {
  if (box.isLast) return undefined;
  const makeId = makeIdMaker(project, ID_START);
  const newIds = new Map(listWhole(project, box.blocks).map((id) => [id, makeId()]));
  const added: NewBlocks = {};
  for (const [id, newId] of newIds) {
    const block = project.blocks[id];
    if (block !== undefined) added[newId] = copyBlock(block, newIds);
  }
  const copies = box.blocks.flatMap((id) => newIds.get(id) ?? []);
  const after = row.chain.indexOf(box.blocks.at(-1) ?? box.id) + 1;
  const changes = writeChain(project, row, insertAt(row.chain, after, copies), added);
  return makeStep('copy', changes, copies[0]);
}

/** Takes a box out of the song. The action of a part stays in the project. */
export function removeBox(project: Project, row: Row, box: Box): RowEdit {
  const chain = row.chain.filter((id) => !box.blocks.includes(id));
  const removed = removeChanges(project, listWhole(project, box.blocks));
  const at = row.boxes.indexOf(box);
  const nearest = row.boxes[at + 1] ?? row.boxes[at - 1];
  return makeStep(
    'remove',
    [...writeChain(project, row, chain), ...removed],
    nearest?.id ?? row.start,
  );
}

function newActionBlock(name: string, blocks: NewBlock[]): NewBlock {
  return { name: ACTION_BLOCK, slots: { name }, inside: { do: blocks } };
}

/** Puts a part in a gap of a row. With `isNew` it also makes its action, with a first note in it. */
export function addPart(
  project: Project,
  { row, gap, name, isNew }: { row: Row; gap: number; name: string; isNew: boolean },
): RowEdit {
  const id = makeIdMaker(project, ID_START)();
  const chain = insertAt(row.chain, indexOfGap(row, gap), [id]);
  const added = { [id]: doBlock(name) };
  const action = newActionBlock(name, [FIRST_NOTE]);
  const stacks = { label: '', idStart: ID_START, stacks: [[action]] };
  const actionChanges = isNew ? newStacksStep(project, stacks).changes : [];
  return makeStep('add', [...writeChain(project, row, chain, added), ...actionChanges], id);
}

/** A first Start block that plays a first part, for a project without one. */
export function startSong(project: Project, name: string): RowEdit {
  const start: NewBlock = {
    name: START_BLOCK,
    inside: { do: [doBlock(name)] },
  };
  const stacks = [[start], [newActionBlock(name, [FIRST_NOTE])]];
  const { changes } = newStacksStep(project, { label: '', idStart: ID_START, stacks });
  const part = changes.find(
    (change) => change.kind === 'addBlock' && change.block.name === DO_BLOCK,
  );
  return makeStep('add', changes, part?.kind === 'addBlock' ? part.id : undefined);
}

/** Moves a box's blocks into a new action, and puts a `do` in their place. */
export function makePart(project: Project, row: Row, box: Box, name: string): RowEdit {
  const id = makeIdMaker(project, ID_START)();
  const chain = row.chain.flatMap((each) => {
    if (each === box.id) return [id];
    return box.blocks.includes(each) ? [] : [each];
  });
  const stacks = [[{ name: ACTION_BLOCK, slots: { name } }]];
  const action = newStacksStep(project, { label: '', idStart: ID_START, stacks });
  const [top = ''] = action.focus;
  const changes: Change[] = [
    ...nextChange(project, box.blocks.at(-1) ?? box.id, undefined),
    ...writeChain(project, row, chain, { [id]: doBlock(name) }),
    ...action.changes,
    { kind: 'setLink', parent: top, place: { kind: 'mouth', mouth: 'do' }, after: box.id },
  ];
  return makeStep('makePart', changes, id);
}
