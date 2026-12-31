import { describe, expect, test } from 'vitest';
import type { Change, EditStep, Project } from '@rbs/plugin-api';
import { BELL, makeSmallProgram } from './test-setup';

// Each case is one edit step on the small program (start → repeat 4 { print "hi" }) and what it should do.
const STEP_CASES: [string, Change[], (project: Project) => void][] = [
  [
    'adding a block from the palette makes a new stack at the end',
    [
      { kind: 'addBlock', id: 'b9', block: { name: 'logic.print', slots: { words: 'new' } } },
      { kind: 'addStack', index: 1, stack: { top: 'b9', x: 200, y: 50 } },
    ],
    (project) => {
      expect(project.stacks.map((stack) => stack.top)).toEqual(['b1', 'b9']);
    },
  ],
  [
    'adding a value block straight into a slot',
    [
      { kind: 'addBlock', id: 'b9', block: { name: 'logic.random', slots: { from: 1, to: 6 } } },
      { kind: 'setSlot', id: 'b2', slot: 'times', before: 4, after: { block: 'b9' } },
    ],
    (project) => {
      expect(project.blocks.b2?.slots).toEqual({ times: { block: 'b9' } });
    },
  ],
  [
    'moving a block from a mouth to below another block',
    [
      { kind: 'setLink', parent: 'b2', place: { kind: 'mouth', mouth: 'do' }, before: 'b3' },
      { kind: 'setLink', parent: 'b2', place: { kind: 'next' }, after: 'b3' },
    ],
    (project) => {
      expect(project.blocks.b2).toEqual({ name: 'logic.repeat', slots: { times: 4 }, next: 'b3' });
    },
  ],
  [
    'moving a stack changes only its place in the workspace',
    [{ kind: 'moveStack', top: 'b1', before: { x: 10, y: 20 }, after: { x: 300, y: 400 } }],
    (project) => {
      expect(project.stacks).toEqual([{ top: 'b1', x: 300, y: 400 }]);
    },
  ],
  [
    'saving the first data and setting of a plugin named constructor',
    [
      { kind: 'setPluginData', plugin: 'constructor', after: 1 },
      { kind: 'setSetting', plugin: 'constructor', setting: 'name', after: 2 },
    ],
    (project) => {
      expect(project.pluginData).toEqual({ constructor: 1 });
      expect(project.settings).toEqual({ constructor: { name: 2 } });
    },
  ],
  [
    'changing a slot value',
    [{ kind: 'setSlot', id: 'b2', slot: 'times', before: 4, after: 8 }],
    (project) => {
      expect(project.blocks.b2?.slots).toEqual({ times: 8 });
    },
  ],
  [
    'deleting a block with a block inside it, as one grouped step',
    [
      { kind: 'setLink', parent: 'b1', place: { kind: 'mouth', mouth: 'do' }, before: 'b2' },
      {
        kind: 'removeBlock',
        id: 'b2',
        block: { name: 'logic.repeat', slots: { times: 4 }, inside: { do: 'b3' } },
      },
      { kind: 'removeBlock', id: 'b3', block: { name: 'logic.print', slots: { words: 'hi' } } },
    ],
    (project) => {
      expect(Object.keys(project.blocks)).toEqual(['b1']);
    },
  ],
  [
    'deleting a whole stack',
    [
      { kind: 'removeStack', index: 0, stack: { top: 'b1', x: 10, y: 20 } },
      { kind: 'removeBlock', id: 'b1', block: { name: 'logic.start', inside: { do: 'b2' } } },
      {
        kind: 'removeBlock',
        id: 'b2',
        block: { name: 'logic.repeat', slots: { times: 4 }, inside: { do: 'b3' } },
      },
      { kind: 'removeBlock', id: 'b3', block: { name: 'logic.print', slots: { words: 'hi' } } },
    ],
    (project) => {
      expect(project.stacks).toEqual([]);
      expect(project.blocks).toEqual({});
    },
  ],
  [
    'collapsing a block with a mouth',
    [{ kind: 'setCollapsed', id: 'b2', before: false, after: true }],
    (project) => {
      expect(project.blocks.b2?.collapsed).toBe(true);
    },
  ],
  [
    'setting plugin data',
    [{ kind: 'setPluginData', plugin: 'logic', after: { variables: ['count'] } }],
    (project) => {
      expect(project.pluginData).toEqual({ logic: { variables: ['count'] } });
    },
  ],
  [
    'setting a project setting',
    [{ kind: 'setSetting', plugin: 'logic', setting: 'speed', after: 'fast' }],
    (project) => {
      expect(project.settings).toEqual({ logic: { speed: 'fast' } });
    },
  ],
  [
    'adding an asset',
    [{ kind: 'addAsset', asset: BELL }],
    (project) => {
      expect(project.assets).toEqual([BELL]);
    },
  ],
];

