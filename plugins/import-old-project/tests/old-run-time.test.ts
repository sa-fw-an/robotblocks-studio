import { expect, test } from 'vitest';
import { openAsProject } from './old-files';

// Each old block becomes ours acting as the old block does while running, not only as its name says.

test('adding to the old color changes our turtle colour, which resets shade and grey as the old setter does', async () => {
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['incrementOne', {}], 0, 0, [0, 2, null]],
    [2, ['color', {}], 0, 0, [1]],
  ];

  const { project } = await openAsProject('add-color.tb', JSON.stringify(blocks));

  expect(project.blocks.b1).toEqual({
    name: 'turtle.change-value',
    slots: { key: 'color', by: 1 },
  });
});

test('the old add and subtract 1 on the pen size and the volume become our blocks that change them', async () => {
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['decrementOne', {}], 0, 0, [0, 2, 3]],
    [2, ['pensize', {}], 0, 0, [1]],
    [3, ['increment', {}], 0, 0, [1, 4, 5, null]],
    [4, ['notevolumefactor', {}], 0, 0, [3]],
    [5, ['text', { value: '-10' }], 0, 0, [3]],
  ];

  const { project } = await openAsProject('add-to-values.tb', JSON.stringify(blocks));

  expect(project.blocks.b1).toEqual({
    name: 'turtle.change-value',
    slots: { key: 'pen-size', by: -1 },
    next: 'b3',
  });
  expect(project.blocks.b3).toEqual({
    name: 'music.change-master-volume',
    slots: { by: -10 },
  });
});

test('an old run block keeps the name it was given, since ours finds a block by name too', async () => {
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['runblock', {}], 0, 0, [0, 2, null]],
    [2, ['text', { value: 'chorus' }], 0, 0, [1]],
  ];

  const { project } = await openAsProject('run-block.tb', JSON.stringify(blocks));

  expect(project.blocks.b1).toEqual({
    name: 'program-blocks.run-block',
    slots: { block: 'chorus' },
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

test('the old int becomes our round, which also rounds to the nearest whole number', async () => {
  const blocks = [
    [0, ['print', {}], 0, 0, [null, 1, null]],
    [1, ['int', {}], 0, 0, [0, 2]],
    [2, ['box', {}], 0, 0, [1, 3]],
    [3, ['text', { value: 'size' }], 0, 0, [2]],
  ];

  const { project } = await openAsProject('int.tb', JSON.stringify(blocks));

  expect(project.blocks.b1).toEqual({ name: 'logic.round', slots: { value: { block: 'b2' } } });
});

test('the old maths plugin blocks become our maths blocks', async () => {
  const blocks = [
    [0, ['print', {}], 0, 0, [null, 1, null]],
    [1, ['sin', {}], 0, 0, [0, 2]],
    [2, ['pi', {}], 0, 0, [1]],
  ];

  const { project } = await openAsProject('maths.tb', JSON.stringify(blocks));

  expect(project.blocks.b1).toEqual({ name: 'logic.sin', slots: { value: { block: 'b2' } } });
  expect(project.blocks.b2).toEqual({ name: 'logic.pi' });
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

test('the old note counters keep the blocks they count inside them', async () => {
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['print', {}], 0, 0, [0, 2, 4]],
    [2, ['notecounter2', {}], 0, 0, [1, 3]],
    [3, ['nameddo', { value: 'riff' }], 0, 0, [2, null]],
    [4, ['print', {}], 0, 0, [1, 5, null]],
    [5, ['notecounter', {}], 0, 0, [4, 6]],
    [6, ['nameddo', { value: 'riff' }], 0, 0, [5, 7]],
    [7, ['nameddo', { value: 'more' }], 0, 0, [6, null]],
  ];

  const { project } = await openAsProject('counter.tb', JSON.stringify(blocks));

  expect(project.blocks.b2).toEqual({ name: 'music.note-count-inside', inside: { do: 'b3' } });
  expect(project.blocks.b5).toEqual({ name: 'music.note-values-sum-inside', inside: { do: 'b6' } });
  expect(project.blocks.b6?.next).toBe('b7');
});

test('the old app heap blocks read and send a heap at their web address, as our web heap blocks do', async () => {
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['loadHeapFromApp', {}], 0, 0, [0, 2, 3, 4]],
    [2, ['text', { value: 'appName' }], 0, 0, [1]],
    [3, ['text', { value: '/scores.json' }], 0, 0, [1]],
    [4, ['saveHeapToApp', {}], 0, 0, [1, 5, 6, null]],
    [5, ['text', { value: 'appName' }], 0, 0, [4]],
    [6, ['text', { value: '/scores' }], 0, 0, [4]],
  ];

  const { project, reportLines } = await openAsProject('web-heap.tb', JSON.stringify(blocks));

  expect(project.blocks.b1).toEqual({
    name: 'data.load-heap-from-web',
    slots: { address: '/scores.json' },
    next: 'b4',
  });
  expect(project.blocks.b4).toEqual({
    name: 'data.save-heap-to-web',
    slots: { address: '/scores' },
  });
  expect(reportLines).toEqual([]);
});

test('an old "on click do action" becomes a stack of its own that starts when that turtle is clicked', async () => {
  const blocks = [
    [0, ['start', { name: 'Yertle' }], 0, 0, [null, 1, null]],
    [1, ['listen', {}], 0, 0, [0, 2, 3, 4]],
    [2, ['myclick', {}], 0, 0, [1]],
    [3, ['text', { value: 'jump' }], 0, 0, [1]],
    [4, ['penup', {}], 0, 0, [1, null]],
  ];

  const { project } = await openAsProject('click.tb', JSON.stringify(blocks));

  const clicked = project.stacks
    .map(({ top }) => project.blocks[top])
    .find((block) => block?.name === 'sensors.when-turtle-clicked');
  expect(clicked?.slots).toEqual({ turtle: 'Yertle' });
  expect(project.blocks[clicked?.inside?.do ?? '']).toMatchObject({
    name: 'logic.do',
    slots: { name: 'jump' },
  });
  expect(project.blocks.b0?.inside).toEqual({ do: 'b4' });
});
