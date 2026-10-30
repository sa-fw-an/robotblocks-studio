import { createHash } from 'node:crypto';
import { expect, test } from 'vitest';
import { convertV3Project } from '../v3-examples/convert-v3-project.ts';
import { readV3Blocks } from '../v3-examples/read-v3-file.ts';

// A v3 file's blocks, written as v3 writes them: [id, name or [name, { value }], x, y, connections].
function convert(entries: unknown[]) {
  const blocks = readV3Blocks('test.tb', JSON.stringify(entries));
  return convertV3Project(blocks, 'p_test', 'Test');
}

// Four bytes standing in for a PNG picture, written as v3 writes it, and the asset id our store gives them.
const PICTURE_BYTES = new Uint8Array([137, 80, 78, 71]);
const PICTURE_BASE64 = Buffer.from(PICTURE_BYTES).toString('base64');
const PICTURE_HASH = createHash('sha256').update(PICTURE_BYTES).digest('hex');
const PICTURE_ID = `a${PICTURE_HASH.slice(0, 12)}`;

const NAMED_START = [0, ['start', {}], 0, 0, [null, 1, null]];
const SET_NAME = [1, 'setturtlename2', 0, 0, [0, 2, 3]];
const NAME = [2, ['text', { value: 'drum' }], 0, 0, [1]];

test('v3’s "on click do action" in a start stack becomes "when turtle clicked" for that turtle', () => {
  const { project, unsupported } = convert([
    NAMED_START,
    SET_NAME,
    NAME,
    [3, 'listen', 0, 0, [1, 4, 5, null]],
    [4, 'myclick', 0, 0, [3]],
    [5, ['text', { value: 'beat' }], 0, 0, [3]],
  ]);

  expect(project.blocks.b3w).toEqual({
    name: 'sensors.when-turtle-clicked',
    slots: { turtle: 'drum' },
    inside: { do: 'b3d' },
  });
  expect(project.blocks.b3d).toEqual({ name: 'logic.do', slots: { name: 'beat', inputs: [] } });
  expect(unsupported.size).toBe(0);
});

test('v3’s cursor over event becomes "when cursor over turtle"', () => {
  const { project } = convert([
    NAMED_START,
    [1, 'listen', 0, 0, [0, 2, 3, null]],
    [2, 'mycursorover', 0, 0, [1]],
    [3, ['text', { value: 'glow' }], 0, 0, [1]],
  ]);

  expect(project.blocks.b1w).toMatchObject({
    name: 'sensors.when-cursor-over',
    slots: { turtle: '' },
  });
});

test('v3’s avatar becomes our avatar, and its picture block an image of that picture', () => {
  const { project } = convert([
    NAMED_START,
    [1, 'turtleshell', 0, 0, [0, 2, 3, null]],
    [2, ['number', { value: 55 }], 0, 0, [1]],
    [3, ['media', { value: `data:image/png;base64,${PICTURE_BASE64}` }], 0, 0, [1]],
  ]);

  expect(project.blocks.b1).toEqual({
    name: 'media.costume',
    slots: { size: 55, picture: { block: 'b3' } },
  });
  expect(project.blocks.b3).toEqual({
    name: 'media.image',
    slots: { file: { asset: PICTURE_ID } },
  });
  expect(project.plugins.map((plugin) => plugin.name)).toEqual(['logic', 'stage', 'media']);
});

test('v3’s picture inside a media block is kept as a project asset, with its bytes', () => {
  const { project, assetFiles } = convert([
    [0, ['media', { value: `data:image/png;base64,${PICTURE_BASE64}` }], 0, 0, [null]],
  ]);

  expect(project.assets).toEqual([
    {
      id: PICTURE_ID,
      name: 'picture-1.png',
      type: 'image/png',
      size: 4,
      hash: PICTURE_HASH,
      file: `assets/${PICTURE_ID}.png`,
    },
  ]);
  expect(assetFiles.get(`assets/${PICTURE_ID}.png`)).toEqual(PICTURE_BYTES);
});

test('the same picture in two media blocks is kept once', () => {
  const picture = `data:image/png;base64,${PICTURE_BASE64}`;
  const { project } = convert([
    [0, ['media', { value: picture }], 0, 0, [null]],
    [1, ['media', { value: picture }], 0, 0, [null]],
  ]);

  expect(project.assets).toHaveLength(1);
  expect(project.blocks.b1).toEqual(project.blocks.b0);
});

test('a media block holding something other than a picture becomes an image with no file', () => {
  const { project } = convert([
    [0, ['media', { value: 'data:text/html;base64,PHA+' }], 0, 0, [null]],
  ]);

  expect(project.blocks.b0).toEqual({ name: 'media.image' });
  expect(project.assets).toEqual([]);
});

test('a picture written straight into show is left out, so the app never reaches outside', () => {
  const { project } = convert([
    NAMED_START,
    [1, 'show', 0, 0, [0, 2, 3, null]],
    [2, ['number', { value: 24 }], 0, 0, [1]],
    [3, ['text', { value: 'https://example.org/cat.png' }], 0, 0, [1]],
  ]);

  expect(project.blocks.b1).toEqual({ name: 'media.show', slots: { size: 24 } });
});