describe('Undo/redo round-trips every edit step type; a grouped step undoes as one.', () => {
  test.each(STEP_CASES)('%s', (_name, changes, checkAfter) => {
    const { program } = makeSmallProgram();
    const before = structuredClone(program.read());

    program.apply({ label: 'Edit', source: 'user', changes, focus: [] });
    const after = structuredClone(program.read());
    checkAfter(after);
    program.undo();
    expect(program.read()).toEqual(before);
    program.redo();
    expect(program.read()).toEqual(after);
  });
});

test('removing an asset is undone by adding it back', () => {
  const { program } = makeSmallProgram();
  program.apply({
    label: 'Add',
    source: 'user',
    changes: [{ kind: 'addAsset', asset: BELL }],
    focus: [],
  });

  program.apply({
    label: 'Remove',
    source: 'user',
    changes: [{ kind: 'removeAsset', asset: BELL }],
    focus: [],
  });
  expect(program.read().assets).toEqual([]);
  program.undo();

  expect(program.read().assets).toEqual([BELL]);
});

test('adding an asset whose id is already used is refused', () => {
  const { program } = makeSmallProgram();
  const step: EditStep = {
    label: 'Add',
    source: 'user',
    changes: [{ kind: 'addAsset', asset: BELL }],
    focus: [],
  };
  program.apply(step);

  expect(() => {
    program.apply(step);
  }).toThrow('Asset a1 already exists');
});

function setSpeed(before: string | undefined, after: string): EditStep {
  return {
    label: 'Set',
    source: 'tool',
    changes: [{ kind: 'setSetting', plugin: 'logic', setting: 'speed', before, after }],
    focus: [],
  };
}

test("a setting change keeps the plugin's other settings, and undo puts the old value back", () => {
  const { program } = makeSmallProgram();
  program.apply({
    label: 'Set',
    source: 'tool',
    changes: [{ kind: 'setSetting', plugin: 'logic', setting: 'mood', after: 'calm' }],
    focus: [],
  });
  program.apply(setSpeed(undefined, 'slow'));

  program.apply(setSpeed('slow', 'fast'));
  program.undo();

  expect(program.read().settings).toEqual({ logic: { mood: 'calm', speed: 'slow' } });
});

test("a setting change whose old value doesn't match the project is refused", () => {
  const { program } = makeSmallProgram();

  expect(() => {
    program.apply(setSpeed('slow', 'fast'));
  }).toThrow("Setting speed doesn't match the project");
});

function setCollapsed(id: string, before: boolean, after: boolean): EditStep {
  return {
    label: 'Fold',
    source: 'user',
    changes: [{ kind: 'setCollapsed', id, before, after }],
    focus: [],
  };
}

test('expanding a block leaves the collapsed field out, as a saved block does', () => {
  const { program } = makeSmallProgram();
  program.apply(setCollapsed('b2', false, true));

  program.apply(setCollapsed('b2', true, false));

  expect(program.read().blocks.b2).not.toHaveProperty('collapsed');
});

test('a block with no mouth cannot be collapsed', () => {
  const { program } = makeSmallProgram();

  expect(() => {
    program.apply(setCollapsed('b3', false, true));
  }).toThrow('Block b3 has no mouth to fold');
});

test('collapsing a block that is already collapsed is refused, so undo stays right', () => {
  const { program } = makeSmallProgram();
  program.apply(setCollapsed('b2', false, true));

  expect(() => {
    program.apply(setCollapsed('b2', false, true));
  }).toThrow("Block b2's folding doesn't match the project");
});

test('a slot with no saved value can be set, and undo leaves it with no saved value again', () => {
  const { program } = makeSmallProgram();
  program.apply({
    label: 'Add',
    source: 'user',
    changes: [
      { kind: 'addBlock', id: 'b9', block: { name: 'logic.print' } },
      { kind: 'addStack', index: 1, stack: { top: 'b9', x: 200, y: 50 } },
    ],
    focus: [],
  });

  program.apply({
    label: 'Set',
    source: 'tool',
    changes: [{ kind: 'setSlot', id: 'b9', slot: 'words', after: 'new' }],
    focus: [],
  });
  expect(program.read().blocks.b9).toEqual({ name: 'logic.print', slots: { words: 'new' } });
  program.undo();
  expect(program.read().blocks.b9).toEqual({ name: 'logic.print' });
  program.redo();
  expect(program.read().blocks.b9).toEqual({ name: 'logic.print', slots: { words: 'new' } });
});

test('taking away the last saved value takes away the slots, so undo of the add still matches', () => {
  const { program } = makeSmallProgram();
  program.apply({
    label: 'Set',
    source: 'tool',
    changes: [{ kind: 'setSlot', id: 'b3', slot: 'words', before: 'hi' }],
    focus: [],
  });

  expect(program.read().blocks.b3).toEqual({ name: 'logic.print' });
  program.undo();
  expect(program.read().blocks.b3).toEqual({ name: 'logic.print', slots: { words: 'hi' } });
});
