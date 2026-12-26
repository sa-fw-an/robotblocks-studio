import { expect, test } from 'vitest';
import type { Project } from '@rbs/plugin-api';
import { createProgram } from '../src/index';
import type { InstalledPlugin } from '../src/index';
import { makeProject, makeSetup } from './test-setup';

function savedAtVersion(version: number, words: string): string {
  const project = makeProject({ b1: { name: 'logic.print', slots: { words } } }, [
    { top: 'b1', x: 0, y: 0 },
  ]);
  return JSON.stringify({ ...project, plugins: [{ name: 'logic', version }] });
}

function addToWords(extra: string) {
  return (project: Project) => {
    const slots = project.blocks.b1?.slots;
    if (typeof slots?.words === 'string') slots.words = `${slots.words}${extra}`;
  };
}

function openWith(plugin: InstalledPlugin, fileText: string) {
  const { setup } = makeSetup([plugin]);
  const program = createProgram(setup, makeProject({}, []));
  const problems = program.open(fileText);
  return { program, problems };
}

test('plugin upgrades run in order across several versions, from the saved version up', () => {
  const logic: InstalledPlugin = {
    name: 'logic',
    version: 4,
    upgrades: [
      { to: 4, run: addToWords('-4') },
      { to: 2, run: addToWords('-2') },
      { to: 3, run: addToWords('-3') },
    ],
  };

  const { program, problems } = openWith(logic, savedAtVersion(2, 'saved'));

  expect(program.read().blocks.b1?.slots).toEqual({ words: 'saved-3-4' });
  expect(program.read().plugins).toEqual([{ name: 'logic', version: 4 }]);
  expect(problems).toEqual([]);
});

test('a project saved at the installed version runs no upgrades', () => {
  const logic: InstalledPlugin = {
    name: 'logic',
    version: 1,
    upgrades: [{ to: 1, run: addToWords('!') }],
  };

  const { program } = openWith(logic, savedAtVersion(1, 'saved'));

  expect(program.read().blocks.b1?.slots).toEqual({ words: 'saved' });
});

test('an upgrade that throws keeps the old data, as placeholders, and is reported', () => {
  const failing = () => {
    throw new Error('broken upgrade');
  };
  const logic: InstalledPlugin = {
    name: 'logic',
    version: 3,
    upgrades: [
      { to: 2, run: addToWords('-2') },
      { to: 3, run: failing },
    ],
  };

  const { program, problems } = openWith(logic, savedAtVersion(1, 'saved'));

  expect(program.read().blocks.b1?.slots).toEqual({ words: 'saved' });
  expect(problems).toEqual([{ kind: 'upgradeFailed', plugin: 'logic' }]);
  expect(program.save()).toContain('"version": 1');
});

test('a newer plugin version opens, keeps its version on save, and is reported', () => {
  const { program, problems } = openWith(
    { name: 'logic', version: 1, upgrades: [] },
    savedAtVersion(4, 'saved'),
  );

  expect(problems).toEqual([{ kind: 'newerPlugin', plugin: 'logic' }]);
  expect(program.read().blocks.b1?.slots).toEqual({ words: 'saved' });
  expect(JSON.parse(program.save())).toMatchObject({ plugins: [{ name: 'logic', version: 4 }] });
});

test('check upgrades project file text like open, but leaves the open project as it is', () => {
  const logic: InstalledPlugin = {
    name: 'logic',
    version: 2,
    upgrades: [{ to: 2, run: addToWords('-2') }],
  };
  const { setup } = makeSetup([logic]);
  const program = createProgram(setup, makeProject({}, []));

  const checked = program.check(savedAtVersion(1, 'saved'));

  expect(checked.project.blocks.b1?.slots).toEqual({ words: 'saved-2' });
  expect(program.read().blocks).toEqual({});
});

const REPAIRS_PRINT: InstalledPlugin = {
  name: 'logic',
  version: 1,
  upgrades: [],
  repairPlaceholders: (project) => {
    for (const block of Object.values(project.blocks)) {
      if (block.name === 'old.print') block.name = 'logic.print';
    }
  },
};

const OLD_PRINT = JSON.stringify(
  makeProject({ b1: { name: 'old.print', slots: { words: 'hi' } } }, [{ top: 'b1', x: 0, y: 0 }]),
);

test('a plugin can turn its old placeholders into blocks as a project opens, with nothing to report', () => {
  const { program, problems } = openWith(REPAIRS_PRINT, OLD_PRINT);

  expect(program.read().blocks.b1).toEqual({ name: 'logic.print', slots: { words: 'hi' } });
  expect(problems).toEqual([]);
});

test('a shared project keeps its placeholders, so everyone sharing it holds the same blocks', () => {
  const { program } = openWith(REPAIRS_PRINT, OLD_PRINT);

  program.share({ seq: 0, agreedText: OLD_PRINT, onWaiting: () => undefined });

  expect(program.read().blocks.b1?.name).toBe('old.print');
});
