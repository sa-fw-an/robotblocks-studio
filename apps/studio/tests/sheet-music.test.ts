import { expect, test } from 'vitest';
import { exportSheetMusic } from './sheet-music-base';
import { readTestFile } from './test-base';

// Each project is played headless and written by each sheet music exporter; the text must match its golden file exactly.
const PROJECTS = [
  { file: 'music-triplets.json', golden: 'triplets-and-ties', shows: 'triplets, dots and a tie' },
  {
    file: 'two-voices-in-b-flat.json',
    golden: 'two-voices-in-b-flat',
    shows: 'a key with flats and two voices',
  },
  { file: 'drums-groove.json', golden: 'drums-groove', shows: 'drums beside a tune' },
  {
    file: 'changes-in-a-part.json',
    golden: 'changes-in-a-part',
    shows: 'key, meter and tempo changes in the middle of a part',
  },
  { file: 'pickup.json', golden: 'pickup', shows: 'a pickup before bar 1' },
  {
    file: 'slurs-and-dynamics.json',
    golden: 'slurs-and-dynamics',
    shows: 'slurs, staccato, an accent, hairpins and dynamics',
  },
];
const EXPORTERS = [
  { exporter: 'export-lilypond.lilypond', extension: 'ly' },
  { exporter: 'export-abc.abc', extension: 'abc' },
  { exporter: 'export-musicxml.musicxml', extension: 'musicxml' },
];

// Inside a tie, a half note of sol and mi, then one of sol and do: only sol is tied.
test('a pitch two chords share in a played tie is tied in each kind of file, and the others are not', async () => {
  const [lilypond, abc, musicxml] = await Promise.all(
    EXPORTERS.map(({ exporter }) => exportSheetMusic('tie-one-pitch.json', exporter)),
  );

  expect(lilypond).toContain("<g'~ e'>2 <g' c'>2");
  expect(abc).toContain('[G-E]8 [GC]8');
  expect(musicxml?.match(/<tie type="start"\/>/g)).toHaveLength(1);
  expect(musicxml?.match(/<tie type="stop"\/>/g)).toHaveLength(1);
});

test.each(PROJECTS)(
  'each sheet music exporter matches its golden file for $shows',
  async ({ file, golden }) => {
    for (const { exporter, extension } of EXPORTERS) {
      const text = await exportSheetMusic(file, exporter);

      expect(text, extension).toBe(readTestFile(`sheet-music/${golden}.${extension}`));
    }
  },
);
