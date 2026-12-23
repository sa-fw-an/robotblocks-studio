import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { exportFromProjectMenu } from './project-menu-page';
import { openTestProject } from './stage-page';

// An MP4 file starts with its `ftyp` box: 4 bytes of size, then the word itself.
const FTYP_AT = 4;

test('Export… makes a Stage video: an MP4 file with an H.264 picture track and an AAC sound track', async ({
  page,
}) => {
  await openApp(page);
  await pickPreset(page, 'Studio');
  await openTestProject(page, 'export-tones.json');
  await expect(page.locator('.rbs-title-name')).toHaveText('Export tones');

  const download = await exportFromProjectMenu(page, 'Stage video, made from the blocks (MP4)');
  const video = await readFile(await download.path());

  expect(video.toString('latin1', FTYP_AT, FTYP_AT + 4)).toBe('ftyp');
  expect(video.includes(Buffer.from('avc1'))).toBe(true);
  expect(video.includes(Buffer.from('mp4a'))).toBe(true);
});
