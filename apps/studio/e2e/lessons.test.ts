import { expect, test } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { waitForStoredSettings } from './stored-settings-page';
import { showTool } from './tool-page';

test('a lesson opens its blocks, and Check my work on them alone says it is not done yet', async ({
  page,
}) => {
  await openApp(page);
  await pickPreset(page, 'Studio');
  const tool = await showTool(page, 'Lessons');

  await tool.getByRole('button', { name: /The Pulse Lighthouse/ }).click();
  const ask = page.getByRole('alertdialog', { name: 'The Pulse Lighthouse' });
  if (await ask.isVisible()) await ask.getByRole('button', { name: 'Open the lesson' }).click();
  await tool.getByRole('button', { name: 'Check my work' }).click();

  await expect(tool.getByRole('heading', { name: 'The lamp still sleeps' })).toBeVisible();
  await expect(tool.getByRole('status')).toHaveText('The lamp still sleeps');
});

test('the Explorer Journal keeps a new note after a reload', async ({ page }) => {
  await openApp(page);
  await pickPreset(page, 'Studio');
  let tool = await showTool(page, 'Lessons');
  await tool.getByRole('button', { name: 'Explorer Journal' }).click();
  await tool.getByRole('button', { name: 'New note' }).click();
  await tool.getByLabel('Title').fill('Drum ideas');
  await tool.getByRole('button', { name: 'Save note' }).click();
  await waitForStoredSettings(page);

  await page.reload();
  await page.locator('.rbs-home .rbs-home-top button').click();
  tool = await showTool(page, 'Lessons');
  await tool.getByRole('button', { name: 'Explorer Journal' }).click();

  await expect(tool.getByRole('button', { name: /Drum ideas/ })).toBeVisible();
});
