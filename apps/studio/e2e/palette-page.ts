import type { Locator, Page } from '@playwright/test';

/** The Logic palettes, in the order the palette bar shows them. */
export const LOGIC_PALETTES = ['Flow', 'Action', 'Boxes', 'Number', 'Boolean', 'Extras'];

/** The palette tree: plugins, their palettes, and the palettes' blocks, in any language. */
export function paletteTree(page: Page): Locator {
  return page.locator('#rbs-palette-bar').getByRole('tree');
}

/** One block in the palette tree, by the words on it, like "repeat 4". */
export function paletteBlock(page: Page, name: string): Locator {
  return paletteTree(page).getByRole('treeitem', { name, exact: true });
}

// A palette sits at level 2 under its plugin's row, or at level 1 when it is its plugin's only one,
// so palette rows and block rows are found by their kind of row, not by their level.
const PALETTE_ROW = '[data-key^="palette:"]';
const BLOCK_ROW = '[data-key^="block:"], [data-key^="template:"]';

/** Every palette row the tree shows, at any level. */
export function paletteRows(page: Page): Locator {
  return paletteTree(page).locator(PALETTE_ROW);
}

// One palette row, by its title, like "Flow".
function paletteRow(page: Page, name: string): Locator {
  return paletteTree(page).getByRole('treeitem', { name, exact: true }).and(paletteRows(page));
}

/** The blocks of the open palettes, as tree rows. */
export function paletteBlocks(page: Page): Locator {
  return paletteTree(page).locator(BLOCK_ROW);
}

/** Opens one palette in the tree and closes the others, so only its blocks show. */
export async function choosePalette(page: Page, name: string): Promise<void> {
  const openPalettes = paletteTree(page).locator(`${PALETTE_ROW}[aria-expanded="true"]`);
  while ((await openPalettes.count()) > 0) {
    await openPalettes.first().click();
  }
  await paletteRow(page, name).click();
}

// More key presses than the window has spaces or the palette tree has rows.
const MAX_KEY_PRESSES = 80;

function isFocused(element: Locator): Promise<boolean> {
  return element.evaluate((node) => node === document.activeElement);
}

/** Presses a key until the element has focus, as a keyboard user would. */
async function pressUntilFocused(page: Page, key: string, element: Locator): Promise<void> {
  for (let presses = 0; presses < MAX_KEY_PRESSES; presses++) {
    if (await isFocused(element)) return;
    await page.keyboard.press(key);
  }
  throw new Error(`${key} never reached the element`);
}

// Walks down the tree with the keys, closing every other open palette on the way, until the palette has focus.
async function walkToPalette(page: Page, palette: Locator): Promise<void> {
  for (let presses = 0; presses < MAX_KEY_PRESSES; presses++) {
    if (await isFocused(palette)) return;
    const focused = page.locator(':focus');
    const isOpenPalette =
      (await focused.getAttribute('data-key'))?.startsWith('palette:') === true &&
      (await focused.getAttribute('aria-expanded')) === 'true';
    await page.keyboard.press(isOpenPalette ? 'ArrowLeft' : 'ArrowDown');
  }
  throw new Error('The keys never reached the palette');
}

/** With the keyboard alone: F6 to the side panel, Tab into the tree, then open only this palette and go to its first block. */
export async function choosePaletteWithKeys(page: Page, name: string): Promise<void> {
  const bar = page.getByRole('region', { name: 'Side panel' });
  const palette = paletteRow(page, name);
  await pressUntilFocused(page, 'F6', bar);
  await pressUntilFocused(page, 'Tab', paletteTree(page).locator('[tabindex="0"]'));
  await page.keyboard.press('Home');
  await walkToPalette(page, palette);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
}
