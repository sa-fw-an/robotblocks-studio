import { runHeadless } from '@rbs/engine';
import { isPlainObject } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { TuneNote } from '../../../plugins/hum/tune/snap-lengths';
import { tuneBlocks } from '../../../plugins/hum/tune/tune-blocks';
import type { MusicKeyService } from '../../../plugins/music/services';
import type { ToolsService } from '../../../plugins/tools/services';
import { openProject, startTestBase } from './test-base';
import type { TestBase } from './test-base';

// A Start block to hold the tune, in E flat major at tempo 100.
const PROJECT = {
  format: 1,
  id: 'p_hum',
  title: 'Hum',
  created: '2026-12-25T00:00:00Z',
  modified: '2026-12-25T00:00:00Z',
  app: '0.15.0',
  plugins: [],
  settings: { music: { key: 'Eb', mode: 'major', tempo: 100 } },
  pluginData: {},
  assets: [],
  stacks: [{ top: 's1', x: 20, y: 20 }],
  blocks: { s1: { name: 'logic.start' } },
};

// E flat, a rest, a dotted G, B flat, and a whole note on the E flat above.
const TUNE: TuneNote[] = [
  { semitone: 51, sixteenths: 4 },
  { semitone: undefined, sixteenths: 4 },
  { semitone: 55, sixteenths: 6 },
  { semitone: 58, sixteenths: 2 },
  { semitone: 63, sixteenths: 16 },
];

// Adds the tune's blocks as the tool does, in one edit step.
async function addTune(ownTempo?: number): Promise<TestBase> {
  const base = await startTestBase(['logic', 'music', 'sound', 'tools', 'hum']);
  openProject(base, JSON.stringify(PROJECT));
  const api = base.kernel.apiFor('hum');
  const key = api.services.get<MusicKeyService>('music.key');
  const { step } = api.services.get<ToolsService>('tools').writeAgainStep(base.program.read(), {
    blocks: tuneBlocks(TUNE, ownTempo, (semitones) => key.spellInProjectKey(semitones)),
    made: [],
    label: 'hum.steps.makeNotes',
    toolBlock: undefined,
  });
  base.program.apply(step);
  return base;
}

// Snaps the new stack into the Start block, runs it, and gives each note's names, start and length in seconds.
async function playTune(base: TestBase) {
  const project = base.program.read();
  const made = project.stacks.find(({ top }) => top !== 's1')?.top ?? '';
  const start = { name: 'logic.start', inside: { do: made } };
  const snapped = { ...project, stacks: PROJECT.stacks, blocks: { ...project.blocks, s1: start } };
  openProject(base, JSON.stringify(snapped));
  const { errors, messages } = await runHeadless(base.runParts, { seed: 1 });
  expect(errors).toEqual([]);
  return messages
    .filter(({ name }) => name === 'music.notePlayed')
    .map(({ data }) => (isPlainObject(data) ? [data.pitches, data.start, data.length] : []));
}

test('the made blocks play the tune, spelled for the project key, at the project tempo', async () => {
  const played = await playTune(await addTune());

  // At tempo 100 a quarter note lasts 0.6 seconds.
  expect(played).toEqual([
    [['E♭ 4'], 0, expect.closeTo(0.6)],
    [[], expect.closeTo(0.6), expect.closeTo(0.6)],
    [['G 4'], expect.closeTo(1.2), expect.closeTo(0.9)],
    [['B♭ 4'], expect.closeTo(2.1), expect.closeTo(0.3)],
    [['E♭ 5'], expect.closeTo(2.4), expect.closeTo(2.4)],
  ]);
});

test('a tune hummed at its own tempo plays at that tempo', async () => {
  const played = await playTune(await addTune(150));

  expect(played.at(-1)).toEqual([['E♭ 5'], expect.closeTo(1.6), expect.closeTo(1.6)]);
});

test('one undo takes the whole tune back', async () => {
  const base = await addTune();

  base.program.undo();

  expect(Object.keys(base.program.read().blocks)).toEqual(['s1']);
  expect(base.program.canUndo()).toBe(false);
});
