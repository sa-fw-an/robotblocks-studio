import { expect, test } from 'vitest';
import { catalog } from '../src/catalog';
import { runMusicText } from './music-base';

const timbre = catalog.filter((entry) => ['tools', 'timbre'].includes(entry.info.name));

const PROJECT = JSON.stringify({
  format: 1,
  id: 'p_weightedpartials',
  title: 'Weighted partials',
  created: '2026-12-22T00:00:00Z',
  modified: '2026-12-22T00:00:00Z',
  app: '0.10.0',
  plugins: [
    { name: 'logic', version: 1 },
    { name: 'music', version: 2 },
    { name: 'timbre', version: 2 },
  ],
  settings: {},
  pluginData: {},
  assets: [],
  stacks: [{ top: 'start', x: 20, y: 20 }],
  blocks: {
    start: { name: 'logic.start', inside: { do: 'holder' } },
    holder: { name: 'timbre.weighted-partials', inside: { do: 'first' }, next: 'after' },
    first: { name: 'timbre.partial', slots: { weight: 1 }, next: 'second' },
    second: { name: 'timbre.partial', slots: { weight: 0.25 }, next: 'inside' },
    inside: { name: 'music.note', slots: { value: '1/4' }, inside: { do: 'sol' } },
    sol: { name: 'music.pitch' },
    after: { name: 'music.note', slots: { value: '1/4' }, inside: { do: 'sol2' } },
    sol2: { name: 'music.pitch' },
  },
});

test('weighted partials give the notes inside their harmonics, and leave the next note alone', async () => {
  const run = await runMusicText(PROJECT, timbre);

  expect(run.bookings.notes.map((note) => note.partials)).toEqual([[1, 0.25], undefined]);
});
