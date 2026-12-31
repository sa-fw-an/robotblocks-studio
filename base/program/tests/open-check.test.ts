import { describe, expect, test } from 'vitest';
import type { Project, ProjectBlock, Stack } from '@rbs/plugin-api';
import { createProgram } from '../src/index';
import type { OpenProblem } from '../src/index';
import { makeProject, makeSetup } from './test-setup';

type RepairCase = {
  name: string;
  blocks: Record<string, ProjectBlock>;
  stacks?: object[];
  problems: OpenProblem[];
  checkRepaired(project: Project): void;
};

const START_AT_TOP: Stack = { top: 'b1', x: 0, y: 0 };
const PRINT_A: ProjectBlock = { name: 'logic.print', slots: { words: 'a' } };

function stackTops(project: Project): string[] {
  return project.stacks.map((stack) => stack.top);
}

const LINK_CASES: RepairCase[] = [
  {
    name: 'a link to a block that does not exist is removed',
    blocks: { b1: { name: 'logic.start', inside: { do: 'b99' } } },
    problems: [{ kind: 'brokenLink', block: 'b1' }],
    checkRepaired: (project) => {
      expect(project.blocks.b1).toEqual({ name: 'logic.start' });
    },
  },
  {
    name: 'a plugged block that does not exist leaves the slot empty',
    blocks: { b1: { name: 'logic.repeat', slots: { times: { block: 'b99' } } } },
    problems: [{ kind: 'brokenLink', block: 'b1' }],
    checkRepaired: (project) => {
      expect(project.blocks.b1?.slots).toEqual({ times: null });
    },
  },
  {
    name: 'links and stacks naming what every JavaScript object has are broken like any other',
    blocks: {
      b1: { name: 'logic.start', inside: { do: 'toString' } },
      b2: { name: 'logic.repeat', slots: { times: { block: 'constructor' } } },
    },
    stacks: [START_AT_TOP, { top: 'b2', x: 0, y: 100 }, { top: 'valueOf', x: 0, y: 200 }],
    problems: [
      { kind: 'brokenLink', block: 'b1' },
      { kind: 'brokenLink', block: 'b2' },
      { kind: 'brokenLink', block: 'valueOf' },
    ],
    checkRepaired: (project) => {
      expect(project.blocks.b1).toEqual({ name: 'logic.start' });
      expect(project.blocks.b2?.slots).toEqual({ times: null });
      expect(stackTops(project)).toEqual(['b1', 'b2']);
    },
  },
  {
    name: 'a block with two parents keeps the first link',
    blocks: {
      b1: { name: 'logic.start', inside: { do: 'b2' } },
      b2: PRINT_A,
      b3: { name: 'logic.start', inside: { do: 'b2' } },
    },
    stacks: [START_AT_TOP, { top: 'b3', x: 0, y: 100 }],
    problems: [{ kind: 'twoParents', block: 'b2' }],
    checkRepaired: (project) => {
      expect(project.blocks.b1?.inside).toEqual({ do: 'b2' });
      expect(project.blocks.b3?.inside).toBeUndefined();
    },
  },
  {
    name: 'a block that tops two stacks keeps the first one',
    blocks: { b1: { name: 'logic.start' } },
    stacks: [START_AT_TOP, { top: 'b1', x: 0, y: 100 }],
    problems: [{ kind: 'twoParents', block: 'b1' }],
    checkRepaired: (project) => {
      expect(project.stacks).toEqual([START_AT_TOP]);
    },
  },
  {
    name: 'a loop is broken and the cut part becomes its own stack',
    blocks: {
      b1: { name: 'logic.start' },
      b2: { ...PRINT_A, next: 'b3' },
      b3: { ...PRINT_A, next: 'b2' },
    },
    problems: [{ kind: 'loop', block: 'b2' }],
    checkRepaired: (project) => {
      expect(project.blocks.b3?.next).toBeUndefined();
      expect(stackTops(project)).toEqual(['b1', 'b2']);
    },
  },
  {
    name: 'a block with no parent becomes its own stack in free space',
    blocks: { b1: { name: 'logic.start' }, b2: PRINT_A },
    stacks: [{ top: 'b1', x: 50, y: 300 }],
    problems: [{ kind: 'noParent', block: 'b2' }],
    checkRepaired: (project) => {
      expect(project.stacks).toEqual([
        { top: 'b1', x: 50, y: 300 },
        { top: 'b2', x: 0, y: 400 },
      ]);
    },
  },
  {
    name: 'a stack with no position is placed in free space',
    blocks: { b1: { name: 'logic.start' } },
    stacks: [{ top: 'b1' }],
    problems: [{ kind: 'stackWithoutPosition', block: 'b1' }],
    checkRepaired: (project) => {
      expect(project.stacks).toEqual([{ top: 'b1', x: 0, y: 0 }]);
    },
  },
  {
    name: 'a stack too far away to reach is placed in free space',
    blocks: { b1: { name: 'logic.start' } },
    stacks: [{ top: 'b1', x: 1e300, y: 0 }],
    problems: [{ kind: 'stackWithoutPosition', block: 'b1' }],
    checkRepaired: (project) => {
      expect(project.stacks).toEqual([{ top: 'b1', x: 0, y: 100 }]);
    },
  },
  {
    name: 'a Start block that is not a stack top is detached into its own stack',
    blocks: {
      b1: { name: 'logic.start', inside: { do: 'b2' } },
      b2: { ...PRINT_A, next: 'b3' },
      b3: { name: 'logic.start' },
    },
    problems: [{ kind: 'startNotAtTop', block: 'b3' }],
    checkRepaired: (project) => {
      expect(project.blocks.b2?.next).toBeUndefined();
      expect(stackTops(project)).toEqual(['b1', 'b3']);
    },
  },
  {
    name: 'a Start block with a next loses it, and the blocks below become their own stack',
    blocks: { b1: { name: 'logic.start', next: 'b2' }, b2: PRINT_A },
    problems: [{ kind: 'startOrEndWithNext', block: 'b1' }],
    checkRepaired: (project) => {
      expect(project.blocks.b1).toEqual({ name: 'logic.start' });
      expect(stackTops(project)).toEqual(['b1', 'b2']);
    },
  },
  {
    name: 'a Value block in a mouth is detached into its own stack',
    blocks: {
      b1: { name: 'logic.start', inside: { do: 'b2' } },
      b2: { name: 'logic.random', slots: { from: 1, to: 6 } },
    },
    problems: [{ kind: 'wrongPlace', block: 'b2' }],
    checkRepaired: (project) => {
      expect(stackTops(project)).toEqual(['b1', 'b2']);
    },
  },
];

