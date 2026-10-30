import { expect, test } from 'vitest';
import { convertV3Project } from '../v3-examples/convert-v3-project.ts';
import { readV3Blocks } from '../v3-examples/read-v3-file.ts';

// Rules found by playing every example in v3 and in ours (scripts/v3-compare/examples.run.ts).

// A v3 file's blocks, written as v3 writes them: [id, name or [name, { value }], x, y, connections].
function convert(entries: unknown[]) {
  const blocks = readV3Blocks('test.tb', JSON.stringify(entries));
  return convertV3Project(blocks, 'p_test', 'Test').project;
}

test("v3's scaledegree block counts from 0 like its nth modal pitch, so it becomes our nth-modal-pitch", () => {
  const project = convert([
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, 'scaledegree', 0, 0, [0, 2, 3, null]],
    [2, ['number', { value: 1 }], 0, 0, [1]],
    [3, ['number', { value: 4 }], 0, 0, [1]],
  ]);

  expect(project.blocks.b1).toEqual({
    name: 'music.nth-modal-pitch',
    slots: { number: 1, octave: 4 },
  });
});

test("v3's everybeatdo is its 'on every note do', so it becomes our on-every-note", () => {
  const project = convert([
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, 'everybeatdo', 0, 0, [0, 2, null]],
    [2, ['text', { value: 'action' }], 0, 0, [1]],
  ]);

  expect(project.blocks.b1).toEqual({ name: 'music.on-every-note', slots: { action: 'action' } });
});
