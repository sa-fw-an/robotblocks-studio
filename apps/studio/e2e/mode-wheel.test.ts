import { expect, test } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { readsLeftToRight } from './letter-order';
import { chooseLanguage, turnOnPlugins } from './settings-page';
import { waitForStoredSettings } from './stored-settings-page';
import { openTool, openToolsList } from './tool-page';

test('a mode saved in the Mode wheel is still there after the page is loaded again', async ({
  page,
}) => {
  let tool = await openTool(page, 'Mode wheel');
  await tool.getByRole('checkbox', { name: 'do♯' }).click();
  await tool.getByRole('textbox', { name: 'Mode name' }).fill('My mode');
  await tool.getByRole('button', { name: 'Save mode' }).click();
  await expect(tool.getByRole('button', { name: 'My mode', exact: true })).toBeVisible();
  await waitForStoredSettings(page);

  tool = await openTool(page, 'Mode wheel');
  await tool.getByRole('button', { name: 'minor', exact: true }).click();
  await tool.getByRole('button', { name: 'My mode', exact: true }).click();

  await expect(tool.getByRole('checkbox', { name: 'do♯' })).toHaveAttribute('aria-checked', 'true');
});

test("a step's name like do♯ keeps its sharp at its end in Arabic", async ({ page }) => {
  await openApp(page);
  await pickPreset(page, 'Music');
  await turnOnPlugins(page, ['Mode wheel']);
  await openToolsList(page);
  await chooseLanguage(page, 'ar');
  await page.getByRole('button', { name: /^عجلة الأنماط/ }).click();

  const step = page.getByRole('checkbox', { name: 'do♯' }).locator('text');

  expect(await readsLeftToRight(step)).toBe(true);
});
