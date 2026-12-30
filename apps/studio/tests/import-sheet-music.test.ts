// @vitest-environment happy-dom
import { isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { exportWith, startExportBase } from './export-base';
import { heardNotes, importInto, startEmpty } from './import-base';
import { block, noteOf, projectText, times } from './music-rhythm-project';
import { openProject } from './test-base';
import type { TestBase } from './test-base';

// Projects a sheet music exporter writes and Import Music reads back: every note sounds the same, a
// tie's notes heard as one. Threads at different tempos at once can't be written as one score.
const PROJECTS = [
  'export-song.json',
  'frere-jacques-round.json',
  'music-triplets.json',
  'changes-in-a-part.json',
  'pickup.json',
  'tie-one-pitch.json',
];
const FORMATS = [
  { name: 'ABC', plugin: 'export-abc', exporter: 'abc', fileName: 'song.abc' },
  { name: 'MusicXML', plugin: 'export-musicxml', exporter: 'musicxml', fileName: 'song.musicxml' },
];

for (const { name, plugin, exporter, fileName } of FORMATS) {
  test.each(PROJECTS)(
    `%s exported as ${name} and imported again plays the same notes at the same times`,
    async (project) => {
      const { base: original } = await startExportBase(project, ['score', plugin]);
      const file = await exportWith(original, `${plugin}.${exporter}`);
      const imported = await startEmpty();

      importInto(imported, fileName, file.bytes);

      expect(await heardNotes(imported)).toEqual(await heardNotes(original));
    },
  );
}

const inThree = block('music.set-meter', { beats: 3, value: '1/4' });
const tune = times(6, noteOf('1/4', 'C'));
const triplet = block('music.tuplet', { value: '1/2' }, times(3, noteOf('1/8', 'D')));
const long = block('music.tie', {}, [noteOf('3/4', 'E'), noteOf('3/4', 'E')]);
const pickup = block('music.pickup', { length: '1/4' });
// At 90 quarter notes a minute, a 1/2 note's wait.
const wait = block('logic.wait', { seconds: 4 / 3 });

// Stacks that share no bar lines, or wait in seconds, and still play together.
const STACKS = [
  { title: 'a wait first and in the middle', stacks: [tune, [wait, ...tune, wait, ...tune], tune] },
  {
    title: "a tie and a triplet over the first stack's bars",
    stacks: [
      [inThree, ...tune],
      [noteOf('1/2'), triplet, long],
    ],
  },
  { title: 'a pickup only in the first stack', stacks: [[pickup, inThree, ...tune], tune] },
];

for (const { name, plugin, exporter, fileName } of FORMATS) {
  test.each(STACKS)(`$title come back the same from ${name}`, async ({ stacks }) => {
    const { base: original } = await startExportBase('silent.json', ['score', plugin]);
    openProject(original, projectText(stacks));
    const file = await exportWith(original, `${plugin}.${exporter}`);
    const imported = await startEmpty();

    importInto(imported, fileName, file.bytes);

    expect(await heardNotes(imported)).toEqual(await heardNotes(original));
  });
}

function pitchNames(base: TestBase): string[] {
  const names: string[] = [];
  for (const block of Object.values(base.program.read().blocks)) {
    if (block.name !== 'music.pitch') continue;
    const pitch: PlainValue = block.slots?.pitch ?? null;
    const name = isPlainObject(pitch) ? pitch.name : undefined;
    if (typeof name === 'string') names.push(name);
  }
  return names;
}

for (const { name, plugin, exporter, fileName } of FORMATS) {
  test(`pitches keep the spelling the ${name} file gives them: B flat stays ti flat`, async () => {
    const project = 'two-voices-in-b-flat.json';
    const { base: original } = await startExportBase(project, ['score', plugin]);
    const file = await exportWith(original, `${plugin}.${exporter}`);
    const imported = await startEmpty();

    importInto(imported, fileName, file.bytes);

    expect(pitchNames(imported)).toContain('tib');
    expect(pitchNames(imported)).not.toContain('la#');
  });
}

// At 120 quarter notes a minute a quarter note lasts half a second: bars of C, then D, E (first
// ending), C and D again, then F (second ending), then G.
const REPEATS = 'X:1\nL:1/4\nQ:1/4=120\nK:C\n|: C | D |1 E :|2 F | G |]\n';

test('an ABC tune with a repeat and two endings plays its bars in played order', async () => {
  const imported = await startEmpty();

  importInto(imported, 'song.abc', new TextEncoder().encode(REPEATS));

  expect(await heardNotes(imported)).toEqual([
    '0.000 0.500 261.6',
    '0.500 0.500 293.7',
    '1.000 0.500 329.6',
    '1.500 0.500 261.6',
    '2.000 0.500 293.7',
    '2.500 0.500 349.2',
    '3.000 0.500 392.0',
  ]);
});

for (const { name, plugin, exporter, fileName } of FORMATS) {
  test(`a pickup exported as ${name} comes back as a pickup block, so bar lines stay where they were`, async () => {
    const { base: original } = await startExportBase('pickup.json', ['score', plugin]);
    const file = await exportWith(original, `${plugin}.${exporter}`);
    const imported = await startEmpty();

    importInto(imported, fileName, file.bytes);

    const pickups = Object.values(imported.program.read().blocks).filter(
      (block) => block.name === 'music.pickup',
    );
    expect(pickups.map((block) => block.slots)).toEqual([{ length: '1/4' }]);
  });
}
