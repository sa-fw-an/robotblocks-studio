import { isList, pluggedBlockId } from '@rbs/plugin-api';
import type { BlockId, Change, Project, ProjectBlock, Stack } from '@rbs/plugin-api';
import { markStack } from '../src/links';

/** Gives a whole number from 0 up to, but not with, `below`. */
export type Random = (below: number) => number;

// A small seeded source, so a failure happens again: the numbers are the usual Lehmer ones.
export function makeRandom(seed: number): Random {
  let state = seed;
  return (below) => {
    state = (state * 48271) % 2147483647;
    return state % below;
  };
}

type Making = { project: Project; id: string; random: Random };

const DO = { kind: 'mouth', mouth: 'do' } as const;
const NEXT = { kind: 'next' } as const;
const DATA_PLUGIN = 'logic';
const DATA_FIELDS = ['a', 'b', 'c'];

function pick<Item>(items: readonly Item[], random: Random): Item | undefined {
  return items[random(items.length)];
}

// The first block, a Start block, stays on top, so there is always a stack.
function pickLooseStack({ project, random }: Making): Stack | undefined {
  return pick(
    project.stacks.filter((stack) => stack.top !== 'b1'),
    random,
  );
}

function pickRepeat({ project, random }: Making): [BlockId, ProjectBlock] | undefined {
  const repeats = Object.entries(project.blocks).filter(([, { name }]) => name === 'logic.repeat');
  return pick(repeats, random);
}

function removeStackChange(project: Project, stack: Stack): Change {
  return { kind: 'removeStack', index: project.stacks.indexOf(stack), stack };
}

function addStack(making: Making): Change[] {
  const { project, id, random } = making;
  const print = { name: 'logic.print', slots: { words: id } };
  const stack = { top: id, x: random(500), y: 0 };
  const placed: Change = { kind: 'addStack', index: random(project.stacks.length + 1), stack };
  if (random(2) === 0) return [{ kind: 'addBlock', id, block: print }, placed];
  const inside = `${id}-inside`;
  const block = { name: 'logic.repeat', slots: { times: 2 }, inside: { do: inside } };
  return [{ kind: 'addBlock', id, block }, { kind: 'addBlock', id: inside, block: print }, placed];
}

function deleteStack(making: Making): Change[] {
  const { project } = making;
  const stack = pickLooseStack(making);
  if (stack === undefined) return [];
  const reached = new Set<BlockId>();
  markStack(project, stack.top, reached);
  const removed = [...reached].flatMap((id): Change[] => {
    const block = project.blocks[id];
    return block === undefined ? [] : [{ kind: 'removeBlock', id, block }];
  });
  return [removeStackChange(project, stack), ...removed];
}

function moveStack(making: Making): Change[] {
  const { project, random } = making;
  const stack = pick(project.stacks, random);
  if (stack === undefined) return [];
  const { top, x, y } = stack;
  return [{ kind: 'moveStack', top, before: { x, y }, after: { x: random(500), y: random(500) } }];
}

// Puts a stack into a repeat's mouth, with what was there below it.
function nestStack(making: Making): Change[] {
  const { project } = making;
  const stack = pickLooseStack(making);
  const [parent, repeat] = pickRepeat(making) ?? [];
  if (stack === undefined || parent === undefined) return [];
  const reached = new Set<BlockId>();
  markStack(project, stack.top, reached);
  if (reached.has(parent)) return [];
  const { top } = stack;
  const below = project.blocks[top]?.next;
  const held = repeat?.inside?.do;
  const changes = [
    removeStackChange(project, stack),
    { kind: 'setLink', parent, place: DO, before: held, after: top } as const,
  ];
  if (held === undefined) return changes;
  if (below !== undefined) return [];
  return [...changes, { kind: 'setLink', parent: top, place: NEXT, after: held }];
}

function pullOut(making: Making): Change[] {
  const { project, random } = making;
  const [parent, repeat] = pickRepeat(making) ?? [];
  const top = repeat?.inside?.do;
  if (parent === undefined || top === undefined) return [];
  const stack = { top, x: random(500), y: random(500) };
  return [
    { kind: 'setLink', parent, place: DO, before: top },
    { kind: 'addStack', index: project.stacks.length, stack },
  ];
}

// Types a number, or plugs a new value block in. A plugged block goes when a number takes its place.
function setTimes(making: Making): Change[] {
  const { project, id, random } = making;
  const [parent, repeat] = pickRepeat(making) ?? [];
  if (parent === undefined) return [];
  const before = repeat?.slots?.times;
  const setSlot = { kind: 'setSlot', id: parent, slot: 'times', before } as const;
  const plugged = before === undefined || isList(before) ? undefined : pluggedBlockId(before);
  if (plugged !== undefined) {
    const block = project.blocks[plugged];
    if (block === undefined) return [];
    return [
      { ...setSlot, after: random(99) },
      { kind: 'removeBlock', id: plugged, block },
    ];
  }
  if (random(3) > 0) return [{ ...setSlot, after: random(99) }];
  const value = { name: 'logic.random', slots: { from: 1, to: 6 } };
  return [
    { kind: 'addBlock', id, block: value },
    { ...setSlot, after: { block: id } },
  ];
}

// Changes or takes away one field, so people often change different fields at once.
function setData({ project, random }: Making): Change[] {
  const before = project.pluginData[DATA_PLUGIN];
  const field = pick(DATA_FIELDS, random) ?? '';
  const others = Object.entries(before ?? {}).filter(([name]) => name !== field);
  const after = Object.fromEntries(random(4) === 0 ? others : [...others, [field, random(99)]]);
  return [{ kind: 'setPluginData', plugin: DATA_PLUGIN, before, after }];
}

const MAKERS = [addStack, addStack, deleteStack, moveStack, nestStack, pullOut, setTimes, setData];

/** The changes of one random edit that fits the project now. Empty when the kind it picked has nothing to change. */
export function randomChanges(making: Making): Change[] {
  return pick(MAKERS, making.random)?.(making) ?? [];
}
