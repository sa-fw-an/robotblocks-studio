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

// A sound written with another's General MIDI key, or at another's place and head, comes back as it.
// MIDI and MusicXML keep each drum's key; ABC keeps only its place.
const FORMATS = [
  {
    name: 'MIDI',
    plugin: 'export-midi',
    exporter: 'midi',
    fileName: 'song.mid',
    readBack: [
      'bass-drum',
      'hard-snare',
      'snare',
      'snare',
      'high-tom',
      'mid-tom',
      'low-tom',
      'hi-hat',
      'open-hi-hat',
      'pedal-hi-hat',
      'cow-bell',
    ],
  },
  {
    name: 'MusicXML',
    plugin: 'export-musicxml',
    exporter: 'musicxml',
    fileName: 'song.musicxml',
    readBack: [
      'bass-drum',
      'hard-snare',
      'snare',
      'snare',
      'high-tom',
      'mid-tom',
      'low-tom',
      'hi-hat',
      'open-hi-hat',
      'pedal-hi-hat',
      'cow-bell',
    ],
    // The gong's General MIDI key, 52, is the Chinese cymbal, which reads back as the crash.
    lineReadBack: ['crash', 'low-tom'],
  },
  {
    name: 'ABC',
    plugin: 'export-abc',
    exporter: 'abc',
    fileName: 'song.abc',
    readBack: [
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
    ],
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

test.each(FORMATS)(
  'the newer drums exported as $name and imported again come back by the drum key',
  async ({ plugin, exporter, fileName, readBack }) => {
    const { base: original } = await startExportBase('newer-drums.json', ['score', plugin]);
    const file = await exportWith(original, `${plugin}.${exporter}`);
    const imported = await startEmpty();

    importInto(imported, fileName, file.bytes);

    expect(drumsHeard(await heardNotes(imported))).toEqual(readBack);
  },
);

// line-and-kit-drums.json plays the gong, on the one-line percussion staff, then the low tom, on the
// drum kit staff's B4. Both are written on B4, but only the kit staff reads the low tom there.
test.each(FORMATS.filter(({ name }) => name !== 'MIDI'))(
  'a percussion line exported as $name comes back as its key gives, and the kit staff as the low tom',
  async ({ plugin, exporter, fileName, lineReadBack }) => {
    const { base: original } = await startExportBase('line-and-kit-drums.json', ['score', plugin]);
    const file = await exportWith(original, `${plugin}.${exporter}`);
    const imported = await startEmpty();

    importInto(imported, fileName, file.bytes);

    expect(drumsHeard(await heardNotes(imported))).toEqual(lineReadBack);
  },
);
