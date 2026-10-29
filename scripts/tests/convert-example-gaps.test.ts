import { expect, test } from 'vitest';
import { convertV3Project } from '../v3-examples/convert-v3-project.ts';
import { readV3Blocks } from '../v3-examples/read-v3-file.ts';

// A v3 file's blocks, written as v3 writes them: [id, name or [name, { value }], x, y, connections].
function convert(entries: unknown[]) {
  const blocks = readV3Blocks('test.tb', JSON.stringify(entries));
  return convertV3Project(blocks, 'p_test', 'Test');
}

const START = [0, ['start', {}], 0, 0, [null, 1, null]];

test("v3's half note shortcut becomes a rhythm of one 1/2 note", () => {
  const { project } = convert([START, [1, 'halfNote', 0, 0, [0, null]]]);

  expect(project.blocks.b1).toEqual({ name: 'music.rhythm', slots: { count: 1, value: '1/2' } });
});

test("v3's phrase maker and status widgets become the tools' start blocks, keeping what is inside", () => {
  const { project } = convert([
    [0, 'matrix', 0, 0, [null, 1, null]],
    [1, 'quarterNote', 0, 0, [0, null]],
    [2, 'status', 0, 0, [null, null, null]],
  ]);

  expect(project.blocks.b0).toEqual({ name: 'phrase-maker.phrase-maker', inside: { do: 'b1' } });
  expect(project.blocks.b2).toEqual({ name: 'status.status' });
  expect(project.plugins.map((plugin) => plugin.name)).toEqual([
    'logic',
    'sound',
    'music',
    'tools',
    'status',
    'phrase-maker',
  ]);
});

test("v3's pitch staircase, pitch slider and arpeggio widgets become the pitch tools' start blocks", () => {
  const { project, unsupported } = convert([
    [0, 'pitchstaircase', 0, 0, [null, 1, null]],
    [1, 'hertz', 0, 0, [0, 2, null]],
    [2, ['number', { value: 392 }], 0, 0, [1]],
    [3, 'pitchslider', 0, 0, [null, null, null]],
    [4, 'arpeggiomatrix', 0, 0, [null, 5, null, null]],
    [5, ['number', { value: 6 }], 0, 0, [4]],
  ]);

  expect(project.blocks.b0).toEqual({
    name: 'pitch-staircase.pitch-staircase',
    inside: { do: 'b1' },
  });
  expect(project.blocks.b3).toEqual({ name: 'pitch-slider.pitch-slider' });
  expect(project.blocks.b4).toEqual({ name: 'arpeggio.arpeggio', slots: { columns: 6 } });
  expect(unsupported.size).toBe(0);
  expect(project.plugins.map((plugin) => plugin.name)).toEqual([
    'logic',
    'sound',
    'music',
    'tools',
    'pitch-staircase',
    'pitch-slider',
    'arpeggio',
  ]);
});

test("v3's key worked out while running becomes set key reading the pitch's letter name", () => {
  const { project, unsupported } = convert([
    START,
    [1, 'setkey2', 0, 0, [0, 2, 4, null]],
    [2, 'number2pitch', 0, 0, [1, 3]],
    [3, ['number', { value: 5 }], 0, 0, [2]],
    [4, ['modename', { value: 'major' }], 0, 0, [1]],
  ]);

  expect(project.blocks.b1).toEqual({
    name: 'music.set-key',
    slots: { key: { block: 'b1k' }, mode: 'major' },
  });
  expect(project.blocks.b1k).toEqual({
    name: 'music.pitch-as',
    slots: { pitch: { block: 'b2' }, as: 'alphabet' },
  });
  expect(unsupported.size).toBe(0);
});

test("v3's random between two solfège names becomes random solfège", () => {
  const { project } = convert([
    START,
    [1, 'push', 0, 0, [0, 2, null]],
    [2, 'random', 0, 0, [1, 3, 4]],
    [3, ['solfege', { value: 'do' }], 0, 0, [2]],
    [4, ['solfege', { value: 'ti' }], 0, 0, [2]],
  ]);

  expect(project.blocks.b2).toEqual({
    name: 'music.random-solfege',
    slots: { from: 'do', to: 'ti' },
  });
});

