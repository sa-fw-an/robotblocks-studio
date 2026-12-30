import { expect, test } from 'vitest';
import type { EditStep } from '@rbs/plugin-api';
import { makeSmallProgram } from './test-setup';

// Touches a block's link, slot and folding, a stack, plugin data and an asset in one step.
const EVERY_KIND_OF_CHANGE: EditStep = {
  label: 'Change many things',
  source: 'user',
  changes: [
    { kind: 'setSlot', id: 'b3', slot: 'words', before: 'hi', after: 'bye' },
    { kind: 'setCollapsed', id: 'b2', before: false, after: true },
    { kind: 'setLink', parent: 'b2', place: { kind: 'mouth', mouth: 'do' }, before: 'b3' },
    { kind: 'addStack', index: 1, stack: { top: 'b3', x: 0, y: 0 } },
    { kind: 'moveStack', top: 'b1', before: { x: 10, y: 20 }, after: { x: 30, y: 40 } },
    { kind: 'setPluginData', plugin: 'logic', after: { count: 1 } },
    {
      kind: 'addAsset',
      asset: {
        id: 'a1',
        name: 'a.png',
        type: 'image/png',
        size: 3,
        hash: 'h1',
        file: 'assets/h1.png',
      },
    },
  ],
  focus: [],
};

test('an edit step leaves the project from before the step as it was', () => {
  const { program } = makeSmallProgram();
  const before = program.read();
  const snapshot = structuredClone(before);

  program.apply(EVERY_KIND_OF_CHANGE);

  expect(before).toEqual(snapshot);
  expect(program.read()).not.toEqual(snapshot);
});

test('undo after a step with every kind of change gives back the same project', () => {
  const { program } = makeSmallProgram();
  const snapshot = structuredClone(program.read());

  program.apply(EVERY_KIND_OF_CHANGE);
  program.undo();

  expect(program.read()).toEqual(snapshot);
});

test('a refused edit step leaves the project as it was', () => {
  const { program } = makeSmallProgram();
  const snapshot = structuredClone(program.read());
  const breaksALink: EditStep = {
    ...EVERY_KIND_OF_CHANGE,
    changes: [
      { kind: 'setSlot', id: 'b3', slot: 'words', before: 'hi', after: 'bye' },
      { kind: 'setLink', parent: 'b1', place: { kind: 'mouth', mouth: 'do' }, before: 'b2' },
    ],
  };

  expect(() => {
    program.apply(breaksALink);
  }).toThrow('Block b2 is not in any stack');
  expect(program.read()).toEqual(snapshot);
});
