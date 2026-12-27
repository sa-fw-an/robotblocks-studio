import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { BlockId, BlockTime, HeadlessRender, Project } from '@rbs/plugin-api';
import type { SoundOutput, VoiceRequest } from '../../../plugins/sound/sound-output';
import type { StagePictureService } from '../../../plugins/stage/services';
import { catalog } from '../src/catalog';
import { readExampleFile } from './example-base';
import { startTestBase } from './test-base';
import type { TestBase } from './test-base';

// The audio clock is the test clock, and each voice is kept with the clock time it starts at.
const audio = vi.hoisted(() => ({ now: 0, voices: [] as VoiceRequest[] }));

const listedOutput: SoundOutput = {
  now: () => audio.now,
  ready: () => Promise.resolve(true),
  outputDelay: () => 0,
  loadSample: () => Promise.resolve(0),
  startVoice: (request) => audio.voices.push(request),
  bendVoice: () => undefined,
  stopVoice: () => undefined,
  setMasterVolume: () => undefined,
  moveMixes: () => undefined,
  silence: () => Promise.resolve(),
  isUnlocked: () => true,
  onUnlockChange: () => undefined,
  dispose: () => undefined,
};
vi.mock('../../../plugins/sound/tone-output', () => ({ makeToneOutput: () => listedOutput }));

const TICK_SECONDS = 0.025;
const LOOK_AHEAD_SECONDS = 0.1;
const SONGS = [
  'frere-jacques.json',
  'el-choclo.json',
  'sync-graphics.json',
  'heart-and-soul.json',
  'crabcanon.json',
  'hot-cross-buns-graphics.json',
];

beforeEach(() => {
  audio.now = 0;
  audio.voices = [];
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('document', { documentElement: { lang: 'en' } });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

async function openSong(file: string): Promise<{ base: TestBase; project: Project }> {
  const chosen = catalog.map((entry) => entry.info.name);
  const base = await startTestBase(
    chosen,
    catalog.filter((entry) => entry.info.name === 'sound'),
  );
  base.program.open(readExampleFile(file));
  return { base, project: base.program.read() };
}

async function tickFor(base: TestBase, seconds: number): Promise<void> {
  const ticks = Math.ceil(seconds / TICK_SECONDS);
  for (let tick = 0; tick < ticks && base.engine.status() !== 'stopped'; tick++) {
    audio.now += TICK_SECONDS;
    base.clock.advance(TICK_SECONDS);
    // A sound loaded mid-run lets go of the run only once promises have run.
    await new Promise((resolve) => setImmediate(resolve));
    base.engine.showDueDrawings();
  }
}

async function renderSong(base: TestBase, project: Project): Promise<HeadlessRender> {
  return base.kernel.apiFor('logic').engine.renderHeadless(project, {
    seed: 1,
    maxTime: 60,
    timeBlocks: Object.keys(project.blocks),
  });
}

// The block whose first run comes latest, of those that sound and last long enough to be looped.
function findLateBlock({ blockTimes = [], bookings }: HeadlessRender): BlockTime & { end: number } {
  const seen = new Set<BlockId>();
  const soundTimes = bookings
    .filter(({ name }) => name === 'sound.note' || name === 'sound.hit')
    .map(({ runTime }) => runTime);
  let latest: (BlockTime & { end: number }) | undefined;
  for (const time of blockTimes) {
    const { block, start, end = 0 } = time;
    const isFirstRun = !seen.has(block);
    seen.add(block);
    if (!isFirstRun || end - start < 0.2 || end - start > 8) continue;
    if (!soundTimes.some((at) => at >= start && at < end - 0.001)) continue;
    if (latest === undefined || start > latest.start) latest = { ...time, end };
  }
  if (latest === undefined) throw new Error('No block lasts long enough');
  return latest;
}

type HeardSound = { hz: number; loudness: number; at: number };

// Every sound sent to the speakers from this clock time on, with its time counted from there.
function soundsFrom(clockTime: number): HeardSound[] {
  return audio.voices
    .map(({ hz, loudness, at }) => ({
      hz: Math.round(hz * 100) / 100,
      loudness: Math.round(loudness * 1000) / 1000,
      at: Math.round((at - clockTime) * 1000) / 1000 + 0,
    }))
    .filter(({ at }) => at >= 0)
    .toSorted(
      (first, second) =>
        first.at - second.at || first.hz - second.hz || first.loudness - second.loudness,
    );
}

// A search that takes longer than one tick goes on at the next one, and no sound is made meanwhile.
async function playFrom(base: TestBase, block: BlockId, isLooping: boolean): Promise<void> {
  let answer: string | undefined;
  void base.engine.playFrom({ block, seed: 1, isLooping }).then((given) => {
    answer = given;
  });
  while (answer === undefined) {
    await new Promise((resolve) => setImmediate(resolve));
    if (base.engine.status() === 'stopped') base.clock.advance(0);
  }
  expect(answer).toBe('playing');
}

const pictureOf = (base: TestBase) =>
  base.kernel.apiFor('stage').services.get<StagePictureService>('stage.picture').pictureNow();

test.each(SONGS)(
  '%s from a late block sounds as the rest of Play, and ends with the same picture',
  async (file) => {
    const { base, project } = await openSong(file);
    const late = findLateBlock(await renderSong(base, project));
    expect(late.start).toBeGreaterThan(0.5);
    await base.engine.play(1);
    const playedAt = audio.now + LOOK_AHEAD_SECONDS;
    await tickFor(base, 100);
    const restOfPlay = soundsFrom(playedAt + late.start);
    const picture = pictureOf(base);
    expect(restOfPlay.length).toBeGreaterThan(0);

    audio.voices = [];
    await playFrom(base, late.block, false);
    const heardFrom = audio.now + LOOK_AHEAD_SECONDS;
    await tickFor(base, 100);

    expect(audio.voices.length).toBe(restOfPlay.length);
    expect(soundsFrom(heardFrom)).toEqual(restOfPlay);
    expect(pictureOf(base).drawings).toEqual(picture.drawings);
  },
);

test.each(SONGS)('%s loops a late block with the same sounds in every pass', async (file) => {
  const { base, project } = await openSong(file);
  const late = findLateBlock(await renderSong(base, project));
  const length = late.end - late.start;
  await playFrom(base, late.block, true);
  const heardFrom = audio.now + LOOK_AHEAD_SECONDS;
  await tickFor(base, length * 4);
  base.engine.stop();

  const heard = soundsFrom(heardFrom);
  const soundsOfPass = (pass: number): HeardSound[] =>
    heard.filter(({ at }) => at > pass * length - 0.002 && at < (pass + 1) * length - 0.002);
  const first = soundsOfPass(0);
  expect(first.length).toBeGreaterThan(0);
  for (const pass of [1, 2]) {
    const sounds = soundsOfPass(pass);
    expect(sounds.map(({ hz }) => hz)).toEqual(first.map(({ hz }) => hz));
    for (const [index, { at }] of sounds.entries()) {
      expect(at - pass * length).toBeCloseTo(first[index]?.at ?? NaN, 2);
    }
  }
});
