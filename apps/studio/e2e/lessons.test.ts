import { expect, test } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { turnOnPlugins } from './settings-page';
import { waitForStoredSettings } from './stored-settings-page';
import { showTool } from './tool-page';
import { workspace } from './workspace-page';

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

test('a lesson whose plugins are off turns them on, then opens its blocks', async ({ page }) => {
  await openApp(page);
  await pickPreset(page, 'Art');
  await turnOnPlugins(page, ['Lessons']);
  const tool = await showTool(page, 'Lessons');
  await tool.getByRole('button', { name: /The Pulse Lighthouse/ }).click();
  await expect(tool.getByRole('status')).toContainText('Drums, Music');

  await tool.getByRole('button', { name: 'Turn on' }).click();

  await expect(tool.getByRole('button', { name: 'Check my work' })).toBeVisible();
  await expect(workspace(page).getByRole('treeitem', { name: /^drum/ })).toBeVisible();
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
  tool = await showTool(page, 'Lessons');
  await tool.getByRole('button', { name: 'Explorer Journal' }).click();

  await expect(tool.getByRole('button', { name: /Drum ideas/ })).toBeVisible();
});
