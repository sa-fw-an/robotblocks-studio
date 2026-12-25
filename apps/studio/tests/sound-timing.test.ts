import { expect, test, vi } from 'vitest';
import type { SoundService } from '../../../plugins/sound/services';
import type { SoundOutput } from '../../../plugins/sound/sound-output';
import { catalog } from '../src/catalog';
import { beepPlugin } from '../src/sound-check/beep-plugin';
import {
  hearMessages,
  messagesDelivered,
  openProject,
  readTestFile,
  startTestBase,
} from './test-base';

// The audio device's clock is the test clock, so the test decides how busy the page is.
const audio = vi.hoisted(() => ({ now: 0 }));

const quietOutput: SoundOutput = {
  now: () => audio.now,
  ready: () => Promise.resolve(true),
  outputDelay: () => 0,
  loadSample: () => Promise.resolve(0),
  startVoice: () => 0,
  bendVoice: () => undefined,
  stopVoice: () => undefined,
  setMasterVolume: () => undefined,
  moveMixes: () => undefined,
  silence: () => Promise.resolve(),
  isUnlocked: () => true,
  onUnlockChange: () => undefined,
  dispose: () => undefined,
};
vi.mock('../../../plugins/sound/tone-output', () => ({ makeToneOutput: () => quietOutput }));

const TICK_SECONDS = 0.025;
// Every tenth tick the page is busy for a long time, far past the look-ahead.
const BUSY_SECONDS = 0.4;
const BUSY_EVERY_TICKS = 10;
const TICKS = 200;

test('"With the page kept busy, no note is booked late."', async () => {
  // The sound plugin listens for the first click on the page.
  vi.stubGlobal('window', new EventTarget());
  // The real sound plugin, with its audio output swapped for the quiet one above.
  const realSound = catalog.filter((entry) => entry.info.name === 'sound');
  const base = await startTestBase(['logic', 'sound', 'beep'], [...realSound, beepPlugin]);
  openProject(base, readTestFile('../src/sound-check/steady-beat.json'));
  const behind = hearMessages(base, 'time.behind');
  const sound = base.kernel.apiFor('sound').services.get<SoundService>('sound');
  const lateBy: number[] = [];
  const play = sound.play.bind(sound);
  vi.spyOn(sound, 'play').mockImplementation((note) => {
    lateBy.push(base.engine.time.now() - base.engine.time.toClockTime(note.at));
    play(note);
  });

  await base.engine.play(1);
  for (let tick = 1; tick <= TICKS; tick += 1) {
    const seconds = tick % BUSY_EVERY_TICKS === 0 ? BUSY_SECONDS : TICK_SECONDS;
    audio.now += seconds;
    base.clock.advance(0);
    // An instrument loading mid-run lets go of the run only once promises have run.
    await new Promise((resolve) => setImmediate(resolve));
  }
  await messagesDelivered();

  expect(behind.length).toBeGreaterThan(0);
  expect(lateBy.length).toBeGreaterThan(20);
  expect(lateBy.every((seconds) => seconds <= 0)).toBe(true);
});
