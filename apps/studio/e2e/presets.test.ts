import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { choosePalette, openApp, paletteBlocks, paletteTree } from './app-page';

const SHIPPED_PRESETS = ['Starter', 'Music', 'Art', 'Skip'];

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

// Runs in the page: each palette block's words, when they run past the block or under a slot on their row.
function findLabelOverflows(): string[] {
  const overflows: string[] = [];
  for (const block of document.querySelectorAll('.rbs-palette-tree .rbs-block')) {
    const blockEnd = block.querySelector('.rbs-outline')?.getBoundingClientRect().right ?? 0;
    const valueBoxes = [...block.querySelectorAll('.rbs-value-box')].map((box) =>
      box.getBoundingClientRect(),
    );
    for (const label of block.querySelectorAll('.rbs-block-label')) {
      const words = label.getBoundingClientRect();
      const valueStarts = valueBoxes
        .filter((box) => box.top < words.bottom && box.bottom > words.top)
        .map((box) => box.left);
      // Half a pixel for rounding.
      if (words.right > Math.min(blockEnd, ...valueStarts) + 0.5) {
        overflows.push(label.getAttribute('data-words') ?? '');
      }
    }
  }
  return overflows;
}

test('no palette block label runs past its block or under its slot, in any preset', async ({
  browser,
}) => {
  for (const preset of SHIPPED_PRESETS) {
    const page = await browser.newPage();
    await lookWithPreset(page, preset);
    const palettes = paletteTree(page).getByRole('treeitem', { level: 2 });
    for (const palette of await palettes.all()) {
      await choosePalette(page, (await palette.innerText()).trim());
      expect(
        await page.evaluate(findLabelOverflows),
        `${preset}, ${await palette.innerText()}`,
      ).toEqual([]);
    }
  }
});
