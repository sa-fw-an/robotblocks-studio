import type { PlainValue, Project } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { openAsProject } from '../../../plugins/import-old-project/tests/old-files';
import { runMusicText } from './music-base';
import { block, noteOf, projectText } from './music-rhythm-project';
import type { TestBlock } from './music-rhythm-project';

// Every test plays sol 4 in the stacks Mute or Solo should silence, and la 4 where a sound must stay.
const LA_4_HZ = 440;

type MuteSolo = { muted?: number[]; soloed?: number[] };

// Builds the project, turns the actions named in `receivers` into "when I receive" stacks of that name,
// and mutes or solos the Starts by their place in `stacks`.
function makeProject(
  stacks: TestBlock[][],
  actions: Record<string, TestBlock[]>,
  choices: MuteSolo,
  receivers: string[] = [],
): string {
  // Cast: the text was made just above by projectText, so it is a project.
  const project = JSON.parse(projectText(stacks, actions)) as Project;
  const tops = project.stacks.map((stack) => stack.top);
  for (const top of tops) {
    const saved = project.blocks[top];
    if (saved !== undefined && receivers.some((name) => saved.slots?.name === name)) {
      saved.name = 'logic.when-i-receive';
    }
  }
  const idsOf = (places: number[] = []): PlainValue[] => places.map((place) => tops[place] ?? '');
  project.pluginData = { music: { muted: idsOf(choices.muted), soloed: idsOf(choices.soloed) } };
  return JSON.stringify(project);
}

async function bookedHertz(project: string): Promise<number[]> {
  const result = await runMusicText(project);
  expect(result.errors).toEqual([]);
  return result.bookings.notes.map((note) => Math.round(note.hz));
}

const LISTENER = [
  block('logic.listen', { event: 'go', action: 'tune' }),
  block('logic.broadcast', { name: 'go' }),
];
const TUNE = { tune: [noteOf('1/4', 'la')] };
const BEAT_HELPER = [block('music.on-every-beat', { action: 'tune' }), noteOf('1/4')];

test('a listen action is silent while its Start is muted', async () => {
  expect(await bookedHertz(makeProject([LISTENER], TUNE, {}))).toEqual([LA_4_HZ]);
  expect(await bookedHertz(makeProject([LISTENER], TUNE, { muted: [0] }))).toEqual([]);
});

test('a listen action sounds while its Start is soloed, and the other Start is silent', async () => {
  const stacks = [LISTENER, [noteOf('1/4')]];

  expect(await bookedHertz(makeProject(stacks, TUNE, { soloed: [0] }))).toEqual([LA_4_HZ]);
  expect(await bookedHertz(makeProject(stacks, TUNE, { soloed: [1] }))).not.toContain(LA_4_HZ);
});

test('an on-every-beat helper follows its Start: silent when muted, silent when another Start is soloed', async () => {
  expect(await bookedHertz(makeProject([BEAT_HELPER], TUNE, { muted: [0] }))).toEqual([]);
  const stacks = [BEAT_HELPER, [noteOf('1/4', 'do')]];
  const soloOther = await bookedHertz(makeProject(stacks, TUNE, { soloed: [1] }));
  expect(soloOther).not.toContain(LA_4_HZ);
  const soloOwn = await bookedHertz(makeProject(stacks, TUNE, { soloed: [0] }));
  expect(soloOwn).toContain(LA_4_HZ);
});

test('an on-every-beat helper that plays on after its muted Start ends stays silent', async () => {
  const longTune = { tune: [noteOf('1/4', 'la'), noteOf('1/4', 'la')] };

  expect(await bookedHertz(makeProject([BEAT_HELPER], longTune, { muted: [0] }))).toEqual([]);
});

test('a "when I receive" stack still sounds while a Start is soloed', async () => {
  const stacks = [[block('logic.broadcast', { name: 'go' })], [noteOf('1/4')]];
  const receiver = { go: [noteOf('1/4', 'la')] };

  const hertz = await bookedHertz(makeProject(stacks, receiver, { soloed: [0] }, ['go']));

  expect(hertz).toEqual([LA_4_HZ]);
});

// One quarter note of sol 4 in an old start block, muted or not.
function oldSong(isMuted: boolean) {
  return [
    [0, ['start', isMuted ? { muted: true } : {}], 0, 0, [null, 1, null]],
    [1, ['newnote', {}], 0, 0, [0, 2, 4, null]],
    [2, ['divide', {}], 0, 0, [1, 5, 6]],
    [5, ['number', { value: 1 }], 0, 0, [2]],
    [6, ['number', { value: 4 }], 0, 0, [2]],
    [4, ['pitch', {}], 0, 0, [1, 7, 8, null]],
    [7, ['solfege', { value: 'sol' }], 0, 0, [4]],
    [8, ['number', { value: 4 }], 0, 0, [4]],
  ];
}

test('an old project saved with a muted start opens muted, so its notes make no sound', async () => {
  const plain = await openAsProject('song.tb', JSON.stringify(oldSong(false)));
  const muted = await openAsProject('muted.tb', JSON.stringify(oldSong(true)));

  expect(await bookedHertz(JSON.stringify(plain.project))).toHaveLength(1);
  expect(await bookedHertz(JSON.stringify(muted.project))).toEqual([]);
});
