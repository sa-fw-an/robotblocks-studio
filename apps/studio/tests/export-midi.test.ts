import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { readMidi } from '../../../plugins/export-midi/tests/read-midi';
import { exportWith, startExportBase } from './export-base';
import { readFile, startEmpty } from './import-base';
import { noteOf, projectText } from './music-rhythm-project';
import { openProject } from './test-base';

// Each project and the golden file its MIDI export must match, byte for byte.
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

test.each(GOLDEN_PROJECTS)('$project as MIDI', async ({ project, golden }) => {
  const { base } = await startExportBase(project);

  const file = await exportWith(base, 'export-midi.midi');

  expect(file.bytes).toEqual(readGolden(golden));
});

test('the MIDI file is named after the project and typed audio/midi', async () => {
  const { base } = await startExportBase('export-song.json');

  const file = await exportWith(base, 'export-midi.midi');

  expect(file.fileName).toBe('Export song.mid');
  expect(file.type).toBe('audio/midi');
});

test('the MIDI file holds the project key and each key a set-key block changes to', async () => {
  const { base } = await startExportBase('key-changes.json');

  const conductor = readMidi((await exportWith(base, 'export-midi.midi')).bytes).tracks[0];

  // B flat major has 2 flats; A minor none; E dorian has the 2 sharps of D major.
  expect(conductor).toContainEqual({ tick: 0, bytes: [0xff, 0x59, 2, 0xfe, 0] });
  expect(conductor).toContainEqual({ tick: 480, bytes: [0xff, 0x59, 2, 0, 1] });
  expect(conductor).toContainEqual({ tick: 960, bytes: [0xff, 0x59, 2, 2, 0] });
});

test('each MIDI track is named after its thread, and Import Music reads the name back', async () => {
  const { base } = await startExportBase('pickup.json');
  const file = await exportWith(base, 'export-midi.midi');

  const read = readFile(await startEmpty(), 'song.mid', file.bytes);

  expect('songs' in read && read.songs[0]?.song.parts.map((part) => part.name)).toEqual(['Pickup']);
});

test('notes higher than MIDI goes are left out of the file, and a warning says so', async () => {
  const { base } = await startExportBase('silent.json');
  openProject(
    base,
    projectText([[noteOf('1/4', 'C'), noteOf('1/4', 'G', 9), noteOf('1/4', 'B', 9)]]),
  );

  const file = readMidi((await exportWith(base, 'export-midi.midi')).bytes);

  const struck = file.tracks[1]?.filter(({ bytes }) => (bytes[0] ?? 0) >> 4 === 9);
  expect(struck?.map(({ bytes }) => bytes[1])).toEqual([60, 127]);
  expect(base.notified).toEqual(['export-midi.tooHigh']);
});
