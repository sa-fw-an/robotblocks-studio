// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import { exportWith, startExportBase } from './export-base';
import { heardNotes, importInto, startEmpty } from './import-base';

// newer-drums.json plays one 1/4 note of each drum, in this order.
const PLAYED = [
  'heavy-kick',
  'hard-snare',
  'soft-snare',
  'snare-roll',
  'high-tom',
  'mid-tom',
  'low-tom',
  'closed-hi-hat',
  'open-hi-hat',
  'pedal-hi-hat',
  'high-cow-bell',
];

const ABC_READ_BACK = [
  'kick',
  'snare',
  'snare',
  'snare',
  'cow-bell',
  'tom',
  'low-tom',
  'hi-hat',
  'hi-hat',
  'pedal-hi-hat',
  'cow-bell',
];

// `lineReadBack` is what a percussion line and a drum kit staff come back as.
const FORMATS = [
  {
    name: 'MusicXML',
    plugin: 'export-musicxml',
    exporter: 'musicxml',
    fileName: 'song.musicxml',
    // The gong's General MIDI key, 52, is the Chinese cymbal, which reads back as the crash.
    lineReadBack: ['crash', 'low-tom'],
  },
  {
    name: 'ABC',
    plugin: 'export-abc',
    exporter: 'abc',
    fileName: 'song.abc',
    lineReadBack: ['kick', 'low-tom'],
  },
];

// Each heard sound is "start drums.name"; the start times sort them in played order.
function drumsHeard(heard: string[]): string[] {
  return heard.map((sound) => sound.split(' ')[1]?.replace('drums.', '') ?? '');
}

test('the project plays each newer drum once, in order', async () => {
  const { base } = await startExportBase('newer-drums.json');

  expect(drumsHeard(await heardNotes(base))).toEqual(PLAYED);
});

// ABC keeps only a drum's place and head, so a sound comes back as the one written there.
// MIDI and MusicXML keep its key: every-drum-round-trip.test.ts checks those.
test('the newer drums exported as ABC and imported again come back by their place', async () => {
  const { base: original } = await startExportBase('newer-drums.json', ['score', 'export-abc']);
  const file = await exportWith(original, 'export-abc.abc');
  const imported = await startEmpty();

  importInto(imported, 'song.abc', file.bytes);

  expect(drumsHeard(await heardNotes(imported))).toEqual(ABC_READ_BACK);
});

// line-and-kit-drums.json plays the gong, on the one-line percussion staff, then the low tom, on the
// drum kit staff's B4. Both are written on B4, but only the kit staff reads the low tom there.
test.each(FORMATS)(
  'a percussion line exported as $name comes back as its key gives, and the kit staff as the low tom',
  async ({ plugin, exporter, fileName, lineReadBack }) => {
    const { base: original } = await startExportBase('line-and-kit-drums.json', ['score', plugin]);
    const file = await exportWith(original, `${plugin}.${exporter}`);
    const imported = await startEmpty();

    importInto(imported, fileName, file.bytes);

    expect(drumsHeard(await heardNotes(imported))).toEqual(lineReadBack);
  },
);
