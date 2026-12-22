import { expect, test } from 'vitest';
import { readMoveStats } from '../../../plugins/statistics/move-stats';
import { readNoteStats } from '../../../plugins/statistics/note-stats';
import { openProject, startTestBase } from './test-base';

// One Start block that plays sol 4 then do 5 with a snare, and moves the turtle forward 100.
const PROJECT = {
  format: 1,
  id: 'p_statistics',
  title: 'Statistics',
  created: '2026-11-02T00:00:00Z',
  modified: '2026-11-02T00:00:00Z',
  app: '0.6.0',
  plugins: [],
  settings: {},
  pluginData: {},
  assets: [],
  stacks: [{ top: 's1', x: 20, y: 20 }],
  blocks: {
    s1: { name: 'logic.start', inside: { do: 'n1' } },
    n1: { name: 'music.note', slots: { value: '1/4' }, inside: { do: 'p1' }, next: 'n2' },
    p1: { name: 'music.pitch', slots: { pitch: { name: 'sol', octave: 4 } } },
    n2: { name: 'music.note', slots: { value: '1/4' }, inside: { do: 'p2' }, next: 'f1' },
    p2: { name: 'music.pitch', slots: { pitch: { name: 'do', octave: 5 } }, next: 'd1' },
    d1: { name: 'drums.play-drum', slots: { drum: 'snare' } },
    f1: { name: 'turtle.forward', slots: { steps: 100 } },
  },
};

const COMMON_TIME = { beatsPerBar: 4, beatValue: { top: 1, bottom: 4 } };

async function renderProject() {
  const base = await startTestBase(['logic', 'stage', 'turtle', 'music', 'drums', 'statistics']);
  openProject(base, JSON.stringify(PROJECT));
  const api = base.kernel.apiFor('statistics');
  return api.engine.renderHeadless(api.program.read());
}

test('the numbers read the notes the real music plugin plays', async () => {
  const render = await renderProject();

  expect(readNoteStats(render.messages, COMMON_TIME)).toMatchObject({
    noteCount: 2,
    lowest: { text: 'sol 4' },
    highest: { text: 'do 5' },
    noteNames: ['sol', 'do'],
    drumHits: 1,
  });
});

test('the numbers read how far the real turtle moved', async () => {
  const render = await renderProject();

  expect(readMoveStats(render.messages)).toEqual({ stepsMoved: 100, stepsDrawn: 100 });
});
