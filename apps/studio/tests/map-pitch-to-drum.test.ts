import { expect, test } from 'vitest';
import { catalog } from '../src/catalog';
import { runMusicText } from './music-base';

const drums = catalog.filter((entry) => entry.info.name === 'drums');

// sol 4 is mapped to the kick drum, then a note of sol 4 and a note of la 4 play after it.
const MAPPED_SOL = JSON.stringify({
  format: 1,
  id: 'p_mapdrum',
  title: 'Map pitch to drum',
  created: '2026-12-15T00:00:00Z',
  modified: '2026-12-15T00:00:00Z',
  app: '0.8.9',
  plugins: [
    { name: 'logic', version: 1 },
    { name: 'music', version: 2 },
    { name: 'drums', version: 1 },
  ],
  settings: {},
  pluginData: {},
  assets: [],
  stacks: [{ top: 'start', x: 20, y: 20 }],
  blocks: {
    start: { name: 'logic.start', inside: { do: 'map' } },
    map: {
      name: 'drums.map-pitch-to-drum',
      slots: { drum: 'kick' },
      inside: { do: 'mapped' },
      next: 'sol',
    },
    mapped: { name: 'music.pitch', slots: { pitch: { name: 'sol', octave: 4 } } },
    sol: { name: 'music.note', slots: { value: '1/4' }, inside: { do: 'solPitch' }, next: 'la' },
    solPitch: { name: 'music.pitch', slots: { pitch: { name: 'sol', octave: 4 } } },
    la: { name: 'music.note', slots: { value: '1/4' }, inside: { do: 'laPitch' } },
    laPitch: { name: 'music.pitch', slots: { pitch: { name: 'la', octave: 4 } } },
  },
});

test('after map-pitch-to-drum every sol 4 plays the kick, and other pitches still play', async () => {
  const run = await runMusicText(MAPPED_SOL, drums);

  expect(run.errors).toEqual([]);
  expect(run.bookings.hits.map((hit) => [hit.instrument, hit.at])).toEqual([['drums.kick', 0]]);
  expect(run.bookings.notes).toHaveLength(1);
});
