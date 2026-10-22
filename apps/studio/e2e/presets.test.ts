import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { choosePalette, openApp, paletteBlocks } from './app-page';

type PresetLook = { flowBlocks: number; textPixels: number };

// Opens the app fresh, picks a preset in the welcome, and reads what the palette and the page show.
async function lookWithPreset(page: Page, preset: string): Promise<PresetLook> {
  await openApp(page);
  const welcome = page.getByRole('region', { name: 'Who is using RobotBlocks Studio today?' });
  await welcome.getByRole('button', { name: new RegExp(`^${preset}`) }).click();
  await expect(welcome).toHaveCount(0);
  await choosePalette(page, 'Flow');
  const textPixels = await page.evaluate(() =>
    Number.parseFloat(getComputedStyle(document.documentElement).fontSize),
  );
  return { flowBlocks: await paletteBlocks(page).count(), textPixels };
}

test('the Starter preset shows fewer blocks and bigger text than Music', async ({ browser }) => {
  const music = await lookWithPreset(await browser.newPage(), 'Music');
  const starter = await lookWithPreset(await browser.newPage(), 'Starter');

  expect(starter.flowBlocks).toBeGreaterThan(0);
  expect(starter.flowBlocks).toBeLessThan(music.flowBlocks);
  expect(starter.textPixels).toBeGreaterThan(music.textPixels);
});

test('every shipped preset opens with no page errors', async ({ browser }) => {
  for (const preset of ['Starter', 'Music', 'Art', 'Skip']) {
    const page = await browser.newPage();
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(`${preset}: ${error.message}`));
    await lookWithPreset(page, preset);
    await expect(page.getByRole('img', { name: 'The stage picture' })).toBeVisible();
    expect(errors).toEqual([]);
  }
});
