import { readFileSync } from 'node:fs';
import { runHeadless } from '@rbs/engine';
import { expect, test } from 'vitest';
import { KIT } from '../../../plugins/drums/kit';
import {
  oldPage,
  openAsProject,
  SMALL_SONG,
} from '../../../plugins/import-old-project/tests/old-files';
import { KIT_SOUND_IDS } from '../../../plugins/import-old-project/unknown-drums';
import { readExampleFile } from './example-base';
import { heardNotes } from './import-base';
import { openProject, startTestBase } from './test-base';

const PLUGINS = ['logic', 'stage', 'turtle', 'sound', 'music'];
// G4, as music plays sol in octave 4 with A4 at 440 Hz.
const SOL_4_HZ = '392.0';

function readOldFile(name: string): string {
  const url = new URL(`../../../plugins/import-old-project/tests/files/${name}`, import.meta.url);
  return readFileSync(url, 'utf8');
}

async function heardIn(projectText: string): Promise<string[]> {
  const base = await startTestBase(PLUGINS);
  openProject(base, projectText);
  return heardNotes(base);
}

test('a small old project plays its notes: two quarter notes of sol 4', async () => {
  const { project } = await openAsProject('small-song.tb', JSON.stringify(SMALL_SONG));

  const heard = await heardIn(JSON.stringify(project));

  expect(heard.map((note) => note.split(' ')[2])).toEqual([SOL_4_HZ, SOL_4_HZ]);
});

test('the same project saved as an old page plays the same notes', async () => {
  const fromFile = await openAsProject('song.tb', JSON.stringify(SMALL_SONG));
  const fromPage = await openAsProject('song.html', oldPage('Song', SMALL_SONG));

  expect(await heardIn(JSON.stringify(fromPage.project))).toEqual(
    await heardIn(JSON.stringify(fromFile.project)),
  );
});

test('an unknown block opens as a placeholder, and the notes before it still play', async () => {
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['newnote', {}], 0, 0, [0, 2, 3, 5]],
    [2, ['number', { value: 0.25 }], 0, 0, [1]],
    [3, ['pitch', {}], 0, 0, [1, 4, 6, null]],
    [4, ['solfege', { value: 'sol' }], 0, 0, [3]],
    [6, ['number', { value: 4 }], 0, 0, [3]],
    [5, ['notarealblock', {}], 0, 0, [1, null]],
  ];
  const { project } = await openAsProject('unknown.tb', JSON.stringify(blocks));
  const base = await startTestBase(PLUGINS);

  const problems = base.program.open(JSON.stringify(project));
  const result = await runHeadless(base.runParts, { seed: 1 });

  expect(problems).toEqual([{ kind: 'missingPlugin', block: 'b5', plugin: 'old-app' }]);
  expect(result.messages.filter((message) => message.name === 'music.notePlayed')).toHaveLength(1);
});

test("an old drum block with a name our kit lacks plays a kick, as the old app's did", async () => {
  const blocks = [
    [0, ['start', {}], 0, 0, [null, 1, null]],
    [1, ['newnote', {}], 0, 0, [0, 2, 3, null]],
    [2, ['number', { value: 0.25 }], 0, 0, [1]],
    [3, ['playdrum', {}], 0, 0, [1, 4, null]],
    [4, ['text', { value: 'box' }], 0, 0, [3]],
  ];
  const { project } = await openAsProject('box.tb', JSON.stringify(blocks));
  const base = await startTestBase([...PLUGINS, 'drums']);
  openProject(base, JSON.stringify(project));

  expect(await heardNotes(base)).toEqual(['0.000 drums.kick']);
});

test("the importer's list of kit sounds is the drums plugin's kit", () => {
  expect(KIT_SOUND_IDS).toEqual(KIT.map((sound) => sound.id));
});

test.each([
  { oldFile: 'pi.tb', example: 'pi.json' },
  { oldFile: 'beat-factor-fun.html', example: 'beat-factor-fun.json' },
])('$oldFile becomes the same blocks as the shipped $example', async ({ oldFile, example }) => {
  const shipped = JSON.parse(readExampleFile(example)) as { blocks: unknown };

  const { project } = await openAsProject(oldFile, readOldFile(oldFile));

  expect(project.blocks).toEqual(shipped.blocks);
});
