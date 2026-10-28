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

for (const { file, golden, shows } of PROJECTS) {
  for (const { exporter, extension } of EXPORTERS) {
    test(`Each exporter matches its golden file for a fixed set of projects: ${extension} of ${shows}`, async () => {
      const text = await exportSheetMusic(file, exporter);

      expect(text).toBe(readTestFile(`sheet-music/${golden}.${extension}`));
    });
  }
}
