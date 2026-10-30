import { expect, test } from 'vitest';
import { convertV3Project } from '../v3-examples/convert-v3-project.ts';
import { readV3Blocks } from '../v3-examples/read-v3-file.ts';

// A v3 file's blocks, written as v3 writes them: [id, name or [name, { value }], x, y, connections].
function convert(entries: unknown[]) {
  const blocks = readV3Blocks('test.tb', JSON.stringify(entries));
  return convertV3Project(blocks, 'p_test', 'Test');
}

const QUARTER_NOTE_WITH_SOL = [
  [0, ['start', { collapsed: false }], 100, 50, [null, 1, null]],
  [1, 'newnote', 0, 0, [0, 2, 5, 8]],
  [2, 'divide', 0, 0, [1, 3, 4]],
  [3, ['number', { value: 1 }], 0, 0, [2]],
  [4, ['number', { value: 4 }], 0, 0, [2]],
  [5, 'vspace', 0, 0, [1, 6]],
  [6, 'pitch', 0, 0, [5, 7, 9, null]],
  [7, ['solfege', { value: 'sol♯' }], 0, 0, [6]],
  [8, 'hidden', 0, 0, [1, null]],
  [9, ['number', { value: 4 }], 0, 0, [6]],
];

test('a v3 note holding a pitch becomes our note with the pitch inside', () => {
  const { project } = convert(QUARTER_NOTE_WITH_SOL);

  expect(project.blocks).toEqual({
    b0: { name: 'logic.start', inside: { do: 'b1' } },
    b1: { name: 'music.note', slots: { value: '1/4' }, inside: { do: 'b6' } },
    b6: { name: 'music.pitch', slots: { pitch: { name: 'sol#', octave: 4 } } },
  });
});

test('each v3 stack becomes a stack where v3 placed it', () => {
  const { project } = convert(QUARTER_NOTE_WITH_SOL);

  expect(project.stacks).toEqual([{ top: 'b0', x: 100, y: 50 }]);
});

test('the plugins list names every plugin the blocks need', () => {
  const { project } = convert(QUARTER_NOTE_WITH_SOL);

  expect(project.plugins).toEqual([
    { name: 'logic', version: 1 },
    { name: 'sound', version: 1 },
    { name: 'music', version: 2 },
  ]);
});

test('a block we lack becomes a v3 placeholder that keeps its arguments', () => {
  const { project, unsupported } = convert([
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, 'openProject', 0, 0, [0, 2, 3]],
    [2, ['text', { value: 'song.html' }], 0, 0, [1]],
    [3, 'forward', 0, 0, [1, 4, null]],
    [4, ['number', { value: 100 }], 0, 0, [3]],
  ]);

  expect(project.blocks.b1).toEqual({
    name: 'v3.openProject',
    slots: { arg1: 'song.html' },
    next: 'b3',
  });
  expect(unsupported).toEqual(new Map([['openProject', 1]]));
});

test("a placeholder leaves out a picture's web address, so the app never reaches outside", () => {
  const { project } = convert([
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, 'nosuchblock', 0, 0, [0, 2, 3, null]],
    [2, ['number', { value: 20 }], 0, 0, [1]],
    [3, ['text', { value: 'http://example.org/circle.svg' }], 0, 0, [1]],
  ]);

  expect(project.blocks.b1?.slots).toEqual({ arg1: 20, arg2: '' });
});

test("v3's set name in a start stack becomes the start block's name", () => {
  const { project } = convert([
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, 'setturtlename2', 0, 0, [0, 2, 3]],
    [2, ['text', { value: 'Yertle' }], 0, 0, [1]],
    [3, 'penup', 0, 0, [1, null]],
  ]);

  expect(project.blocks.b0).toEqual({
    name: 'logic.start',
    slots: { name: 'Yertle' },
    inside: { do: 'b3' },
  });
});

