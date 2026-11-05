import type { PlainValue } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { openAsProject } from './old-files';

// Each old block becomes ours acting as the old block does while running, not only as its name says.

test('adding to the old color sets our colour, so shade and grey reset as the old setter does', async () => {
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['incrementOne', {}], 0, 0, [0, 2, null]],
    [2, ['color', {}], 0, 0, [1]],
  ];

  const { project } = await openAsProject('add-color.tb', JSON.stringify(blocks));

  expect(project.blocks.b1).toEqual({
    name: 'turtle.set-color',
    slots: { color: { block: 'b1p' } },
  });
});

test('the old background takes the whole pen colour, joined as the hue, shade, grey text ours reads', async () => {
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['background', {}], 0, 0, [0, null]],
  ];

  const { project } = await openAsProject('background.tb', JSON.stringify(blocks));

  const plus = (left: string, right: PlainValue) => ({
    name: 'logic.plus',
    slots: { left: { block: left }, right },
  });
  expect(project.blocks.b1).toEqual({
    name: 'stage.set-background',
    slots: { color: { block: 'b1j3' } },
  });
  expect(project.blocks.b1j0).toEqual(plus('b1h', ', '));
  expect(project.blocks.b1j1).toEqual(plus('b1j0', { block: 'b1s' }));
  expect(project.blocks.b1j2).toEqual(plus('b1j1', ', '));
  expect(project.blocks.b1j3).toEqual(plus('b1j2', { block: 'b1g' }));
  expect(project.blocks.b1h).toEqual({ name: 'turtle.color' });
  expect(project.blocks.b1s).toEqual({ name: 'turtle.shade' });
  expect(project.blocks.b1g).toEqual({ name: 'turtle.grey' });
});

test('an old black or white value is the number the old app loads it as: 0 or 100', async () => {
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['setshade', {}], 0, 0, [0, 2, 3]],
    [2, ['black', {}], 0, 0, [1]],
    [3, ['setgrey', {}], 0, 0, [1, 4, null]],
    [4, ['white', {}], 0, 0, [3]],
  ];

  const { project } = await openAsProject('black-white.tb', JSON.stringify(blocks));

  expect(project.blocks.b1?.slots).toEqual({ shade: 0 });
  expect(project.blocks.b3?.slots).toEqual({ grey: 100 });
});

test('the old int rounds to the nearest whole number, so a half is added before our round-down', async () => {
  const blocks = [
    [0, ['print', {}], 0, 0, [null, 1, null]],
    [1, ['int', {}], 0, 0, [0, 2]],
    [2, ['box', {}], 0, 0, [1, 3]],
    [3, ['text', { value: 'size' }], 0, 0, [2]],
  ];

  const { project } = await openAsProject('int.tb', JSON.stringify(blocks));

  expect(project.blocks.b1).toEqual({
    name: 'logic.round-down',
    slots: { value: { block: 'b1h' } },
  });
  expect(project.blocks.b1h).toEqual({
    name: 'logic.plus',
    slots: { left: { block: 'b2' }, right: 0.5 },
  });
});
