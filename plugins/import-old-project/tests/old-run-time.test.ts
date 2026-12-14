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

test('the old background takes the whole pen colour, through our pen colour block', async () => {
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['background', {}], 0, 0, [0, null]],
  ];

  const { project } = await openAsProject('background.tb', JSON.stringify(blocks));

  expect(project.blocks.b1).toEqual({
    name: 'stage.set-background',
    slots: { color: { block: 'b1c' } },
  });
  expect(project.blocks.b1c).toEqual({ name: 'turtle.pen-color' });
});

test('the old scroll moves the drawing the other way sideways, so a typed x changes sign', async () => {
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['scrollxy', {}], 0, 0, [0, 2, 3, null]],
    [2, ['number', { value: 40 }], 0, 0, [1]],
    [3, ['number', { value: 30 }], 0, 0, [1]],
  ];

  const { project } = await openAsProject('scroll.tb', JSON.stringify(blocks));

  expect(project.blocks.b1).toEqual({ name: 'stage.scroll', slots: { x: -40, y: 30 } });
});

test('an old scroll x worked out while running goes through a negative block', async () => {
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['scrollxy', {}], 0, 0, [0, 2, 3, null]],
    [2, ['x', {}], 0, 0, [1]],
    [3, ['number', { value: 0 }], 0, 0, [1]],
  ];

  const { project } = await openAsProject('scroll-x.tb', JSON.stringify(blocks));

  expect(project.blocks.b1?.slots).toEqual({ x: { block: 'b1n' }, y: 0 });
  expect(project.blocks.b1n).toEqual({ name: 'logic.negative', slots: { value: { block: 'b2' } } });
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

test('the old chord builder opens our Chord builder, in the key of the set key block inside it', async () => {
  const blocks = [
    [0, ['chordbuilder', {}], 0, 0, [null, 1, 4]],
    [1, ['setkey2', {}], 0, 0, [0, 2, 3, null]],
    [2, ['notename', { value: 'G' }], 0, 0, [1]],
    [3, ['modename', { value: 'minor' }], 0, 0, [1]],
    [4, ['hiddennoflow', {}], 0, 0, [0, null]],
  ];

  const { project } = await openAsProject('chord-builder.tb', JSON.stringify(blocks));

  expect(project.blocks.b0).toEqual({ name: 'chord-builder.chord-builder', inside: { do: 'b1' } });
  expect(project.blocks.b1).toEqual({ name: 'music.set-key', slots: { key: 'G', mode: 'minor' } });
});

test('the old LEGO bricks block opens our Lego Scanner, with its pitch blocks inside', async () => {
  const blocks = [
    [0, ['legobricks', {}], 0, 0, [null, 1, 4]],
    [1, ['pitch', {}], 0, 0, [0, 2, 3, null]],
    [2, ['solfege', { value: 'mi' }], 0, 0, [1]],
    [3, ['number', { value: 4 }], 0, 0, [1]],
    [4, ['hiddennoflow', {}], 0, 0, [0, null]],
  ];

  const { project } = await openAsProject('lego.tb', JSON.stringify(blocks));

  expect(project.blocks.b0).toEqual({ name: 'lego-scanner.lego-scanner', inside: { do: 'b1' } });
  expect(project.blocks.b1?.name).toBe('music.pitch');
});

test('the old note to frequency gives the hertz of its name and octave, as our pitch to hertz does', async () => {
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['print', {}], 0, 0, [0, 2, null]],
    [2, ['tofrequency', {}], 0, 0, [1, 3, 4]],
    [3, ['notename', { value: 'G' }], 0, 0, [2]],
    [4, ['number', { value: 5 }], 0, 0, [2]],
  ];

  const { project } = await openAsProject('to-frequency.tb', JSON.stringify(blocks));

  expect(project.blocks.b2).toEqual({
    name: 'music.pitch-to-hertz',
    slots: { pitch: { name: 'G', octave: 5 } },
  });
});