test('v3’s input and input value become ask and answer', () => {
  const { project } = convert([
    NAMED_START,
    [1, 'input', 0, 0, [0, 2, 3]],
    [2, ['text', { value: 'Name?' }], 0, 0, [1]],
    [3, 'print', 0, 0, [1, 4, null]],
    [4, 'inputvalue', 0, 0, [3]],
  ]);

  expect(project.blocks.b1).toEqual({
    name: 'sensors.ask',
    slots: { question: 'Name?' },
    next: 'b3',
  });
  expect(project.blocks.b4).toEqual({ name: 'sensors.answer' });
});

test('v3’s begin fill … end fill becomes a fill holding the blocks between them', () => {
  const { project } = convert([
    NAMED_START,
    [1, 'beginfill', 0, 0, [0, 2]],
    [2, 'forward', 0, 0, [1, 3, 4]],
    [3, ['number', { value: 100 }], 0, 0, [2]],
    [4, 'endfill', 0, 0, [2, 5]],
    [5, 'penup', 0, 0, [4, null]],
  ]);

  expect(project.blocks.b1).toEqual({ name: 'turtle.fill', inside: { do: 'b2' }, next: 'b5' });
  expect(project.blocks.b2).toEqual({ name: 'turtle.forward', slots: { steps: 100 } });
});

test('v3’s background with three numbers fills the stage with that colour', () => {
  const { project } = convert([
    NAMED_START,
    [1, 'fillscreen', 0, 0, [0, 2, 3, 4, null]],
    [2, ['number', { value: 0 }], 0, 0, [1]],
    [3, ['number', { value: 100 }], 0, 0, [1]],
    [4, ['number', { value: 0 }], 0, 0, [1]],
  ]);

  expect(project.blocks.b1).toEqual({
    name: 'stage.set-background',
    slots: { color: { hue: 0, shade: 100, grey: 0 } },
  });
});

test('v3’s plain background takes the pen’s hue', () => {
  const { project } = convert([NAMED_START, [1, 'background', 0, 0, [0, null]]]);

  expect(project.blocks.b1).toEqual({
    name: 'stage.set-background',
    slots: { color: { block: 'b1c' } },
  });
  expect(project.blocks.b1c).toEqual({ name: 'turtle.color' });
});

test('printing v3’s grid block shows that grid; other prints stay prints', () => {
  const { project } = convert([
    NAMED_START,
    [1, 'print', 0, 0, [0, 2, 3]],
    [2, ['grid', { value: 'polar' }], 0, 0, [1]],
    [3, 'print', 0, 0, [1, 4, null]],
    [4, ['text', { value: 'hi' }], 0, 0, [3]],
  ]);

  expect(project.blocks.b1).toEqual({
    name: 'stage.show-grid',
    slots: { grid: 'polar' },
    next: 'b3',
  });
  expect(project.blocks.b3).toEqual({ name: 'logic.print', slots: { value: 'hi' } });
});

test('v3’s Cartesian/Polar grid becomes both grids at once', () => {
  const { project } = convert([
    NAMED_START,
    [1, 'print', 0, 0, [0, 2, null]],
    [2, ['grid', { value: 'Cartesian/Polar' }], 0, 0, [1]],
  ]);

  expect(project.blocks.b1).toEqual({
    name: 'stage.show-grid',
    slots: { grid: 'cartesian-polar' },
  });
});

test.each([
  ['treble', 'treble'],
  ['grand staff', 'grand'],
  ['mezzo-soprano', 'mezzo-soprano'],
  ['alto', 'alto'],
  ['tenor', 'tenor'],
  ['bass', 'bass'],
])('printing v3’s %s grid shows music’s %s staff', (v3Name, staff) => {
  const { project, unsupported } = convert([
    NAMED_START,
    [1, 'print', 0, 0, [0, 2, null]],
    [2, ['grid', { value: v3Name }], 0, 0, [1]],
  ]);

  expect(project.blocks.b1).toEqual({ name: 'music.show-staff', slots: { staff } });
  expect(unsupported.size).toBe(0);
});

test('v3’s note in milliseconds becomes a note in seconds', () => {
  const { project } = convert([
    NAMED_START,
    [1, 'osctime', 0, 0, [0, 2, null, null]],
    [2, ['number', { value: 250 }], 0, 0, [1]],
  ]);

  expect(project.blocks.b1).toEqual({ name: 'music.note-seconds', slots: { seconds: 0.25 } });
});

test('the keyboard, mouse and loudness values become sensors and mic values', () => {
  const { project } = convert([
    NAMED_START,
    [1, 'print', 0, 0, [0, 2, 3]],
    [2, 'keyboard', 0, 0, [1]],
    [3, 'print', 0, 0, [1, 4, null]],
    [4, 'loudness', 0, 0, [3]],
  ]);

  expect(project.blocks.b2).toEqual({ name: 'sensors.key-code' });
  expect(project.blocks.b4).toEqual({ name: 'mic.loudness' });
});
