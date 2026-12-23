import type { EditStep, Project } from '@rbs/plugin-api';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { addActionStep, addStacksStep, addStackStep } from '../new-stack';
import { listSetup } from '../setup-blocks';

// New ids get no random letters here, so the tests know them.
beforeEach(() => {
  vi.spyOn(crypto, 'getRandomValues').mockReturnValue(new Uint8Array());
});

afterEach(() => {
  vi.restoreAllMocks();
});

function makeProject(): Project {
  return {
    format: 1,
    id: 'p1',
    title: 'Song',
    created: '',
    modified: '',
    app: '',
    plugins: [],
    settings: {},
    pluginData: {},
    assets: [],
    stacks: [{ top: 'tool1', x: 100, y: 60 }],
    blocks: {
      tool1: { name: 'keys.keyboard', inside: { do: 'b2' } },
      b2: { name: 'music.note', inside: { do: 'b3' }, next: 'b4' },
      b3: { name: 'music.pitch' },
      b4: { name: 'music.set-tempo' },
    },
  };
}

test('the setup is every block in the tool block, in reading order, inside blocks too', () => {
  const names = listSetup(makeProject(), 'tool1').map((found) => found.id);

  expect(names).toEqual(['b2', 'b3', 'b4']);
});

test('a tool opened from Settings, with no tool block, has no setup', () => {
  expect(listSetup(makeProject(), undefined)).toEqual([]);
});

test('a written stack is one edit step: its blocks with fresh ids, then the stack', () => {
  const step = addStackStep(
    makeProject(),
    [
      { name: 'music.note', slots: { value: '1/8' }, inside: { do: [{ name: 'music.rest' }] } },
      { name: 'music.note', slots: { value: '1/4' } },
    ],
    'keys.makeBlocks',
  );

  expect(step).toEqual({
    label: 'keys.makeBlocks',
    source: 'tool',
    changes: [
      { kind: 'addBlock', id: 'tool4', block: { name: 'music.rest' } },
      {
        kind: 'addBlock',
        id: 'tool2',
        block: {
          name: 'music.note',
          slots: { value: '1/8' },
          next: 'tool3',
          inside: { do: 'tool4' },
        },
      },
      { kind: 'addBlock', id: 'tool3', block: { name: 'music.note', slots: { value: '1/4' } } },
      { kind: 'addStack', index: 1, stack: { top: 'tool2', x: 420, y: 60 } },
    ],
    focus: ['tool2'],
  });
});

test('a Value block plugged into a slot is written as its own block, and the slot points to it', () => {
  const times = { name: 'logic.times', slots: { left: 196, right: '3/2' } };
  const step = addStackStep(
    makeProject(),
    [{ name: 'music.hertz', plugged: { hz: times } }],
    'tool.save',
  );

  expect(step.changes.slice(0, 2)).toEqual([
    { kind: 'addBlock', id: 'tool3', block: times },
    {
      kind: 'addBlock',
      id: 'tool2',
      block: { name: 'music.hertz', slots: { hz: { block: 'tool3' } } },
    },
  ]);
});

function actionName(step: EditStep): unknown {
  const added = step.changes.find(
    (change) => change.kind === 'addBlock' && change.block.name === 'logic.action',
  );
  return added?.kind === 'addBlock' ? added.block.slots?.name : undefined;
}

test('a saved action is one step: an action holding the blocks, as a new stack', () => {
  const step = addActionStep(
    makeProject(),
    { word: 'stair', blocks: [{ name: 'music.rest' }] },
    'tool.save',
  );

  expect(step.changes).toEqual([
    { kind: 'addBlock', id: 'tool3', block: { name: 'music.rest' } },
    {
      kind: 'addBlock',
      id: 'tool2',
      block: { name: 'logic.action', slots: { name: 'stair' }, inside: { do: 'tool3' } },
    },
    { kind: 'addStack', index: 1, stack: { top: 'tool2', x: 420, y: 60 } },
  ]);
});

test('a saved action takes the word, or the word with the first free number', () => {
  const project = makeProject();
  project.blocks.a1 = { name: 'logic.action', slots: { name: 'Stair' } };
  project.blocks.a2 = { name: 'logic.action', slots: { name: 'stair1' } };

  expect(actionName(addActionStep(project, { word: 'stair', blocks: [] }, 'tool.save'))).toBe(
    'stair2',
  );
  expect(actionName(addActionStep(project, { word: 'arpeggio', blocks: [] }, 'tool.save'))).toBe(
    'arpeggio',
  );
});

test('several written stacks are one edit step, side by side from left to right', () => {
  const step = addStacksStep(
    makeProject(),
    [[{ name: 'logic.start' }], [{ name: 'logic.start' }]],
    'tool.import',
  );

  expect(step.changes).toEqual([
    { kind: 'addBlock', id: 'tool2', block: { name: 'logic.start' } },
    { kind: 'addStack', index: 1, stack: { top: 'tool2', x: 420, y: 60 } },
    { kind: 'addBlock', id: 'tool3', block: { name: 'logic.start' } },
    { kind: 'addStack', index: 2, stack: { top: 'tool3', x: 740, y: 60 } },
  ]);
  expect(step.focus).toEqual(['tool2', 'tool3']);
});
