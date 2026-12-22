import { expect, test } from '@playwright/test';
import { waitForStoredSettings } from './stored-settings-page';
import { openTool } from './tool-page';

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
