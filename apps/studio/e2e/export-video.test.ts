import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { chooseProjectAction, openApp, openFile, pickPreset } from './app-page';

const EXPORT_TONES = readFileSync(new URL('../tests/projects/export-tones.json', import.meta.url));

// An MP4 file starts with its `ftyp` box: 4 bytes of size, then the word itself.
const FTYP_AT = 4;

test('Export… makes a Stage video: an MP4 file with an H.264 picture track and an AAC sound track', async ({
  page,
}) => {
  await openApp(page);
  await pickPreset(page, 'Studio');
  await openFile(page, {
    name: 'export-tones.json',
    mimeType: 'application/json',
    buffer: EXPORT_TONES,
  });
  await expect(page.locator('.rbs-title-name')).toHaveText('Export tones');
  await chooseProjectAction(page, 'Export…');

  const download = page.waitForEvent('download');
  await page
    .getByRole('dialog', { name: 'Export' })
    .getByRole('button', { name: /^Stage video/ })
    .click();
  const video = await readFile(await (await download).path());

  expect(video.toString('latin1', FTYP_AT, FTYP_AT + 4)).toBe('ftyp');
  expect(video.includes(Buffer.from('avc1'))).toBe(true);
  expect(video.includes(Buffer.from('mp4a'))).toBe(true);
});
