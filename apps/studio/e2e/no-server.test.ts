import { expect, test } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { setServerAddress, SILENT_SERVER } from './settings-page';
import { openToolsList, toolTitles } from './tool-page';

test('Ask and Planet show in the toolbar, on Home and in the tools list only while a server address is set', async ({
  page,
}) => {
  await openApp(page);
  await pickPreset(page, 'Studio');
  const ask = page.getByRole('button', { name: 'Ask AI' });
  const home = page.getByRole('dialog', { name: 'Welcome back' });
  const planetTile = home.getByRole('button', { name: /^Planet/ });
  const askBlock = page.getByRole('tree', { name: 'Palettes' }).getByText('debugger');

  await expect(ask).toHaveCount(0);
  await expect(askBlock).toHaveCount(0);
  expect(await toolTitles(await openToolsList(page))).not.toEqual(
    expect.arrayContaining(['Planet']),
  );
  await page.getByRole('button', { name: 'Home', exact: true }).click();
  await expect(home.getByRole('button', { name: /^Lessons/ })).toBeVisible();
  await expect(planetTile).toHaveCount(0);
  await page.keyboard.press('Escape');

  await setServerAddress(page, SILENT_SERVER);

  await expect(ask).toBeVisible();
  expect(await toolTitles(await openToolsList(page))).toEqual(
    expect.arrayContaining(['Ask', 'Planet']),
  );
  await page.getByRole('button', { name: 'Home', exact: true }).click();
  await expect(planetTile).toBeVisible();
});