test("v3's second set name becomes ensemble's set name, which renames the turtle while running", () => {
  const { project } = convert([
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, 'setturtlename2', 0, 0, [0, 2, 3]],
    [2, ['text', { value: 'Yertle' }], 0, 0, [1]],
    [3, 'setturtlename2', 0, 0, [1, 4, null]],
    [4, ['text', { value: 'Myrtle' }], 0, 0, [3]],
  ]);

  expect(project.blocks.b3).toEqual({ name: 'ensemble.set-name', slots: { name: 'Myrtle' } });
});

test("v3's on-event-do-action becomes a when-I-receive stack that does the action", () => {
  const { project } = convert([
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, 'listen', 30, 40, [0, 2, 3, null]],
    [2, ['text', { value: 'go' }], 0, 0, [1]],
    [3, ['text', { value: 'dance' }], 0, 0, [1]],
  ]);

  expect(project.blocks.b1w).toEqual({
    name: 'logic.when-i-receive',
    slots: { name: 'go' },
    inside: { do: 'b1d' },
  });
  expect(project.blocks.b1d).toEqual({ name: 'logic.do', slots: { name: 'dance', inputs: [] } });
});

test("v3's plus joining words becomes our plus, which joins words too", () => {
  const { project } = convert([
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, 'print', 0, 0, [0, 2, null]],
    [2, 'plus', 0, 0, [1, 3, 4]],
    [3, ['text', { value: 'pitch ' }], 0, 0, [2]],
    [4, ['number', { value: 4 }], 0, 0, [2]],
  ]);

  expect(project.blocks.b2).toEqual({ name: 'logic.plus', slots: { left: 'pitch ', right: 4 } });
});

test("v3's plus of a scale degree and an accidental stays a placeholder, since our pitch can't read it", () => {
  const { unsupported } = convert([
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, 'print', 0, 0, [0, 2, null]],
    [2, 'plus', 0, 0, [1, 3, 4]],
    [3, ['number', { value: 1 }], 0, 0, [2]],
    [4, ['accidentalname', { value: 'natural ♮' }], 0, 0, [2]],
  ]);

  expect(unsupported).toEqual(new Map([['plus', 1]]));
});

test("v3's heap, dictionary and ensemble blocks become the data and ensemble plugins' blocks", () => {
  const { project } = convert([
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, 'setturtle', 0, 0, [0, 2, 3, null]],
    [2, ['text', { value: 'Yertle' }], 0, 0, [1]],
    [3, 'push', 0, 0, [1, 4, 5]],
    [4, 'xturtle', 0, 0, [3, 6]],
    [5, 'setDict', 0, 0, [3, 7, 8, 9, null]],
    [6, ['text', { value: 'Myrtle' }], 0, 0, [4]],
    [7, ['text', { value: 'Notes' }], 0, 0, [5]],
    [8, ['text', { value: 'a' }], 0, 0, [5]],
    [9, ['number', { value: 1 }], 0, 0, [5]],
  ]);

  expect(project.blocks).toMatchObject({
    b1: { name: 'ensemble.as-thread', slots: { name: 'Yertle' }, inside: { do: 'b3' } },
    b3: { name: 'data.push', slots: { value: { block: 'b4' } }, next: 'b5' },
    b4: { name: 'ensemble.thread-x', slots: { name: 'Myrtle' } },
    b5: { name: 'data.set', slots: { name: 'Notes', key: 'a', value: 1 } },
  });
  expect(project.plugins.map((plugin) => plugin.name)).toEqual(['logic', 'data', 'ensemble']);
});

test("v3's make block keeps its name and inputs, and its connect blocks reads a note's docks", () => {
  const { project } = convert([
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['storein2', { value: 'box' }], 0, 0, [0, 2, 7]],
    [2, 'makeblock', 0, 0, [1, 3, 4, 5, 6]],
    [3, ['text', { value: 'note' }], 0, 0, [2]],
    [4, ['solfege', { value: 'mi' }], 0, 0, [2]],
    [5, ['number', { value: 4 }], 0, 0, [2]],
    [6, ['number', { value: 8 }], 0, 0, [2]],
    [7, 'dockblock', 0, 0, [1, 8, 9, 10, null]],
    [8, ['namedbox', { value: 'box' }], 0, 0, [7]],
    [9, ['number', { value: 3 }], 0, 0, [7]],
    [10, ['namedbox', { value: 'box2' }], 0, 0, [7]],
  ]);

  expect(project.blocks.b2).toEqual({
    name: 'program-blocks.make-block',
    slots: { inputs: ['mi', 4, 8], name: 'note' },
  });
  expect(project.blocks.b7).toEqual({
    name: 'program-blocks.connect-block',
    slots: { place: 'next', parent: { block: 'b8' }, child: { block: 'b10' } },
  });
});

