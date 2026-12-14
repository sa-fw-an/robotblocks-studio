import type { AddedFile } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { openAsProject } from './old-files';

// A 1×1 PNG picture, as the old media block holds it.
const PICTURE_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const PICTURE = `data:image/png;base64,${PICTURE_BASE64}`;

test('an old block we have no block for becomes a placeholder that keeps its name and values', async () => {
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['notecounter', {}], 0, 0, [0, 2, 3]],
    [2, ['number', { value: 7 }], 0, 0, [1]],
    [3, ['forward', {}], 0, 0, [1, 4, null]],
    [4, ['number', { value: 50 }], 0, 0, [3]],
  ];

  const { project } = await openAsProject('unknown.tb', JSON.stringify(blocks));

  expect(project.blocks.b1).toEqual({
    name: 'old-app.notecounter',
    slots: { arg1: 7 },
    next: 'b3',
  });
});

test('a picture in a media block becomes one of the project files, and the image block points at it', async () => {
  const blocks = [
    [0, ['show', {}], 0, 0, [null, 1, 2, null]],
    [1, ['number', { value: 30 }], 0, 0, [0]],
    [2, ['media', { value: PICTURE }], 0, 0, [0]],
  ];
  const kept: AddedFile[] = [];

  const { project } = await openAsProject('picture.tb', JSON.stringify(blocks), kept);

  expect(kept.map((file) => [file.name, file.type])).toEqual([['picture-1.png', 'image/png']]);
  expect(kept[0]?.bytes).toEqual(
    Uint8Array.from(atob(PICTURE_BASE64), (letter) => letter.charCodeAt(0)),
  );
  expect(project.assets.map((asset) => asset.id)).toEqual(['a1']);
  expect(project.blocks.b2).toEqual({ name: 'media.image', slots: { file: { asset: 'a1' } } });
  expect(project.blocks.b0?.slots).toEqual({ size: 30, what: { block: 'b2' } });
});

test('a sound in a custom sample becomes one of the project files, named as the old file was', async () => {
  const blocks = [
    [0, ['customsample', {}], 0, 0, [null, 1, 2, 3]],
    [1, ['audiofile', { value: ['click.mp3', 'data:audio/mpeg;base64,AAAA'] }], 0, 0, [0]],
    [2, ['solfege', { value: 'sol' }], 0, 0, [0]],
    [3, ['number', { value: 4 }], 0, 0, [0]],
  ];
  const kept: AddedFile[] = [];

  const { project } = await openAsProject('sample.tb', JSON.stringify(blocks), kept);

  expect(kept.map((file) => file.name)).toEqual(['click.mp3']);
  expect(project.blocks.b0?.slots).toEqual({ pitch: 'G', octave: 4, file: { asset: 'a1' } });
});

test('a block linked in a loop by a broken file is converted once, and nothing hangs', async () => {
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['forward', {}], 0, 0, [0, null, 2]],
    [2, ['right', {}], 0, 0, [1, null, 1]],
  ];

  const { project } = await openAsProject('loop.tb', JSON.stringify(blocks));

  expect(Object.keys(project.blocks).toSorted()).toEqual(['b0', 'b1', 'b2']);
  expect(project.blocks.b2?.next).toBeUndefined();
});

test('a block named like a field every object has is only a placeholder', async () => {
  const blocks = [[0, ['constructor', {}], 0, 0, [null, null]]];

  const { project } = await openAsProject('odd.tb', JSON.stringify(blocks));

  expect(project.blocks.b0?.name).toBe('old-app.constructor');
});

test('a block that saves a drawing while running is left out, and the blocks below move up', async () => {
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['savesvg', {}], 0, 0, [0, 2, 3]],
    [2, ['text', { value: 'drawing.svg' }], 0, 0, [1]],
    [3, ['penup', {}], 0, 0, [1, null]],
  ];

  const { project } = await openAsProject('save.tb', JSON.stringify(blocks));

  expect(project.blocks.b0).toEqual({ name: 'logic.start', inside: { do: 'b3' } });
  expect(project.blocks.b1).toBeUndefined();
});

test('an old set colour after shade 0 becomes our set colour, so the pen is coloured again, not black', async () => {
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['setshade', {}], 0, 0, [0, 2, 3]],
    [2, ['number', { value: 0 }], 0, 0, [1]],
    [3, ['setcolor', {}], 0, 0, [1, 4, null]],
    [4, ['number', { value: 70 }], 0, 0, [3]],
  ];

  const { project } = await openAsProject('colors.tb', JSON.stringify(blocks));

  expect(project.blocks.b3).toEqual({ name: 'turtle.set-color', slots: { color: 70 } });
});

test('a muted old start opens muted, as music keeps it, and other starts stay as they were', async () => {
  const blocks = [
    [0, ['start', { muted: true }], 0, 0, [null, null, null]],
    [1, ['start', {}], 300, 0, [null, null, null]],
  ];

  const { project } = await openAsProject('muted.tb', JSON.stringify(blocks));

  expect(project.pluginData).toEqual({ music: { muted: ['b0'], soloed: [] } });
});

test('an old project with no muted start keeps no music data', async () => {
  const blocks = [[0, ['start', {}], 0, 0, [null, null, null]]];

  const { project } = await openAsProject('plain.tb', JSON.stringify(blocks));

  expect(project.pluginData).toEqual({});
});

test('an old clamp of a number becomes our keep-between, with the value, low and high in order', async () => {
  const blocks = [
    [0, ['print', {}], 0, 0, [null, 1, null]],
    [1, ['clampNumber', {}], 0, 0, [0, 2, 3, 4]],
    [2, ['number', { value: 150 }], 0, 0, [1]],
    [3, ['number', { value: 0 }], 0, 0, [1]],
    [4, ['text', { value: '100' }], 0, 0, [1]],
  ];

  const { project } = await openAsProject('clamp-number.tb', JSON.stringify(blocks));

  expect(project.blocks.b1).toEqual({
    name: 'logic.keep-between',
    slots: { value: 150, low: 0, high: 100 },
  });
});

test('the old red, green and blue blocks read the pixel under the turtle, as they did', async () => {
  const blocks = [
    [0, ['print', {}], 0, 0, [null, 1, 2]],
    [1, ['getred', {}], 0, 0, [0]],
    [2, ['print', {}], 0, 0, [0, 3, 4]],
    [3, ['getgreen', {}], 0, 0, [2]],
    [4, ['print', {}], 0, 0, [2, 5, null]],
    [5, ['getblue', {}], 0, 0, [4]],
  ];

  const { project } = await openAsProject('pixels.tb', JSON.stringify(blocks));

  expect([project.blocks.b1, project.blocks.b3, project.blocks.b5]).toEqual([
    { name: 'sensors.pixel-red' },
    { name: 'sensors.pixel-green' },
    { name: 'sensors.pixel-blue' },
  ]);
});
