import { runHeadless } from '@rbs/engine';
import { expect, test } from 'vitest';
import { openProject, startTestBase } from './test-base';

// Start → play drum (kick) → note 1/4 with sol 4, built here so the test shows the whole program.
const drumThenNote = {
  format: 1,
  id: 'p_drumthennote',
  title: 'Drum then note',
  created: '2026-10-22T00:00:00Z',
  modified: '2026-10-22T00:00:00Z',
  app: '0.1.0',
  plugins: [
    { name: 'logic', version: 1 },
    { name: 'music', version: 1 },
    { name: 'drums', version: 1 },
  ],
  settings: {},
  pluginData: {},
  assets: [],
  stacks: [{ top: 's1', x: 20, y: 20 }],
  blocks: {
    s1: { name: 'logic.start', inside: { do: 'd1' } },
    d1: { name: 'drums.play-drum', slots: { drum: 'kick' }, next: 'n1' },
    n1: { name: 'music.note', slots: { value: '1/4' }, inside: { do: 'p1' } },
    p1: { name: 'music.pitch', slots: { pitch: { name: 'sol', octave: 4 } } },
  },
};

test('a drum played outside a note is in the run trace, on its thread and at its run time', async () => {
  const base = await startTestBase(['logic', 'music', 'drums']);
  openProject(base, JSON.stringify(drumThenNote));

  const result = await runHeadless(base.runParts, { seed: 1 });
  const played = result.messages.filter((message) => message.name === 'music.notePlayed');

  expect(result.errors).toEqual([]);
  expect(played).toMatchObject([
    { runTime: 0, thread: 1, data: { drums: ['drums.kick'], pitches: [] } },
    { runTime: 2 / 3, thread: 1, data: { drums: [], pitches: ['sol 4'] } },
  ]);
});
