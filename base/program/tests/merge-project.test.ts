import { expect, test } from 'vitest';
import type { Project, ProjectAsset } from '@rbs/plugin-api';
import { createProgram, ProjectFileError } from '../src/index';
import type { InstalledPlugin, PasteSetup } from '../src/index';
import { makeProject, makeSetup, makeSmallProgram } from './test-setup';

const BELL: ProjectAsset = {
  id: 'a1',
  name: 'bell.wav',
  type: 'audio/wav',
  size: 4,
  hash: 'bell-hash',
  file: 'assets/a1.wav',
};

function mergeSetup(storedAssetHashes: string[] = []): PasteSetup {
  let count = 0;
  return {
    label: 'Merge',
    at: { x: 500, y: 300 },
    makeId: () => {
      count += 1;
      return `n${count}`;
    },
    storedAssetHashes: new Set(storedAssetHashes),
  };
}

// Two stacks: start → print "sea" at 40, 60, and a repeat holding a print at 240, 20.
function makeOtherProject(): Project {
  const project = makeProject(
    {
      b1: { name: 'logic.start', inside: { do: 'b2' } },
      b2: { name: 'logic.print', slots: { words: 'sea' } },
      c1: { name: 'logic.repeat', slots: { times: 2 }, inside: { do: 'c2' } },
      c2: { name: 'logic.print', slots: { words: 'wave' } },
    },
    [
      { top: 'b1', x: 40, y: 60 },
      { top: 'c1', x: 240, y: 20 },
    ],
  );
  return { ...project, id: 'p_other', title: 'Other', settings: { logic: { speed: 9 } } };
}

test('a merge adds every block of the other project with new ids, and keeps their links', () => {
  const { program } = makeSmallProgram();

  program.merge(JSON.stringify(makeOtherProject()), mergeSetup());

  const blocks = program.read().blocks;
  expect(Object.keys(blocks).toSorted()).toEqual(['b1', 'b2', 'b3', 'n1', 'n2', 'n3', 'n4']);
  expect(blocks.b1).toEqual({ name: 'logic.start', inside: { do: 'b2' } });
  expect(blocks.n1).toEqual({ name: 'logic.start', inside: { do: 'n2' } });
  expect(blocks.n2).toEqual({ name: 'logic.print', slots: { words: 'sea' } });
  expect(blocks.n3).toEqual({ name: 'logic.repeat', slots: { times: 2 }, inside: { do: 'n4' } });
});

test('the merged stacks keep their layout, with their top-left corner at the given spot', () => {
  const { program } = makeSmallProgram();

  program.merge(JSON.stringify(makeOtherProject()), mergeSetup());

  expect(program.read().stacks).toEqual([
    { top: 'b1', x: 10, y: 20 },
    { top: 'n1', x: 500, y: 340 },
    { top: 'n3', x: 700, y: 300 },
  ]);
});

test('one undo takes the whole merge back', () => {
  const { program } = makeSmallProgram();
  const before = program.read();

  program.merge(JSON.stringify(makeOtherProject()), mergeSetup());
  program.undo();

  expect(program.read()).toEqual(before);
});

test("a merge keeps this project's id, title and settings", () => {
  const { program } = makeSmallProgram();
  const before = program.read();

  program.merge(JSON.stringify(makeOtherProject()), mergeSetup());

  const { id, title, settings } = program.read();
  expect({ id, title, settings }).toEqual({
    id: before.id,
    title: before.title,
    settings: before.settings,
  });
});

test("the other project's files come along, and a file this project has is used once", () => {
  const { setup } = makeSetup();
  const horn = { ...BELL, id: 'a2', name: 'horn.wav', hash: 'horn-hash', file: 'assets/a2.wav' };
  const program = createProgram(setup, {
    ...makeProject({}, []),
    assets: [{ ...BELL, id: 'mine' }],
  });
  const other = { ...makeOtherProject(), assets: [BELL, horn] };

  program.merge(JSON.stringify(other), mergeSetup(['bell-hash', 'horn-hash']));

  expect(program.read().assets.map((asset) => asset.name)).toEqual(['bell.wav', 'horn.wav']);
});

test('a merge says what the open check found, as program.merged', () => {
  const { setup, sent } = makeSetup();
  const program = createProgram(setup, makeProject({}, []));
  const other = makeProject({ s1: { name: 'paint.stamp' } }, [{ top: 's1', x: 0, y: 0 }]);

  const problems = program.merge(JSON.stringify(other), mergeSetup());

  expect(problems).toEqual([{ kind: 'missingPlugin', block: 's1', plugin: 'paint' }]);
  expect(sent.at(-1)).toEqual({ name: 'program.merged', data: { problems } });
});

test('a merged project is upgraded first, the same way as opening it', () => {
  const addBang = (project: Project) => {
    const slots = project.blocks.b1?.slots;
    if (typeof slots?.words === 'string') slots.words = `${slots.words}!`;
  };
  const logic: InstalledPlugin = { name: 'logic', version: 2, upgrades: [{ to: 2, run: addBang }] };
  const { setup } = makeSetup([logic]);
  const program = createProgram(setup, makeProject({}, []));
  const old = makeProject({ b1: { name: 'logic.print', slots: { words: 'old' } } }, [
    { top: 'b1', x: 0, y: 0 },
  ]);

  program.merge(JSON.stringify(old), mergeSetup());

  expect(program.read().blocks.n1?.slots).toEqual({ words: 'old!' });
});

test('a newer format is refused, and the project stays as it was', () => {
  const { program } = makeSmallProgram();
  const before = program.read();
  const newer = { ...makeOtherProject(), format: 2 };

  expect(() => program.merge(JSON.stringify(newer), mergeSetup())).toThrow(
    new ProjectFileError('newerFormat'),
  );
  expect(program.read()).toBe(before);
});
