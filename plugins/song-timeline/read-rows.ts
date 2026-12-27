import { listBlocksFrom, listChain } from '@rbs/plugin-api';
import type { BlockId, Project } from '@rbs/plugin-api';
import {
  calledAction,
  listMouth,
  listStarts,
  REPEAT_BLOCK,
  startMouth,
  typedTimes,
} from './song-blocks';
import type { Definitions, Mouth } from './song-blocks';
import { SAME_TIME_SECONDS } from './song-times';
import type { Length, SongTimes } from './song-times';

/** One thing in a row that lasts: a part, or other blocks that stand together. */
export type Box = {
  // Its first block. It names the box while its blocks stay.
  id: BlockId;
  // Its blocks in the row, top to bottom.
  blocks: readonly BlockId[];
  // The actions it plays, one after another. Empty for other blocks.
  parts: readonly string[];
  // How many times it plays; a number only for parts.
  times: number;
  // The `repeat` around its parts, when it has one.
  repeat: BlockId | undefined;
  // It holds a block nothing can go below, like `forever`.
  isLast: boolean;
  // How long it lasts. Undefined when it hasn't been timed, or was never reached.
  length: Length | undefined;
};

/** One Start's song. `settings` are the blocks between the boxes, which take no time. */
export type Row = {
  start: BlockId;
  mouth: Mouth;
  boxes: readonly Box[];
  settings: readonly BlockId[];
  // Every block in the mouth, top to bottom.
  chain: readonly BlockId[];
  // How many of the blocks new ones can go after: all but one like `stop`, as nothing goes below it.
  end: number;
};

type Reading = { project: Project; definitions: Definitions; times: SongTimes };

function namesOf(project: Project, ids: readonly BlockId[]): string[] | undefined {
  const names = ids.map((id) => calledAction(project.blocks[id]));
  return names.every((name) => name !== undefined) ? names : undefined;
}

function readPart({ project, times }: Reading, id: BlockId): Box | undefined {
  const block = project.blocks[id];
  if (block === undefined) return undefined;
  const box = { id, blocks: [id], isLast: false, length: times.lengths.get(id) };
  const name = calledAction(block);
  if (name !== undefined) return { ...box, parts: [name], times: 1, repeat: undefined };
  if (block.name !== REPEAT_BLOCK) return undefined;
  const inside = listChain(project, block.inside?.do);
  const parts = namesOf(project, inside);
  const count = typedTimes(block);
  if (parts === undefined || parts.length === 0 || count === undefined) return undefined;
  const once = joinLengths(inside.map((each) => times.lengths.get(each)));
  // A `repeat` nobody has timed yet, as the timeline just made it, lasts as its parts do.
  const length = box.length ?? (typeof once === 'number' ? once * count : once);
  return { ...box, length, parts, times: count, repeat: id };
}

// Whether another block of the same kind lasts, as for a copy made while the song plays.
function hasLastingTwin({ project, times }: Reading, id: BlockId): boolean {
  const name = project.blocks[id]?.name;
  return [...times.lengths].some(
    ([other, length]) =>
      project.blocks[other]?.name === name &&
      (typeof length !== 'number' || length > SAME_TIME_SECONDS),
  );
}

// A block nobody has timed yet lasts when it is a part, holds other blocks, or is like one that does.
function lasts(reading: Reading, id: BlockId, isPart: boolean): boolean {
  const { project, times } = reading;
  const length = times.lengths.get(id);
  if (length === undefined)
    return isPart || project.blocks[id]?.inside !== undefined || hasLastingTwin(reading, id);
  return typeof length !== 'number' || length > SAME_TIME_SECONDS;
}

function isLastBlock({ project, definitions }: Reading, id: BlockId): boolean {
  return definitions.get(project.blocks[id]?.name ?? '')?.shape === 'end';
}

function joinLengths(lengths: readonly (Length | undefined)[]): Length | undefined {
  const measured = lengths.filter((length) => length !== undefined);
  if (measured.length === 0) return undefined;
  const unended = measured.find((length) => typeof length !== 'number');
  return unended ?? measured.reduce<number>((sum, each) => sum + Number(each), 0);
}

function boxOfBlocks(reading: Reading, blocks: readonly BlockId[]): Box[] {
  const [id] = blocks;
  if (id === undefined) return [];
  const length = joinLengths(blocks.map((block) => reading.times.lengths.get(block)));
  const isLast = blocks.some((block) => isLastBlock(reading, block));
  return [{ id, blocks, parts: [], times: 1, repeat: undefined, isLast, length }];
}

// Blocks that last and stand together are one box, with the settings between them inside it.
function readBoxes(reading: Reading, chain: readonly BlockId[]): Box[] {
  const boxes: Box[] = [];
  let together: BlockId[] = [];
  let settings: BlockId[] = [];
  const endTogether = () => {
    boxes.push(...boxOfBlocks(reading, together));
    together = [];
    settings = [];
  };
  for (const id of chain) {
    const part = readPart(reading, id);
    if (!lasts(reading, id, part !== undefined)) settings.push(id);
    else if (part !== undefined) {
      endTogether();
      boxes.push(part);
    } else {
      if (together.length > 0) together.push(...settings);
      together.push(id);
      settings = [];
    }
  }
  endTogether();
  return boxes;
}

// The mouth the last silent run found, while its block still hangs in the Start.
function mouthOf({ project, times }: Reading, start: BlockId): Mouth {
  const home = times.homes.get(start);
  const isThere = listBlocksFrom(project, start).some(({ id }) => id === home?.block);
  return home !== undefined && isThere ? home : startMouth(start);
}

/** The song as rows of boxes, one row for each Start. */
export function readRows(reading: Reading): Row[] {
  return listStarts(reading.project).map((start) => {
    const mouth = mouthOf(reading, start);
    const chain = listMouth(reading.project, mouth);
    const boxes = readBoxes(reading, chain);
    const boxed = new Set(boxes.flatMap(({ blocks }) => blocks));
    const settings = chain.filter((id) => !boxed.has(id));
    const hasLast = settings.some((id) => isLastBlock(reading, id));
    return { start, mouth, boxes, settings, chain, end: chain.length - (hasLast ? 1 : 0) };
  });
}

/** The row and the box this block is in. A box keeps being found by any of its blocks, as two that touch become one. */
export function findBox(rows: readonly Row[], id: BlockId | undefined) {
  if (id === undefined) return undefined;
  for (const row of rows) {
    const index = row.boxes.findIndex(({ blocks }) => blocks.includes(id));
    const box = row.boxes[index];
    if (box !== undefined) return { row, box, index };
  }
  return undefined;
}

/** The last gap of a row, counted from 0 before its first box. No box goes after one like `forever`. */
export function lastGap({ boxes }: Row): number {
  return boxes.length - (boxes.at(-1)?.isLast === true ? 1 : 0);
}