const BLOCK_CASES: RepairCase[] = [
  {
    name: 'a slot value that does not fit the slot type is reset to its default',
    blocks: { b1: { name: 'logic.repeat', slots: { times: 'lots' } } },
    problems: [{ kind: 'badSlotValue', block: 'b1', slot: 'times', oldValue: 'lots' }],
    checkRepaired: (project) => {
      expect(project.blocks.b1?.slots).toEqual({ times: 4 });
    },
  },
  {
    name: 'an empty slot stays empty',
    blocks: { b1: { name: 'logic.repeat', slots: { times: null } } },
    problems: [],
    checkRepaired: (project) => {
      expect(project.blocks.b1?.slots).toEqual({ times: null });
    },
  },
  {
    name: 'an empty item of a slot that grows stays empty',
    blocks: { b1: { name: 'logic.sum', slots: { items: [3, null] } } },
    problems: [],
    checkRepaired: (project) => {
      expect(project.blocks.b1?.slots).toEqual({ items: [3, null] });
    },
  },
  {
    name: 'a plain value block can never be empty, so its empty slot is reset to its default',
    blocks: {
      b1: { name: 'logic.repeat', slots: { times: { block: 'b2' } } },
      b2: { name: 'logic.number', slots: { value: null } },
    },
    problems: [{ kind: 'badSlotValue', block: 'b2', slot: 'value', oldValue: null }],
    checkRepaired: (project) => {
      expect(project.blocks.b2?.slots).toEqual({ value: 0 });
    },
  },
  {
    name: 'a slot that grows must hold a list',
    blocks: { b1: { name: 'logic.sum', slots: { items: 5 } } },
    problems: [{ kind: 'badSlotValue', block: 'b1', slot: 'items', oldValue: 5 }],
    checkRepaired: (project) => {
      expect(project.blocks.b1?.slots).toEqual({ items: [0, 0] });
    },
  },
  {
    name: 'a slot the project does not have yet gets its default, unreported',
    blocks: { b1: { name: 'logic.random', slots: { from: 2 } } },
    problems: [],
    checkRepaired: (project) => {
      expect(project.blocks.b1?.slots).toEqual({ from: 2, to: 10 });
    },
  },
  {
    name: 'a slot name the block does not have is kept aside, untouched',
    blocks: { b1: { name: 'logic.print', slots: { words: 'a', loudness: 11 } } },
    problems: [],
    checkRepaired: (project) => {
      expect(project.blocks.b1?.slots).toEqual({ words: 'a', loudness: 11 });
    },
  },
  {
    name: 'a known block with blocks in a mouth it does not have becomes a placeholder',
    blocks: {
      b1: { name: 'logic.repeat', slots: { times: 2 }, inside: { do: 'b2', otherwise: 'b3' } },
      b2: PRINT_A,
      b3: PRINT_A,
    },
    problems: [{ kind: 'unknownMouth', block: 'b1', mouth: 'otherwise' }],
    checkRepaired: (project) => {
      expect(project.blocks.b1?.inside).toEqual({ do: 'b2', otherwise: 'b3' });
    },
  },
];

