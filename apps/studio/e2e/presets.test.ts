import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { SHIPPED_PRESETS, choosePalette, openApp, paletteBlocks, pickPreset } from './app-page';
import { listPaletteOverflows } from './label-fit';

type PresetLook = { flowBlocks: number; textPixels: number };

// Opens the app fresh, picks a preset in the welcome, and reads what the palette and the page show.
async function lookWithPreset(page: Page, preset: string): Promise<PresetLook> {
  await openApp(page);
  await pickPreset(page, preset);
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
  for (const preset of SHIPPED_PRESETS) {
    const page = await browser.newPage();
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(`${preset}: ${error.message}`));
    await lookWithPreset(page, preset);
    await expect(page.getByRole('img', { name: 'The stage picture' })).toBeVisible();
    expect(errors).toEqual([]);
  }
});

const LABEL_FIT_TIMEOUT = 120_000;

test('no palette block label runs past its block or under its slot, in any preset', async ({
  browser,
}) => {
  // It measures every palette block in all four presets: about 16 s alone, and several times that when the
  // full run fills every core.
  test.setTimeout(LABEL_FIT_TIMEOUT);
  for (const preset of SHIPPED_PRESETS) {
    const page = await browser.newPage();
    await lookWithPreset(page, preset);
    expect(await listPaletteOverflows(page), preset).toEqual([]);
  }
});
