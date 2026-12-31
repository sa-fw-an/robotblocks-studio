import { makeBaseStandIns } from '@rbs/kernel';
import { defineBlock } from '@rbs/plugin-api';
import type { Project, ProjectBlock } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { EMPTY_PROJECT } from '../../../base/plugin-api/tests/empty-project';
import { makePlugin, startWithBase } from '../../../base/kernel/tests/test-plugins';
import contents from '../main';
import info from '../plugin';
import type { ToolsService } from '../services';
import { stillMade, writeAgainStep } from '../write-again';

function projectOf(blocks: Record<string, ProjectBlock>, tops: string[]): Project {
  return {
    ...EMPTY_PROJECT,
    title: 'Song',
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

test('kept ids are checked, as they come from a project file', () => {
  expect(stillMade(SONG, ['t1', 'n1'])).toEqual(['t1', 'n1']);
  expect(stillMade(SONG, ['n1', 't1'])).toEqual([]);
  expect(stillMade(SONG, 'broken')).toEqual([]);
});

test('blocksToUpdate gives the program’s only block with the name, not one that only sets up a tool', async () => {
  const opener = defineBlock({
    name: 'opener',
    palette: 'tools.tools',
    shape: 'start',
    trigger: 'tool',
    tool: 'dial',
  });
  const start = defineBlock({ name: 'start', palette: 'flow', shape: 'start', trigger: 'play' });
  const kernel = await startWithBase(
    [
      makePlugin('logic', { contents: { blocks: [start] } }),
      { info, load: () => Promise.resolve(contents) },
      makePlugin('dial', { needs: ['tools'], contents: { blocks: [opener] } }),
    ],
    ['logic', 'tools', 'dial'],
    makeBaseStandIns(),
  );
  const project = projectOf(
    { ...SONG.blocks, d1: { name: 'dial.opener', inside: { do: 't2' } }, t2: SLOWER },
    ['d1', 's1'],
  );

  const tools = kernel.apiFor('tools').services.get<ToolsService>('tools');

  expect(tools.blocksToUpdate(project, undefined, ['music.set-tempo'])).toEqual(['t1']);
  expect(tools.blocksToUpdate(project, ['r1'], ['music.set-tempo'])).toEqual(['r1']);
  const names = ['music.note', 'music.rest'];
  expect(tools.blocksToUpdate(project, undefined, names)).toEqual([]);
});

test('blocks written again take the blocks plugged into the old ones away too', () => {
  const pitch = { name: 'music.pitch', slots: { octave: { block: 'v1' } } };
  const project = projectOf({ p1: pitch, v1: { name: 'logic.number' } }, ['p1']);
  const { step } = writeAgainStep(project, {
    blocks: [SLOWER],
    made: ['p1'],
    label: 'tempo.make',
    toolBlock: undefined,
  });
  const removed = step.changes.flatMap((change) =>
    change.kind === 'removeBlock' ? [change.id] : [],
  );
  expect(removed).toEqual(['p1', 'v1']);
});
