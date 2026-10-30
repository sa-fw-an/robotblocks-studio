import { expect, test } from '@playwright/test';
import { openTool } from './tool-page';

const RATE = 44100;
const LOUDEST_SAMPLE = 32767;
const HALF_VOLUME = 0.5;

// A WAV file of a plain sine tone: 16-bit mono samples after the standard 44-byte header.
function makeToneWav(hz: number, seconds: number): Buffer {
  const count = Math.round(RATE * seconds);
  const wav = Buffer.alloc(44 + count * 2);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + count * 2, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(RATE, 24);
  wav.writeUInt32LE(RATE * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(count * 2, 40);
  for (let index = 0; index < count; index += 1) {
    const sample = Math.sin((2 * Math.PI * hz * index) / RATE) * LOUDEST_SAMPLE * HALF_VOLUME;
    wav.writeInt16LE(Math.round(sample), 44 + index * 2);
  }
  return wav;
}

test("the Sampler's tuner reads an uploaded test tone, and the cents slider moves it", async ({
  page,
}) => {
  const tool = await openTool(page, 'Sampler');
  await tool.getByRole('button', { name: 'Add a sampler block' }).click();
  const tone = { name: 'a4.wav', mimeType: 'audio/wav', buffer: makeToneWav(440, 0.5) };

  await tool.getByLabel('Upload a sound').setInputFiles(tone);

  await expect(
    tool.getByText(/^It sounds like A4 \(4(39|40)\.\d Hz\), \+900 cents from C4\.$/),
  ).toBeVisible();
  await tool.getByRole('slider', { name: 'cents' }).press('ArrowRight');
  await expect(tool.getByText('+1¢')).toBeVisible();
  await expect(tool.getByText(/, \+901 cents from C4\.$/)).toBeVisible();
});
