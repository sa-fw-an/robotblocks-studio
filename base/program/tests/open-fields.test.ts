import { describe, expect, test } from 'vitest';
import type { Project } from '@rbs/plugin-api';
import { createProgram } from '../src/index';
import type { OpenProblem } from '../src/index';
import { makeProject, makeSetup } from './test-setup';

type FieldCase = {
  name: string;
  fileFields: Record<string, unknown>;
  problems: OpenProblem[];
  checkRepaired(project: Project): void;
};

const GOOD_FILE = makeProject({ b1: { name: 'logic.start' } }, [{ top: 'b1', x: 0, y: 0 }]);

function openWithFields(fileFields: Record<string, unknown>) {
  const { setup } = makeSetup();
  const program = createProgram(setup, makeProject({}, []));
  const problems = program.open(JSON.stringify({ ...GOOD_FILE, ...fileFields }));
  return { project: program.read(), problems };
}

const FIELD_CASES: FieldCase[] = [
  {
    name: 'settings that are not an object become empty',
    fileFields: { settings: 'loud' },
    problems: [{ kind: 'badField', field: 'settings' }],
    checkRepaired: (project) => {
      expect(project.settings).toEqual({});
    },
  },
  {
    name: 'a settings owner that is not an object is dropped',
    fileFields: { settings: { app: { seed: 1 }, logic: 5 } },
    problems: [{ kind: 'badField', field: 'settings' }],
    checkRepaired: (project) => {
      expect(project.settings).toEqual({ app: { seed: 1 } });
    },
  },
  {
    name: 'plugin data that is not an object becomes empty',
    fileFields: { pluginData: [] },
    problems: [{ kind: 'badField', field: 'pluginData' }],
    checkRepaired: (project) => {
      expect(project.pluginData).toEqual({});
    },
  },
  {
    name: 'a plugin list that is not a list becomes empty',
    fileFields: { plugins: { logic: 1 } },
    problems: [{ kind: 'badField', field: 'plugins' }],
    checkRepaired: (project) => {
      expect(project.plugins).toEqual([]);
    },
  },
  {
    name: 'a bad plugin entry is dropped',
    fileFields: { plugins: [{ name: 'logic', version: 1 }, { name: 'paint' }] },
    problems: [{ kind: 'badField', field: 'plugins' }],
    checkRepaired: (project) => {
      expect(project.plugins).toEqual([{ name: 'logic', version: 1 }]);
    },
  },
  {
    name: 'assets that are not a list become empty',
    fileFields: { assets: 'none' },
    problems: [{ kind: 'badField', field: 'assets' }],
    checkRepaired: (project) => {
      expect(project.assets).toEqual([]);
    },
  },
  {
    name: 'a missing title becomes empty, which the App shows as Untitled',
    fileFields: { title: undefined },
    problems: [{ kind: 'badField', field: 'title' }],
    checkRepaired: (project) => {
      expect(project.title).toBe('');
    },
  },
  {
    name: 'a missing id, dates and app version become empty text',
    fileFields: { id: 7, created: null, modified: undefined, app: false },
    problems: ['id', 'created', 'modified', 'app'].map((field) => ({ kind: 'badField', field })),
    checkRepaired: (project) => {
      expect([project.id, project.created, project.modified, project.app]).toEqual([
        '',
        '',
        '',
        '',
      ]);
    },
  },
  {
    name: 'a block entry that is not a block is dropped',
    fileFields: { blocks: { b1: { name: 'logic.start' }, b2: 'print' } },
    problems: [{ kind: 'badBlock', block: 'b2' }],
    checkRepaired: (project) => {
      expect(Object.keys(project.blocks)).toEqual(['b1']);
    },
  },
  {
    name: 'blocks that are not an object become empty, and their stacks go',
    fileFields: { blocks: [] },
    problems: [
      { kind: 'badField', field: 'blocks' },
      { kind: 'brokenLink', block: 'b1' },
    ],
    checkRepaired: (project) => {
      expect(project.stacks).toEqual([]);
    },
  },
  {
    name: 'a stack entry with no top is dropped',
    fileFields: { stacks: [{ top: 'b1', x: 0, y: 0 }, { x: 5 }] },
    problems: [{ kind: 'badField', field: 'stacks' }],
    checkRepaired: (project) => {
      expect(project.stacks).toEqual([{ top: 'b1', x: 0, y: 0 }]);
    },
  },
  {
    name: 'stacks that are not a list become empty, and loose blocks get their own stacks',
    fileFields: { stacks: 'b1' },
    problems: [
      { kind: 'badField', field: 'stacks' },
      { kind: 'noParent', block: 'b1' },
    ],
    checkRepaired: (project) => {
      expect(project.stacks).toEqual([{ top: 'b1', x: 0, y: 0 }]);
    },
  },
];

describe('a wrongly typed or missing top-level field is repaired and reported, not refused', () => {
  test.each(FIELD_CASES)('$name', (fieldCase) => {
    const { project, problems } = openWithFields(fieldCase.fileFields);

    expect(problems).toEqual(fieldCase.problems);
    fieldCase.checkRepaired(project);
  });
});

test('a file missing settings opens with a report entry', () => {
  const fileText = JSON.stringify({ ...GOOD_FILE, settings: undefined });
  expect(fileText).not.toContain('settings');
  const { setup } = makeSetup();
  const program = createProgram(setup, makeProject({}, []));

  const problems = program.open(fileText);

  expect(problems).toEqual([{ kind: 'badField', field: 'settings' }]);
  expect(program.read().settings).toEqual({});
});
