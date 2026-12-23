// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import { exportWith, startExportBase } from './export-base';
import { heardNotes, importInto, startEmpty } from './import-base';

// every-drum.json plays one 1/4 note of each sound of the drums plugin, in this order. Each format
// gives back the sound in the same place: the same sound when it survives, else the one it reads as.
const ROUND_TRIPS = [
  ['kick', 'kick', 'kick'],
  ['heavy-kick', 'bass-drum', 'bass-drum'],
  ['snare', 'snare', 'snare'],
  ['hard-snare', 'hard-snare', 'hard-snare'],
  ['soft-snare', 'snare', 'snare'],
  ['snare-roll', 'snare', 'snare'],
  ['tom', 'floor-tom', 'tom'],
  ['high-tom', 'high-tom', 'high-tom'],
  ['mid-tom', 'mid-tom', 'mid-tom'],
  ['low-tom', 'low-tom', 'low-tom'],
  ['floor-tom', 'floor-tom', 'floor-tom'],
  ['bass-drum', 'bass-drum', 'bass-drum'],
  ['cup-drum', 'cup-drum', 'cup-drum'],
  ['darbuka-drum', 'darbuka-drum', 'darbuka-drum'],
  ['taiko', 'floor-tom', 'floor-tom'],
  ['hi-hat', 'hi-hat', 'hi-hat'],
  ['closed-hi-hat', 'hi-hat', 'hi-hat'],
  ['open-hi-hat', 'open-hi-hat', 'open-hi-hat'],
  ['pedal-hi-hat', 'pedal-hi-hat', 'pedal-hi-hat'],
  ['ride-bell', 'ride-bell', 'ride-bell'],
  ['cow-bell', 'cow-bell', 'cow-bell'],
  ['high-cow-bell', 'cow-bell', 'cow-bell'],
  ['triangle-bell', 'triangle-bell', 'triangle-bell'],
  ['finger-cymbals', 'finger-cymbals', 'finger-cymbals'],
  ['chime', 'chime', 'chime'],
  ['gong', 'crash', 'crash'],
  ['clang', 'splash', 'splash'],
  ['crash', 'crash', 'crash'],
  ['bottle', 'kick', 'kick'],
  ['clap', 'clap', 'clap'],
  ['slap', 'slap', 'slap'],
  ['splash', 'splash', 'splash'],
  ['bubbles', 'kick', 'kick'],
  ['raindrop', 'raindrop', 'raindrop'],
  ['cat', 'kick', 'kick'],
  ['cricket', 'kick', 'kick'],
  ['dog', 'kick', 'kick'],
  ['duck', 'kick', 'kick'],
];
const FORMATS = [
  { name: 'MIDI', plugin: 'export-midi', exporter: 'midi', fileName: 'song.mid', column: 1 },
  {
    name: 'MusicXML',
    plugin: 'export-musicxml',
    exporter: 'musicxml',
    fileName: 'song.musicxml',
    column: 2,
  },
];

// Each heard sound is "start drums.name"; sorted by start, they come in played order.
function drumsInOrder(heard: string[]): string[] {
  const sounds = heard.map((sound) => sound.split(' '));
  return sounds
    .toSorted((first, second) => Number(first[0]) - Number(second[0]))
    .map((sound) => sound[1]?.replace('drums.', '') ?? '');
}

test('the project plays each sound of the table, in order', async () => {
  const { base } = await startExportBase('every-drum.json');

  expect(drumsInOrder(await heardNotes(base))).toEqual(ROUND_TRIPS.map(([drum]) => drum));
});

test.each(FORMATS)(
  'every drum exported as $name and imported again comes back as the table says',
  async ({ plugin, exporter, fileName, column }) => {
    const { base: original } = await startExportBase('every-drum.json', ['score', plugin]);
    const file = await exportWith(original, `${plugin}.${exporter}`);
    const imported = await startEmpty();

    importInto(imported, fileName, file.bytes);

    expect(drumsInOrder(await heardNotes(imported))).toEqual(
      ROUND_TRIPS.map((trip) => trip[column]),
    );
  },
);
