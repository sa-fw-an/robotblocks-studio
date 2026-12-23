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
    [1, ['displaygrid', {}], 0, 0, [0, 2, 3]],
    [2, ['number', { value: 7 }], 0, 0, [1]],
    [3, ['forward', {}], 0, 0, [1, 4, null]],
    [4, ['number', { value: 50 }], 0, 0, [3]],
  ];

  const { project } = await openAsProject('unknown.tb', JSON.stringify(blocks));

  expect(project.blocks.b1).toEqual({
    name: 'old-app.displaygrid',
    slots: { arg1: 7 },
    next: 'b3',
  });
});

test('a broken file whose plus blocks are plugged into themselves still opens', async () => {
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['listen', {}], 0, 0, [0, 2, 3, null]],
    [2, ['plus', {}], 0, 0, [1, 2, 2]],
    [3, ['text', { value: 'jump' }], 0, 0, [1]],
  ];

  const { project } = await openAsProject('loop.tb', JSON.stringify(blocks));

  expect(project.blocks.b0?.name).toBe('logic.start');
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

test('a block that saves a drawing while running becomes the save SVG block with its file name', async () => {
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['savesvg', {}], 0, 0, [0, 2, 3]],
    [2, ['text', { value: 'drawing.svg' }], 0, 0, [1]],
    [3, ['penup', {}], 0, 0, [1, null]],
  ];

  const { project } = await openAsProject('save.tb', JSON.stringify(blocks));

  expect(project.blocks.b1).toEqual({
    name: 'export-svg.save-svg',
    slots: { file: 'drawing.svg' },
    next: 'b3',
  });
});

test('the block that records notation becomes the record notation block', async () => {
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['recordnotation', {}], 0, 0, [0, null]],
  ];

  const { project } = await openAsProject('record.tb', JSON.stringify(blocks));

  expect(project.blocks.b1).toEqual({ name: 'score.record-notation' });
});

test('a block that saves MusicXML while running becomes the save MusicXML block', async () => {
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['savemxml', {}], 0, 0, [0, 2, null]],
    [2, ['text', { value: 'song.xml' }], 0, 0, [1]],
  ];

  const { project } = await openAsProject('save.tb', JSON.stringify(blocks));

  expect(project.blocks.b1).toEqual({
    name: 'export-musicxml.save-musicxml',
    slots: { file: 'song.xml' },
  });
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

test("an old start's saved turtle place becomes the turtle's start place, and one at home saves none", async () => {
  const blocks = [
    [0, ['start', { xcor: -50, ycor: 20.5, heading: 450 }], 0, 0, [null, null, null]],
    [1, ['start', { xcor: 0, ycor: 0, heading: 0 }], 300, 0, [null, null, null]],
  ];

  const { project } = await openAsProject('places.tb', JSON.stringify(blocks));

  expect(project.pluginData).toEqual({
    turtle: { startPlaces: { b0: { x: -50, y: 20.5, heading: 90 } } },
  });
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

test("the old turtle's own get and set value with a turtle key become turtle get and set value", async () => {
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['setDict2', {}], 0, 0, [0, 2, 3, 4]],
    [2, ['turtlekey', { value: 'pen size' }], 0, 0, [1]],
    [3, ['number', { value: 10 }], 0, 0, [1]],
    [4, ['forward', {}], 0, 0, [1, 5, null]],
    [5, ['getDict2', {}], 0, 0, [4, 6]],
    [6, ['text', { value: 'heading' }], 0, 0, [5]],
  ];

  const { project } = await openAsProject('turtle-keys.tb', JSON.stringify(blocks));

  expect(project.blocks.b1).toEqual({
    name: 'turtle.set-value',
    slots: { key: 'pen-size', value: 10 },
    next: 'b4',
  });
  expect(project.blocks.b5).toEqual({ name: 'turtle.get-value', slots: { key: 'heading' } });
});

test("the old turtle's own set value keeps the dictionary for other keys and read-only ones", async () => {
  const blocks = [
    [0, ['setDict2', {}], 0, 0, [null, 1, 2, 3]],
    [1, ['text', { value: 'score' }], 0, 0, [0]],
    [2, ['number', { value: 1 }], 0, 0, [0]],
    [3, ['setDict2', {}], 0, 0, [0, 4, 5, null]],
    [4, ['turtlekey', { value: 'note value' }], 0, 0, [3]],
    [5, ['number', { value: 2 }], 0, 0, [3]],
  ];

  const { project } = await openAsProject('own-dictionary.tb', JSON.stringify(blocks));

  expect(project.blocks.b0?.name).toBe('data.set');
  expect(project.blocks.b3?.name).toBe('data.set');
});

test('a block that hands a value back to the page becomes return to URL', async () => {
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['returnToUrl', {}], 0, 0, [0, 2, null]],
    [2, ['number', { value: 7 }], 0, 0, [1]],
  ];

  const { project } = await openAsProject('return.tb', JSON.stringify(blocks));

  expect(project.blocks.b1).toEqual({ name: 'web-links.return-to-url', slots: { value: 7 } });
});

test('a name kept on an old start block becomes the start block name', async () => {
  const blocks = [[0, ['start', { name: 'conductor' }], 0, 0, [null, null, null]]];

  const { project } = await openAsProject('named.tb', JSON.stringify(blocks));

  expect(project.blocks.b0).toEqual({ name: 'logic.start', slots: { name: 'conductor' } });
});

test('an old start block with the default name start gets no name', async () => {
  const blocks = [[0, ['start', { name: 'start' }], 0, 0, [null, null, null]]];

  const { project } = await openAsProject('unnamed.tb', JSON.stringify(blocks));

  expect(project.blocks.b0).toEqual({ name: 'logic.start' });
});
