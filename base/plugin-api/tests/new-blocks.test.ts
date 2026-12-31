import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { makeCountedIdMaker, makeIdMaker, newStacksStep } from '../src/index';
import type { EditStep, Project } from '../src/index';
import { EMPTY_PROJECT } from './empty-project';

// New ids get no random letters here, so the tests know them.
beforeEach(() => {
  vi.spyOn(crypto, 'getRandomValues').mockReturnValue(new Uint8Array());
});

afterEach(() => {
  vi.restoreAllMocks();
});

function makeProject(): Project {
  return {
    ...EMPTY_PROJECT,
    stacks: [
      { top: 'tool1', x: 100, y: 60 },
      { top: 'other', x: 500, y: 20 },
    ],
    blocks: { tool1: { name: 'toy.tool' }, other: { name: 'toy.say' }, new2: { name: 'toy.say' } },
  };
}

function addedNames(step: EditStep): unknown[] {
  return step.changes.flatMap((change) =>
    change.kind === 'addBlock' && change.block.name === 'toy.group'
      ? [change.block.slots?.name]
      : [],
  );
}

test('a counted id maker counts up and skips ids the project has', () => {
  const makeId = makeCountedIdMaker(makeProject(), 'new');

  expect([makeId(), makeId(), makeId()]).toEqual(['new1', 'new3', 'new4']);
});

test('two people adding blocks to the same project get different ids', () => {
  vi.restoreAllMocks();
  const project = makeProject();

  expect(makeIdMaker(project, 'new')()).not.toBe(makeIdMaker(project, 'new')());
});

test('a new stack is one edit step: its blocks with new ids, linked, then the stack', () => {
  const step = newStacksStep(makeProject(), {
    label: 'toy.write',
    idStart: 'new',
    stacks: [
      [
        { name: 'toy.wrap', slots: { size: 1 }, inside: { do: [{ name: 'toy.say' }] } },
        { name: 'toy.say' },
      ],
    ],
  });

  expect(step).toEqual({
    label: 'toy.write',
    source: 'tool',
    changes: [
      { kind: 'addBlock', id: 'new4', block: { name: 'toy.say' } },
      {
        kind: 'addBlock',
        id: 'new1',
        block: { name: 'toy.wrap', slots: { size: 1 }, next: 'new3', inside: { do: 'new4' } },
      },
      { kind: 'addBlock', id: 'new3', block: { name: 'toy.say' } },
      { kind: 'addStack', index: 2, stack: { top: 'new1', x: 820, y: 20 } },
    ],
    focus: ['new1'],
  });
});

test('a Value block plugged into a slot is its own block, and the slot points to it', () => {
  const plus = { name: 'toy.plus', slots: { left: 1 } };
  const step = newStacksStep(makeProject(), {
    label: 'toy.write',
    idStart: 'new',
    stacks: [[{ name: 'toy.say', plugged: { words: plus } }]],
  });

  expect(step.changes.slice(0, 2)).toEqual([
    { kind: 'addBlock', id: 'new3', block: plus },
    {
      kind: 'addBlock',
      id: 'new1',
      block: { name: 'toy.say', slots: { words: { block: 'new3' } } },
    },
  ]);
});

test('stacks go side by side, beside the stack the given block starts', () => {
  const step = newStacksStep(makeProject(), {
    label: 'toy.write',
    idStart: 'new',
    stacks: [[{ name: 'toy.say' }], [{ name: 'toy.say' }]],
    beside: 'tool1',
  });

  const stacks = step.changes.flatMap((change) => (change.kind === 'addStack' ? [change] : []));
  expect(stacks.map((change) => [change.index, change.stack])).toEqual([
    [2, { top: 'new1', x: 420, y: 60 }],
    [3, { top: 'new3', x: 740, y: 60 }],
  ]);
  expect(step.focus).toEqual(['new1', 'new3']);
});

test('in an empty project the first stack goes near the corner', () => {
  const project = { ...makeProject(), stacks: [], blocks: {} };
  const step = newStacksStep(project, {
    label: 'toy.write',
    idStart: 'new',
    stacks: [[{ name: 'toy.say' }]],
  });

  expect(step.changes.at(-1)).toEqual({
    kind: 'addStack',
    index: 0,
    stack: { top: 'new1', x: 40, y: 40 },
  });
});

test('a unique slot takes the first free text by the name rule, among the project and this step', () => {
  const project = makeProject();
  project.blocks.a1 = { name: 'toy.group', slots: { name: 'Stair' } };
  project.blocks.a2 = { name: 'toy.group', slots: { name: 'stair1' } };
  project.blocks.a3 = { name: 'toy.other', slots: { name: 'song' } };
  project.blocks.a4 = { name: 'toy.group', slots: { name: 'my  verse' } };
  const group = (name: string) => ({ name: 'toy.group', slots: { name }, uniqueSlot: 'name' });

  const step = newStacksStep(project, {
    label: 'toy.write',
    idStart: 'new',
    stacks: ['stair', 'stair ', 'song', 'song', 'my verse'].map((name) => [group(name)]),
  });

  expect(addedNames(step)).toEqual(['stair2', 'stair 1', 'song', 'song1', 'my verse1']);
});
