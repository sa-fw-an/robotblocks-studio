import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import { PLUGIN_API_VERSION, defineBlock } from '@rbs/plugin-api';
import type { Project, ProjectBlock } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import contents from '../main';
import info from '../plugin';
import type { ToolsService } from '../services';
import { stillMade } from '../write-again';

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
  const label = {
    version: 1,
    api: PLUGIN_API_VERSION,
    title: '',
    description: '',
    needs: ['tools'],
  };
  const kernel = await startPlugins({
    catalog: [
      { info, load: () => Promise.resolve(contents) },
      {
        info: { ...label, name: 'dial' },
        load: () => Promise.resolve({ blocks: [opener] }),
      },
    ],
    chosen: ['tools', 'dial'],
    base: makeBaseStandIns(),
    reportError: (error) => {
      throw error;
    },
  });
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
