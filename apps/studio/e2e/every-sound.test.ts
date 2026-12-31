import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { KIT, NOISES, instrumentName } from '../../../plugins/drums/kit';
import { BUILT_IN_INSTRUMENTS } from '../../../plugins/sound/instruments';
import { SILENCE_DECIBELS, listen, tapSoundOutput } from './sound-tap';
import type { Loudness } from './sound-tap';

const OCTAVES = ['2', '4', '6'];
// Long enough for a recording to load on a busy computer, then sound.
const LISTEN_MS = 2000;
// The least a sound must reach at its loudest, so it is clearly playing.
const PLAYING_DECIBELS = -50;
// The least a sound must have above 200 Hz while it sounds, for small speakers to play it.
// A pure low sine, like one of 87 Hz, is far below this.
const SMALL_SPEAKERS_DECIBELS = -60;
// The gong rings for 5 s; each sound waits until the last one is quiet.
const QUIET_BEFORE_NEXT_MS = 6000;
// Each sound takes a few seconds, one after the other.
const EVERY_SOUND_TIMEOUT_MS = 480_000;

async function openSoundCheck(page: Page): Promise<void> {
  await tapSoundOutput(page);
  await page.goto('/sound-check.html');
  await expect(page.getByRole('button', { name: 'Try sound' })).toBeVisible();
}

async function waitForQuiet(page: Page): Promise<void> {
  await expect
    .poll(async () => (await listen(page, 100)).allDecibels, { timeout: QUIET_BEFORE_NEXT_MS })
    .toBeLessThan(SILENCE_DECIBELS);
}

async function playAndListen(page: Page, sound: string, octave: string): Promise<Loudness> {
  await waitForQuiet(page);
  await page.getByLabel('Sound').selectOption(sound);
  await page.getByLabel('Octave').selectOption(octave);
  // Listening starts first: on a busy computer, a short sound could be over before it started after the click.
  const listening = listen(page, LISTEN_MS);
  await page.getByRole('button', { name: 'Try sound' }).click();
  const loudness = await listening;
  test
    .info()
    .annotations.push({ type: `${sound} ${octave}`, description: JSON.stringify(loudness) });
  return loudness;
}

function expectHeard(loudness: Loudness, what: string): void {
  expect.soft(loudness.allDecibels, `${what} plays`).toBeGreaterThan(PLAYING_DECIBELS);
  expect
    .soft(loudness.highDecibels, `${what} on small speakers`)
    .toBeGreaterThan(SMALL_SPEAKERS_DECIBELS);
}

// The sine instrument is a pure tone on purpose, so its low C is the check's own test, below.
const instruments = BUILT_IN_INSTRUMENTS.map(({ name }) => `sound.${name}`);
const isPureLowSine = (instrument: string, octave: string) =>
  instrument === 'sound.sine' && octave === '2';

test('every instrument is heard on small speakers at octaves 2, 4 and 6', async ({ page }) => {
  test.setTimeout(EVERY_SOUND_TIMEOUT_MS);
  await openSoundCheck(page);
  for (const instrument of instruments) {
    for (const octave of OCTAVES.filter((each) => !isPureLowSine(instrument, each))) {
      expectHeard(await playAndListen(page, instrument, octave), `${instrument} ${octave}`);
    }
  }
});

test('every drum and noise is heard on small speakers', async ({ page }) => {
  test.setTimeout(EVERY_SOUND_TIMEOUT_MS);
  await openSoundCheck(page);
  for (const sound of [...KIT, ...NOISES].map(instrumentName)) {
    expectHeard(await playAndListen(page, sound, '4'), sound);
  }
});

test('the check catches a pure low sine: it plays, but small speakers get nothing', async ({
  page,
}) => {
  await openSoundCheck(page);
  const loudness = await playAndListen(page, 'sound.sine', '2');

  expect(loudness.allDecibels).toBeGreaterThan(PLAYING_DECIBELS);
  expect(loudness.highDecibels).toBeLessThan(SMALL_SPEAKERS_DECIBELS);
});
