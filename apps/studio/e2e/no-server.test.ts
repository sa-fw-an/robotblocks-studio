import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { changeOffer, fakeConnection, SILENT_SERVER } from './server-page';
import { setServerAddress } from './settings-page';
import { openToolsList, toolTitles } from './tool-page';

/** How many times Ask and Planet show in each place a visitor may meet them. */
async function countPlaces(page: Page) {
  const search = page.getByRole('searchbox', { name: 'Search blocks' });
  await search.fill('debugger');
  // The search has answered once the blocks that don't match are gone.
  await expect(page.locator('.rbs-palette-bar').getByText('repeat', { exact: true })).toHaveCount(
    0,
  );
  const blocks = await page.locator('.rbs-palette-bar').getByText('AI debugger').count();
  await search.fill('');
  const titles = await toolTitles(await openToolsList(page));
  const tools = titles.filter((title) => title === 'Ask' || title === 'Planet').length;
  await page.getByRole('button', { name: 'Blocks', exact: true }).click();
  await page.getByRole('button', { name: 'Home', exact: true }).click();
  const home = page.getByRole('dialog', { name: 'Welcome back' });
  await expect(home.getByRole('button', { name: /^Lessons/ })).toBeVisible();
  const tiles = await home.getByRole('button', { name: /^Planet/ }).count();
  await page.keyboard.press('Escape');
  const buttons = await page.getByRole('button', { name: 'Ask AI' }).count();
  return { blocks, tools, tiles, buttons };
}

test('Ask and Planet show only while a server offers them', async ({ page }) => {
  await fakeConnection(page, []);
  await openApp(page);
  await pickPreset(page, 'Studio');
  expect(await countPlaces(page)).toEqual({ blocks: 0, tools: 0, tiles: 0, buttons: 0 });

  await setServerAddress(page, SILENT_SERVER);
  expect(await countPlaces(page)).toEqual({ blocks: 0, tools: 0, tiles: 0, buttons: 0 });

  await changeOffer(page, ['ai', 'planet']);

  expect(await countPlaces(page)).toEqual({ blocks: 1, tools: 2, tiles: 1, buttons: 1 });
});
