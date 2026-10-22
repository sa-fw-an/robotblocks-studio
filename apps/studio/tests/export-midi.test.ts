import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { exportWith, startExportBase } from './export-base';

// Each project and the golden file its MIDI export must match, byte for byte (12 §9).
const GOLDEN_PROJECTS = [
  { project: 'export-song.json', golden: 'export-song.mid' },
  { project: 'music-tempo-changes.json', golden: 'music-tempo-changes.mid' },
  { project: 'drums-groove.json', golden: 'drums-groove.mid' },
  { project: 'music-tuning.json', golden: 'music-tuning.mid' },
  { project: 'frere-jacques-round.json', golden: 'frere-jacques-round.mid' },
];

function readGolden(name: string): Uint8Array {
  return new Uint8Array(readFileSync(new URL(`golden/${name}`, import.meta.url)));
}

test.each(GOLDEN_PROJECTS)(
  '"Each exporter matches its golden file for a fixed set of projects": $project as MIDI',
  async ({ project, golden }) => {
    const { base } = await startExportBase(project);

    const file = await exportWith(base, 'export-midi.midi');

    expect(file.bytes).toEqual(readGolden(golden));
  },
);

test('the MIDI file is named after the project and typed audio/midi', async () => {
  const { base } = await startExportBase('export-song.json');

  const file = await exportWith(base, 'export-midi.midi');

  expect(file.fileName).toBe('Export song.mid');
  expect(file.type).toBe('audio/midi');
});
