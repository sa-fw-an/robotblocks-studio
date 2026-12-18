import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { openApp } from './app-page';
import { turnOnPlugins } from './settings-page';
import { openFile } from './open-project-page';

function projectFile(name: string) {
  const buffer = readFileSync(new URL(`../tests/projects/${name}`, import.meta.url));
  return { name, mimeType: 'application/json', buffer };
}

test('save as ABC and save as SVG download their files while the program runs', async ({
  page,
}) => {
  await openApp(page);
  await turnOnPlugins(page, ['Sound', 'Music', 'Stage', 'Turtle', 'ABC export', 'SVG export']);
  await openFile(page, projectFile('save-while-running.json'));

  const downloads: string[] = [];
  page.on('download', (download) => downloads.push(download.suggestedFilename()));
  await page.getByRole('button', { name: 'Play' }).click();

  await expect.poll(() => downloads.toSorted()).toEqual(['drawing.svg', 'tune.abc']);
});

test('after record notation, save as ABC writes only the notes recorded', async ({ page }) => {
  await openApp(page);
  await turnOnPlugins(page, ['Sound', 'Music', 'ABC export']);
  await openFile(page, projectFile('save-recorded.json'));

  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Play' }).click();
  const download = await downloading;

  const text = readFileSync(await download.path(), 'utf8');
  expect(text).toContain('z4 E4 |]');
});