test("a pitch with an octave worked out while running joins its name and octave, as our pitch slot reads 'fa3'", () => {
  const { project } = convert([
    START,
    [1, 'pitch', 0, 0, [0, 2, 3, null]],
    [2, ['solfege', { value: 'fa' }], 0, 0, [1]],
    [3, ['namedbox', { value: 'octave' }], 0, 0, [1]],
  ]);

  expect(project.blocks.b1).toEqual({ name: 'music.pitch', slots: { pitch: { block: 'b2o' } } });
  expect(project.blocks.b2o).toEqual({
    name: 'logic.plus',
    slots: { left: 'fa', right: { block: 'b3' } },
  });
});

test("inside a pitch, v3's plus of a worked-out scale degree and a sharp plays that degree, sharpened", () => {
  const { project } = convert([
    START,
    [1, 'pitch', 0, 0, [0, 2, 5, null]],
    [2, 'plus', 0, 0, [1, 3, 4]],
    [3, ['namedbox', { value: 'box' }], 0, 0, [2]],
    [4, ['accidentalname', { value: 'sharp ♯' }], 0, 0, [2]],
    [5, ['number', { value: 4 }], 0, 0, [1]],
  ]);

  expect(project.blocks.b1).toEqual({ name: 'music.sharp', inside: { do: 'b1d' } });
  expect(project.blocks.b1d).toEqual({
    name: 'music.scale-degree',
    slots: { degree: { block: 'b3' }, octave: 4 },
  });
});

test("v3's turtle's own set value and get value use the dictionary named after the turtle", () => {
  const { project } = convert([
    START,
    [1, 'setDict2', 0, 0, [0, 2, 3, 4]],
    [2, ['text', { value: 'pitch' }], 0, 0, [1]],
    [3, ['solfege', { value: 'la' }], 0, 0, [1]],
    [4, 'print', 0, 0, [1, 5, null]],
    [5, 'getDict2', 0, 0, [4, 6]],
    [6, ['text', { value: 'pitch' }], 0, 0, [5]],
  ]);

  expect(project.blocks).toMatchObject({
    b1: { name: 'data.set', slots: { name: { block: 'b1n' }, key: 'pitch', value: 'la' } },
    b1n: { name: 'ensemble.name' },
    b5: { name: 'data.get', slots: { name: { block: 'b5n' }, key: 'pitch' } },
    b5n: { name: 'ensemble.name' },
  });
});

test("v3's load heap from an open-file block sets the heap from the file's text it kept", () => {
  const { project } = convert([
    START,
    [1, 'loadHeap', 0, 0, [0, 2, null]],
    [2, ['loadFile', { value: ['heap.json', '[3, 1, 4]'] }], 0, 0, [1]],
  ]);

  expect(project.blocks.b1).toEqual({ name: 'data.set-heap', slots: { heap: '[3, 1, 4]' } });
});

test("v3's white in set colour makes the pen white, and its red block reads the pen's red", () => {
  const { project } = convert([
    START,
    [1, 'setcolor', 0, 0, [0, 2, 3]],
    [2, 'white', 0, 0, [1, null]],
    [3, 'print', 0, 0, [1, 4, null]],
    [4, 'getred', 0, 0, [3]],
  ]);

  expect(project.blocks.b1).toEqual({
    name: 'turtle.set-color',
    slots: { color: { hue: 0, shade: 100, grey: 0 } },
    next: 'b3',
  });
  expect(project.blocks.b4).toEqual({ name: 'turtle.pen-red' });
});

test('an event named after the turtle, in a start stack that names it, becomes a when-I-receive of that name', () => {
  const { project, unsupported } = convert([
    START,
    [1, 'setturtlename2', 0, 0, [0, 2, 3]],
    [2, ['text', { value: 'drum' }], 0, 0, [1]],
    [3, 'listen', 0, 0, [1, 4, 7, null]],
    [4, 'plus', 0, 0, [3, 5, 6]],
    [5, 'turtlename', 0, 0, [4]],
    [6, ['text', { value: '-click' }], 0, 0, [4]],
    [7, ['text', { value: 'clicked' }], 0, 0, [3]],
  ]);

  expect(project.blocks.b3w).toEqual({
    name: 'logic.when-i-receive',
    slots: { name: 'drum-click' },
    inside: { do: 'b3d' },
  });
  expect(unsupported.size).toBe(0);
});