test("v3's add finds its box by a word too, and adds to the heading like v3's setter", () => {
  const { project } = convert([
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, 'increment', 0, 0, [0, 2, 3, 4]],
    [2, ['text', { value: 'score' }], 0, 0, [1]],
    [3, ['number', { value: 5 }], 0, 0, [1]],
    [4, 'increment', 0, 0, [1, 5, 6, null]],
    [5, 'heading', 0, 0, [4]],
    [6, ['number', { value: 90 }], 0, 0, [4]],
  ]);

  expect(project.blocks.b1).toEqual({
    name: 'logic.change-by',
    slots: { name: 'score', by: 5 },
    next: 'b4',
  });
  expect(project.blocks.b4?.name).toBe('turtle.set-heading');
});

test("v3's hidden clamp becomes a repeat of 1 around its blocks", () => {
  const { project } = convert([
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, 'clamp', 0, 0, [0, 2, null]],
    [2, 'penup', 0, 0, [1, null]],
  ]);

  expect(project.blocks.b1).toEqual({
    name: 'logic.repeat',
    slots: { times: 1 },
    inside: { do: 'b2' },
  });
});

test("v3's tuplet with a worked-out count becomes a placeholder that keeps its blocks", () => {
  const { project, unsupported } = convert([
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, 'tuplet2', 0, 0, [0, 2, 5, null, null]],
    [2, 'plus', 0, 0, [1, 3, 4]],
    [3, ['number', { value: 1 }], 0, 0, [2]],
    [4, ['number', { value: 2 }], 0, 0, [2]],
    [5, ['number', { value: 8 }], 0, 0, [1]],
  ]);

  expect(project.blocks.b1).toEqual({
    name: 'v3.tuplet2',
    slots: { arg1: { block: 'b2' }, arg2: 8 },
  });
  expect(unsupported).toEqual(new Map([['tuplet2', 1]]));
});

test("v3's empty tuplet becomes our tuplet with no mouth saved", () => {
  const { project } = convert([
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, 'tuplet2', 0, 0, [0, 2, 3, null, null]],
    [2, ['number', { value: 1 }], 0, 0, [1]],
    [3, ['number', { value: 8 }], 0, 0, [1]],
  ]);

  expect(project.blocks.b1).toEqual({ name: 'music.tuplet', slots: { value: '1/8' } });
});

test("an example page's escaped project code is read, and a recording of the turtle is left out", () => {
  const code = '[[0,[&quot;start&quot;,{}],0,0,[null,null,null]],[1,4,[0,&quot;penup&quot;]]]';
  const page = `<html><div class="code" id="codeBlock">${code}</div></html>`;

  expect(readV3Blocks('song.html', page)).toEqual([
    {
      id: 0,
      name: 'start',
      value: undefined,
      isCollapsed: false,
      x: 0,
      y: 0,
      connections: [null, null, null],
    },
  ]);
});

test('a collapsed v3 start or action stays collapsed; a collapsed note is opened', () => {
  const { project } = convert([
    [0, ['start', { collapsed: true }], 0, 0, [null, 1, null]],
    [1, ['newnote', { collapsed: true }], 0, 0, [0, 2, null, null]],
    [2, ['number', { value: 1 }], 0, 0, [1]],
  ]);

  expect(project.blocks.b0?.collapsed).toBe(true);
  expect(project.blocks.b1?.collapsed).toBeUndefined();
});
