import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { SHIPPED_PRESETS, answerPicker, openAppAtPicker, presetPicker } from './app-page';
import { choosePalette, paletteBlocks } from './palette-page';
import { LABEL_PRESETS, listPaletteOverflows } from './label-fit';

type PresetLook = { flowBlocks: number; textPixels: number };

// Opens the app fresh, picks a preset in the picker, and reads what the palette and the page show.
async function lookWithPreset(page: Page, preset: string): Promise<PresetLook> {
  await openAppAtPicker(page);
  await answerPicker(page, preset);
  await choosePalette(page, 'Flow');
  const textPixels = await page.evaluate(() =>
    Number.parseFloat(getComputedStyle(document.documentElement).fontSize),
  );
  return { flowBlocks: await paletteBlocks(page).count(), textPixels };
}

async function repeatHeight(page: Page): Promise<number> {
  const repeat = paletteBlocks(page).and(page.getByRole('treeitem', { name: /^repeat\b/ }));
  return (await repeat.boundingBox())?.height ?? 0;
}

test('the Starter preset shows fewer blocks, bigger text and bigger blocks than Music', async ({
  browser,
}) => {
  const musicPage = await browser.newPage();
  const starterPage = await browser.newPage();
  const music = await lookWithPreset(musicPage, 'Music');
  const starter = await lookWithPreset(starterPage, 'Starter');

  expect(starter.flowBlocks).toBeGreaterThan(0);
  expect(starter.flowBlocks).toBeLessThan(music.flowBlocks);
  expect(starter.textPixels).toBeGreaterThan(music.textPixels);
  expect(await repeatHeight(musicPage)).toBeGreaterThan(0);
  expect(await repeatHeight(starterPage)).toBeGreaterThan(await repeatHeight(musicPage));
});

test('every shipped preset opens with no page errors', async ({ browser }) => {
  // Opening the app in every preset takes a busy computer more than the usual 30 seconds.
  test.slow();
  for (const preset of SHIPPED_PRESETS) {
    const page = await browser.newPage();
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(`${preset}: ${error.message}`));
    await lookWithPreset(page, preset);
    await expect(page.getByRole('img', { name: 'The stage picture' })).toBeVisible();
    expect(errors).toEqual([]);
  }
});

test('no palette block label runs past its block or under its slot, large or usual', async ({
  browser,
}) => {
  test.slow();
  for (const preset of LABEL_PRESETS) {
    const page = await browser.newPage();
    await lookWithPreset(page, preset);
    expect(await listPaletteOverflows(page), preset).toEqual([]);
  }
});

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, isMobile: true });

  test('the picker says nothing about arrow keys', async ({ page }) => {
    await openAppAtPicker(page);

    await expect(presetPicker(page).locator('.rbs-picker-help')).toBeHidden();
  });
});
