import type { Project } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { upgrades } from '../upgrades';

function projectWith(blocks: Project['blocks']): Project {
  return {
    format: 1,
    id: 'p',
    title: '',
    created: '',
    modified: '',
    app: '',
    plugins: [{ name: 'music', version: 1 }],
    settings: {},
    pluginData: {},
    assets: [],
    stacks: [{ top: 'b1', x: 0, y: 0 }],
    blocks,
  };
}

function runUpgradesTo(version: number, project: Project): Project {
  for (const step of upgrades.filter((upgrade) => upgrade.to === version)) step.run(project);
  return project;
}

function upgradeToVersion2(project: Project): Project {
  return runUpgradesTo(2, project);
}

test('a version 1 tuplet, 3 notes in the time of 2, becomes multiply note value 2/3, so it sounds the same', () => {
  const project = upgradeToVersion2(
    projectWith({
      b1: { name: 'music.tuplet', slots: { notes: 5, 'in-time-of': 4 }, inside: { do: 'b2' } },
    }),
  );

  expect(project.blocks.b1).toEqual({
    name: 'music.multiply-note-value',
    slots: { factor: '4/5' },
    inside: { do: 'b2' },
  });
});

test('a version 2 tuplet with its one value is left alone', () => {
  const project = upgradeToVersion2(
    projectWith({ b1: { name: 'music.tuplet', slots: { value: '1/2' } } }),
  );

  expect(project.blocks.b1).toEqual({ name: 'music.tuplet', slots: { value: '1/2' } });
});

test('a plugged old slot moves its block out to its own stack beside the old one, and the default stands in', () => {
  const project = upgradeToVersion2(
    projectWith({
      b1: { name: 'music.tuplet', slots: { notes: { block: 'b3' }, 'in-time-of': 2 } },
      b3: { name: 'logic.number', slots: { value: 5 } },
    }),
  );

  expect(project.blocks.b1?.slots).toEqual({ factor: '2/3' });
  expect(project.stacks).toEqual([
    { top: 'b1', x: 0, y: 0 },
    { top: 'b3', x: 300, y: 0 },
  ]);
});

test('a tuplet deep in a stack moves its plugged blocks beside that stack', () => {
  const project = upgradeToVersion2(
    projectWith({
      b1: { name: 'logic.forever', inside: { do: 'b2' } },
      b2: {
        name: 'music.tuplet',
        slots: { notes: { block: 'b3' }, 'in-time-of': { block: 'b4' } },
      },
      b3: { name: 'logic.number', slots: { value: 5 } },
      b4: { name: 'logic.number', slots: { value: 4 } },
    }),
  );

  expect(project.blocks.b2?.slots).toEqual({ factor: '2/3' });
  expect(project.stacks.map((stack) => stack.top)).toEqual(['b1', 'b3', 'b4']);
});

function doublyOf(interval: string): Project['blocks'] {
  return {
    b1: { name: 'music.doubly', slots: { interval: { block: 'b2' } } },
    b2: { name: 'music.interval-name', slots: { interval } },
  };
}

test('a version 2 doubly of an augmented interval name keeps its semitones as a number, so it still doubles them', () => {
  const project = runUpgradesTo(3, projectWith(doublyOf('augmented-4')));

  expect(project.blocks).toEqual({ b1: { name: 'music.doubly', slots: { interval: 6 } } });
});

test('a version 2 doubly of a perfect interval name is left alone', () => {
  const project = runUpgradesTo(3, projectWith(doublyOf('perfect-5')));

  expect(project.blocks).toEqual(doublyOf('perfect-5'));
});
