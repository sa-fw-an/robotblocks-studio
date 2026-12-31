import { expect, test } from 'vitest';
import type { Project } from '@rbs/plugin-api';
import { createProgram, makeEmptyProject } from '../src/index';
import { makeProject, makeSetup, makeSmallProgram } from './test-setup';

const JSON_INDENT = 2;
const EMPTY_DETAILS = { id: 'p_1', title: 'New', now: '2026-10-01T09:00:00Z', appVersion: '0.1.0' };

function toFileText(data: object): string {
  return `${JSON.stringify(data, null, JSON_INDENT)}\n`;
}

// Fields are in the save file's fixed order, so a correct save gives back these exact characters.
const FILE_WITH_PLACEHOLDERS = toFileText({
  format: 1,
  id: 'p_4f9x2k',
  title: 'Spirals',
  created: '2026-09-30T10:00:00Z',
  modified: '2026-09-30T10:20:00Z',
  app: '0.4.0',
  plugins: [
    { name: 'logic', version: 1 },
    { name: 'paint', version: 3 },
  ],
  settings: { paint: { width: 2 } },
  pluginData: { paint: { brushes: ['round'] } },
  assets: [],
  stacks: [
    { top: 'b1', x: 120, y: 80 },
    { top: 'b5', x: 400, y: 80 },
  ],
  blocks: {
    b1: { name: 'logic.start', inside: { do: 'b2' } },
    b2: {
      name: 'paint.spiral',
      slots: { size: { block: 'b3' }, turns: 3 },
      next: 'b4',
      inside: { do: 'b6' },
      sparkle: true,
    },
    b3: { name: 'logic.random', slots: { from: 1, to: 6 } },
    b4: { name: 'logic.print', slots: { words: 'after' } },
    b5: { name: 'logic.juggle', slots: { balls: 3 }, futureField: { kept: 'yes' } },
    b6: { name: 'logic.print', slots: { words: 'inside' } },
  },
});

test('a project with an unknown block loads, keeps it as a placeholder, and saves it back unchanged', () => {
  const { setup } = makeSetup();
  const program = createProgram(setup, makeProject({}, []));

  const problems = program.open(FILE_WITH_PLACEHOLDERS);

  expect(problems).toEqual([
    { kind: 'missingPlugin', block: 'b2', plugin: 'paint' },
    { kind: 'unknownBlock', block: 'b5', name: 'logic.juggle' },
  ]);
  expect(program.save()).toBe(FILE_WITH_PLACEHOLDERS);
});

test('opening a project sends program.opened with the open report and clears undo history', () => {
  const { setup, sent } = makeSetup();
  const program = createProgram(
    setup,
    makeProject({ b1: { name: 'logic.start' } }, [{ top: 'b1', x: 0, y: 0 }]),
  );
  program.apply({
    label: 'Move stack',
    source: 'user',
    changes: [{ kind: 'moveStack', top: 'b1', before: { x: 0, y: 0 }, after: { x: 5, y: 5 } }],
    focus: [],
  });

  program.open(FILE_WITH_PLACEHOLDERS);

  expect(program.canUndo()).toBe(false);
  expect(sent.at(-1)).toEqual({
    name: 'program.opened',
    data: {
      id: 'p_4f9x2k',
      problems: [
        { kind: 'missingPlugin', block: 'b2', plugin: 'paint' },
        { kind: 'unknownBlock', block: 'b5', name: 'logic.juggle' },
      ],
    },
  });
});

test('a project can be built, changed, saved and reopened with no browser window', () => {
  const { setup } = makeSetup();
  const empty = makeEmptyProject(EMPTY_DETAILS);
  const program = createProgram(setup, empty);
  program.apply({
    label: 'Add block',
    source: 'user',
    changes: [
      { kind: 'addBlock', id: 'b1', block: { name: 'logic.start' } },
      { kind: 'addStack', index: 0, stack: { top: 'b1', x: 10, y: 10 } },
    ],
    focus: ['b1'],
  });

  const reopened = createProgram(setup, empty);
  reopened.open(program.save());

  expect(reopened.read()).toEqual({ ...program.read(), plugins: [{ name: 'logic', version: 1 }] });
});

test('saving lists every plugin with blocks, settings or data in the project, with its version', () => {
  const plugins = ['data', 'logic', 'sea', 'unused'].map((name, index) => ({
    name,
    version: index + 1,
    upgrades: [],
  }));
  const { setup } = makeSetup(plugins);
  const project = makeProject({ b1: { name: 'logic.start' } }, [{ top: 'b1', x: 0, y: 0 }]);
  const program = createProgram(setup, {
    ...project,
    plugins: [],
    settings: { app: { seed: 1 }, sea: { calm: true } },
    pluginData: { data: ['kept'] },
  });

  const saved = JSON.parse(program.save()) as Project;

  expect(saved.plugins).toEqual([
    { name: 'data', version: 1 },
    { name: 'logic', version: 2 },
    { name: 'sea', version: 3 },
  ]);
});

test('the same project always saves as the same text, whatever order its fields were made in', () => {
  const { setup } = makeSetup();
  const first = makeProject(
    { b2: { name: 'logic.random', slots: { to: 6, from: 1 } }, b1: { name: 'logic.start' } },
    [
      { top: 'b1', x: 0, y: 0 },
      { top: 'b2', x: 0, y: 100 },
    ],
  );
  const second = makeProject(
    { b1: { name: 'logic.start' }, b2: { slots: { from: 1, to: 6 }, name: 'logic.random' } },
    [
      { top: 'b1', x: 0, y: 0 },
      { top: 'b2', x: 0, y: 100 },
    ],
  );

  expect(createProgram(setup, first).save()).toBe(createProgram(setup, second).save());
});

test('a collapsed block is saved and opens collapsed again', () => {
  const { program } = makeSmallProgram();
  program.apply({
    label: 'Collapse',
    source: 'user',
    changes: [{ kind: 'setCollapsed', id: 'b2', before: false, after: true }],
    focus: [],
  });

  const reopened = createProgram(makeSetup().setup, makeEmptyProject(EMPTY_DETAILS));
  reopened.open(program.save());

  expect(reopened.read().blocks.b2?.collapsed).toBe(true);
});

test('an empty slot is saved as null and opens empty again', () => {
  const { program } = makeSmallProgram();
  program.apply({
    label: 'Empty the slot',
    source: 'user',
    changes: [{ kind: 'setSlot', id: 'b2', slot: 'times', before: 4, after: null }],
    focus: [],
  });

  const reopened = createProgram(makeSetup().setup, makeEmptyProject(EMPTY_DETAILS));
  const problems = reopened.open(program.save());

  expect(problems).toEqual([]);
  expect(reopened.read().blocks.b2?.slots).toEqual({ times: null });
});

test('a file saved before collapsing existed opens with every block expanded', () => {
  const { program } = makeSmallProgram();
  const oldFile = program.save();

  const reopened = createProgram(makeSetup().setup, makeEmptyProject(EMPTY_DETAILS));
  reopened.open(oldFile);

  expect(oldFile).not.toContain('collapsed');
  expect(Object.values(reopened.read().blocks).some((block) => block.collapsed)).toBe(false);
});

test('collapsing a block tells listeners that block changed, so it is drawn again', () => {
  const { program, sent } = makeSmallProgram();

  program.apply({
    label: 'Collapse',
    source: 'user',
    changes: [{ kind: 'setCollapsed', id: 'b2', before: false, after: true }],
    focus: [],
  });

  expect(sent.at(-1)).toMatchObject({ data: { changed: ['b2'] } });
});
