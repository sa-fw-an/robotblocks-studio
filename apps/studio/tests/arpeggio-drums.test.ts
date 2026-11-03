import { expect, test } from 'vitest';
import { catalog } from '../src/catalog';
import { runMusicText } from './music-base';

const drums = catalog.filter((entry) => entry.info.name === 'drums');

// A major arpeggio around set-drum: one quarter note of do becomes do, mi and sol, each a snare hit.
const ARPEGGIO_OF_DRUMS = JSON.stringify({
  format: 1,
  id: 'p_arpeggiodrums',
  title: 'Arpeggio of drums',
  created: '2026-11-04T00:00:00Z',
  modified: '2026-11-04T00:00:00Z',
  app: '0.8.0',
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
    start: { name: 'logic.start', inside: { do: 'arpeggio' } },
    arpeggio: { name: 'music.arpeggio', slots: { chord: 'major' }, inside: { do: 'drum' } },
    drum: { name: 'drums.set-drum', slots: { drum: 'snare' }, inside: { do: 'note' } },
    note: { name: 'music.note', slots: { value: '1/4' }, inside: { do: 'pitch' } },
    pitch: { name: 'music.pitch', slots: { pitch: { name: 'do', octave: 4 } } },
  },
});

test('an arpeggio around set-drum plays its drum once for each chord note', async () => {
  const run = await runMusicText(ARPEGGIO_OF_DRUMS, drums);

  expect(run.bookings.hits).toHaveLength(3);
  expect(run.bookings.notes).toHaveLength(0);
});
