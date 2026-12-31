import { expect, test } from '@playwright/test';
import { openApp } from './app-page';
import { turnOnPlugins } from './settings-page';
import { openTestProject } from './stage-page';

test('save as ABC and save as SVG download their files while the program runs', async ({
  page,
}) => {
  await openApp(page);
  await turnOnPlugins(page, ['Sound', 'Music', 'Stage', 'Turtle', 'ABC export', 'SVG export']);
  await openTestProject(page, 'save-while-running.json');

  const downloads: string[] = [];
  page.on('download', (download) => downloads.push(download.suggestedFilename()));
  await page.getByRole('button', { name: 'Play' }).click();

  await expect.poll(() => downloads.toSorted()).toEqual(['drawing.svg', 'tune.abc']);
});
