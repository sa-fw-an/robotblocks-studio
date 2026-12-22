import type { Project, ProjectBlock } from '@rbs/plugin-api';
import { createProgram } from '@rbs/program';
import { expect, test } from 'vitest';
import { writeAgainStep } from '../../../plugins/tools/write-again';

function projectOf(blocks: Record<string, ProjectBlock>, tops: string[]): Project {
  return {
    format: 1,
    id: 'p1',
    title: 'Song',
    created: '',
    modified: '',
    app: '',
    plugins: [],
    settings: {},
    pluginData: {},
    assets: [],
    stacks: tops.map((top, index) => ({ top, x: index * 300, y: 40 })),
    blocks,
  };
}

// A start block holding a tempo, a note with a pitch in it, and a rest.
const SONG = projectOf(
  {
    s1: { name: 'logic.start', inside: { do: 't1' } },
    t1: { name: 'music.set-tempo', slots: { bpm: 90 }, next: 'n1' },
    n1: { name: 'music.note', inside: { do: 'p1' }, next: 'r1' },
    p1: { name: 'music.pitch' },
    r1: { name: 'music.rest' },
  },
  ['s1'],
);

const SLOWER = { name: 'music.set-tempo', slots: { bpm: 60 } };

function write(project: Project, made: string[]) {
  const written = writeAgainStep(project, {
    blocks: [SLOWER],
    made,
    label: 'tempo.make',
    toolBlock: undefined,
  });
  const program = createProgram(
    { plugins: [], findBlock: () => undefined, send: () => undefined },
    project,
  );
  program.apply(written.step);
  return { program, made: written.made };
}

test('blocks written again stand where the old ones stood, and one undo brings the old ones back', () => {
  const { program, made } = write(SONG, ['t1', 'n1']);
  const { blocks, stacks } = program.read();
  const top = made[0] ?? '';

  expect(blocks.s1?.inside?.do).toBe(top);
  expect(blocks[top]).toEqual({ ...SLOWER, next: 'r1' });
  expect(Object.keys(blocks).toSorted()).toEqual(['r1', 's1', top].toSorted());
  expect(stacks).toEqual(SONG.stacks);
  program.undo();
  expect(program.read().blocks).toEqual(SONG.blocks);
});

test('blocks at the top of a stack are written again in the same place', () => {
  const project = projectOf({ t1: { name: 'music.set-tempo' } }, ['t1']);

  const { program, made } = write(project, ['t1']);

  expect(program.read().stacks).toEqual([{ top: made[0], x: 0, y: 40 }]);
});

test('when the old blocks are gone or moved apart, the blocks are a new stack', () => {
  expect(write(SONG, ['gone']).program.read().stacks).toHaveLength(2);
  expect(write(SONG, ['t1', 'r1']).program.read().stacks).toHaveLength(2);
});
