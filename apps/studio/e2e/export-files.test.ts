import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { chooseProjectAction, openApp, openFile, pickPreset } from './app-page';

const EXPORT_TONES = readFileSync(new URL('../tests/projects/export-tones.json', import.meta.url));

// Export tones plays A4 on a sine for 0.5 s, then rests 1 s, three times at 120 a minute:
// 4.5 s, plus the WAV's 1.5 s tail (07 §13.2). These are the run times live play books.
const NOTE_STARTS = [0, 1.5, 3];
const NOTE_SECONDS = 0.5;
const WAV_SECONDS = 6;
const SAMPLE_RATE = 44100;
const BYTES_PER_FRAME = 4;
const HEADER_BYTES = 44;
// Floats differ a little by browser, so loudness is checked against wide limits.
const SOUNDING_RMS = 0.05;
const SILENT_RMS = 0.001;
const A4_KEY = 69;

async function turnOnPlugin(page: Page, name: string): Promise<void> {
  await chooseProjectAction(page, 'Plugins and presets…');
  const screen = page.getByRole('dialog', { name: 'Plugins and presets' });
  const pluginSwitch = screen.getByRole('switch', { name });
  await pluginSwitch.click();
  await expect(pluginSwitch).toBeChecked();
  await page.keyboard.press('Escape');
}

async function exportFile(page: Page, label: RegExp): Promise<Buffer> {
  await chooseProjectAction(page, 'Export…');
  const download = page.waitForEvent('download');
  await page.getByRole('dialog', { name: 'Export' }).getByRole('button', { name: label }).click();
  const file = await readFile(await (await download).path());
  await page.keyboard.press('Escape');
  return file;
}

// How loud the left channel is between two run times: the root of the mean square of its samples.
function loudnessBetween(wav: Buffer, from: number, to: number): number {
  const firstFrame = Math.round(from * SAMPLE_RATE);
  const lastFrame = Math.round(to * SAMPLE_RATE);
  let sumOfSquares = 0;
  for (let frame = firstFrame; frame < lastFrame; frame++) {
    const sample = wav.readInt16LE(HEADER_BYTES + frame * BYTES_PER_FRAME) / 32768;
    sumOfSquares += sample * sample;
  }
  return Math.sqrt(sumOfSquares / (lastFrame - firstFrame));
}

test.beforeEach(async ({ page }) => {
  await openApp(page);
  await pickPreset(page, 'Music');
  await turnOnPlugin(page, 'MIDI export');
  await turnOnPlugin(page, 'WAV export');
  await openFile(page, {
    name: 'export-tones.json',
    mimeType: 'application/json',
    buffer: EXPORT_TONES,
  });
  await expect(page.locator('.rbs-title-name')).toHaveText('Export tones');
});

test('Export… makes a MIDI file: format 1, 480 ticks to a quarter note, with the A4 notes', async ({
  page,
}) => {
  const midi = await exportFile(page, /^MIDI file/);

  expect(midi.toString('latin1', 0, 4)).toBe('MThd');
  expect(midi.readUInt16BE(8)).toBe(1);
  expect(midi.readUInt16BE(12)).toBe(480);
  expect(midi.includes(Buffer.from([0x90, A4_KEY]))).toBe(true);
});

test('Export… makes a WAV file with an exact header and length, sounding where live play books its notes', async ({
  page,
}) => {
  const wav = await exportFile(page, /^WAV sound file/);

  const dataBytes = WAV_SECONDS * SAMPLE_RATE * BYTES_PER_FRAME;
  expect(wav.toString('latin1', 0, 4)).toBe('RIFF');
  expect(wav.toString('latin1', 8, 16)).toBe('WAVEfmt ');
  expect([wav.readUInt16LE(22), wav.readUInt32LE(24), wav.readUInt16LE(34)]).toEqual([
    2,
    SAMPLE_RATE,
    16,
  ]);
  expect(wav.readUInt32LE(40)).toBe(dataBytes);
  expect(wav.length).toBe(HEADER_BYTES + dataBytes);
  for (const start of NOTE_STARTS) {
    expect(loudnessBetween(wav, start + 0.1, start + NOTE_SECONDS - 0.1)).toBeGreaterThan(
      SOUNDING_RMS,
    );
    expect(loudnessBetween(wav, start + 0.9, start + 1.4)).toBeLessThan(SILENT_RMS);
  }
});

// The loudness project plays sol 4 for 1 s on each instrument at volume 50, every 3 s. Each note's
// level over its first 250 ms, in dB: the level that keeps the instruments balanced with each other.
const NOTE_DECIBELS = [
  ['sound.piano', -17.5],
  ['sound.violin', -23.8],
  ['sound.guitar', -22.0],
  ['sound.flute', -17.1],
  ['sound.electronic-synth', -20.0],
  ['sound.sine', -9.3],
  ['sound.square', -7.7],
  ['sound.fm', -18.0],
] as const;
const NOTE_GAP_SECONDS = 3;
const LOUDNESS_SPAN_SECONDS = 0.25;
// How far from its level a note may be; the measuring itself varies by about half of this.
const TOLERANCE_DECIBELS = 1.5;

test('a WAV export plays each instrument at its set loudness, within 1.5 dB', async ({ page }) => {
  await openFile(page, {
    name: 'loudness.json',
    mimeType: 'application/json',
    buffer: readFileSync(new URL('../tests/projects/loudness.json', import.meta.url)),
  });
  await expect(page.locator('.rbs-title-name')).toHaveText('Loudness');

  const wav = await exportFile(page, /^WAV sound file/);

  for (const [index, [instrument, expectedDecibels]] of NOTE_DECIBELS.entries()) {
    const start = index * NOTE_GAP_SECONDS;
    const decibels = 20 * Math.log10(loudnessBetween(wav, start, start + LOUDNESS_SPAN_SECONDS));
    expect
      .soft(Math.abs(decibels - expectedDecibels), `${instrument} at ${decibels.toFixed(1)} dB`)
      .toBeLessThan(TOLERANCE_DECIBELS);
  }
});