describe('Opening a file with each problem repairs it and lists it in the report', () => {
  test.each([...LINK_CASES, ...BLOCK_CASES])('$name', (repairCase) => {
    const { setup } = makeSetup();
    const program = createProgram(setup, makeProject({}, []));
    const file = {
      ...makeProject({}, []),
      blocks: repairCase.blocks,
      stacks: repairCase.stacks ?? [START_AT_TOP],
    };

    const problems = program.open(JSON.stringify(file));

    expect(problems).toEqual(repairCase.problems);
    repairCase.checkRepaired(program.read());
  });
});

test('blocks nested 1,000 deep are split into stacks of at most 300, so the editor can draw them', () => {
  const { setup } = makeSetup();
  const program = createProgram(setup, makeProject({}, []));
  const blocks: Record<string, ProjectBlock> = { b1000: PRINT_A };
  for (let depth = 1; depth < 1000; depth++) {
    const inside = { do: `b${String(depth + 1)}` };
    blocks[`b${String(depth)}`] = { name: 'logic.repeat', slots: { times: 1 }, inside };
  }

  const problems = program.open(JSON.stringify(makeProject(blocks, [START_AT_TOP])));

  expect(problems).toEqual([
    { kind: 'tooDeep', block: 'b301' },
    { kind: 'tooDeep', block: 'b601' },
    { kind: 'tooDeep', block: 'b901' },
  ]);
  expect(stackTops(program.read())).toEqual(['b1', 'b301', 'b601', 'b901']);
});

test('a file with 45,000 loose blocks opens in seconds, each block in its own stack', () => {
  const { setup } = makeSetup();
  const program = createProgram(setup, makeProject({}, []));
  const names = Array.from({ length: 45_000 }, (_name, index) => `b${String(index)}`);
  const blocks = Object.fromEntries(names.map((name) => [name, PRINT_A]));

  program.open(JSON.stringify(makeProject(blocks, [])));

  expect(program.read().stacks).toHaveLength(45_000);
});
