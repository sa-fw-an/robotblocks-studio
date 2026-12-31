import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { SHIPPED_PRESETS, answerPicker, openAppAtPicker } from './app-page';
import { choosePalette, paletteBlocks } from './palette-page';
import { listPaletteOverflows } from './label-fit';

type PresetLook = { flowBlocks: number; textPixels: number; repeatHeight: number };
const NO_LOOK: PresetLook = { flowBlocks: 0, textPixels: 0, repeatHeight: 0 };

// The presets that draw palette blocks differently: Studio has every block, and Starter draws them large.
const LABEL_PRESETS = ['Starter', 'Studio'];

async function repeatHeight(page: Page): Promise<number> {
  const repeat = paletteBlocks(page).and(page.getByRole('treeitem', { name: /^repeat\b/ }));
  return (await repeat.boundingBox())?.height ?? 0;
}

// Opens the app fresh, picks a preset in the picker, and reads what the palette and the page show.
async function lookWithPreset(page: Page, preset: string): Promise<PresetLook> {
  await openAppAtPicker(page);
  await answerPicker(page, preset);
  await choosePalette(page, 'Flow');
  const textPixels = await page.evaluate(() =>
    Number.parseFloat(getComputedStyle(document.documentElement).fontSize),
  );
  const flowBlocks = await paletteBlocks(page).count();
  return { flowBlocks, textPixels, repeatHeight: await repeatHeight(page) };
}

test('every shipped preset opens without errors, and Starter shows fewer blocks and bigger ones than Music', async ({
  browser,
}) => {
  // Opening the app in every preset takes a busy computer more than the usual 30 seconds.
  test.slow();
  const looks = new Map<string, PresetLook>();
  for (const preset of SHIPPED_PRESETS) {
    const page = await browser.newPage();
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    looks.set(preset, await lookWithPreset(page, preset));
    await expect(page.getByRole('img', { name: 'The stage picture' })).toBeVisible();
    expect(errors, preset).toEqual([]);
    await page.close();
  }
  const music = looks.get('Music') ?? NO_LOOK;
  const starter = looks.get('Starter') ?? NO_LOOK;
  expect(starter.flowBlocks).toBeGreaterThan(0);
  expect(starter.flowBlocks).toBeLessThan(music.flowBlocks);
  expect(starter.textPixels).toBeGreaterThan(music.textPixels);
  expect(music.repeatHeight).toBeGreaterThan(0);
  expect(starter.repeatHeight).toBeGreaterThan(music.repeatHeight);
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
