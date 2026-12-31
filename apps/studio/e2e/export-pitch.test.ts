import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { exportFromProjectMenu } from './project-menu-page';
import { turnOnPlugins } from './settings-page';
import { openTestProject } from './stage-page';

// Weighted tone plays A4 for a second, with a second harmonic a quarter as loud.
const PLAYED_HZ = 440;
const EXPORT_RATE = 44_100;
const HEADER_BYTES = 44;
const BYTES_PER_FRAME = 4;
const FROM_SECONDS = 0.2;
const TO_SECONDS = 0.8;

// Runs in the page before the app: live sound is made at a rate the export doesn't use.
function playAt48000(): void {
  const NativeAudioContext = window.AudioContext;
  window.AudioContext = class extends NativeAudioContext {
    constructor(options?: AudioContextOptions) {
      super({ ...options, sampleRate: 48_000 });
    }
  };
}

// The left channel's waves a second: how often it rises through 0.
function wavesPerSecond(wav: Buffer): number {
  const sampleAt = (frame: number) => wav.readInt16LE(HEADER_BYTES + frame * BYTES_PER_FRAME);
  let rises = 0;
  for (let frame = FROM_SECONDS * EXPORT_RATE; frame < TO_SECONDS * EXPORT_RATE; frame += 1) {
    if (sampleAt(frame - 1) < 0 && sampleAt(frame) >= 0) rises += 1;
  }
  return rises / (TO_SECONDS - FROM_SECONDS);
}

test('a note with weighted partials is on pitch in a WAV export after it was played live', async ({
  page,
}) => {
  await page.addInitScript(playAt48000);
  await openApp(page);
  await pickPreset(page, 'Studio');
  await turnOnPlugins(page, ['WAV export']);
  await openTestProject(page, 'weighted-tone.json');
  await expect(page.locator('.rbs-title-name')).toHaveText('Weighted tone');

  await page.getByRole('button', { name: 'Play', exact: true }).click();
  // The song plays to its end, when Stop turns back into Play.
  await expect(page.getByRole('button', { name: 'Stop', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
  const download = await exportFromProjectMenu(page, 'WAV sound file');

  const heard = wavesPerSecond(await readFile(await download.path()));
  expect(Math.abs(heard - PLAYED_HZ)).toBeLessThan(5);
});
