import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { boxOf } from './pointer-page';
import type { Point } from './pointer-page';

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

// Rows are found by their kind (plugin, palette, block), not by their level, so My Blocks' rows never count as blocks.
const PLUGIN_ROW = '[data-key^="plugin:"]';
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

/** Opens one palette in the tree and closes the others, so only its blocks show. Every plugin's heading is
    opened first, so the palette shows whichever plugin it is in. */
export async function choosePalette(page: Page, name: string): Promise<void> {
  const closedHeadings = paletteTree(page).locator(`${PLUGIN_ROW}[aria-expanded="false"]`);
  while ((await closedHeadings.count()) > 0) {
    await closedHeadings.first().click();
  }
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

// The key a walk down the tree presses next: Right opens a closed heading, Left closes an open palette.
function nextKey(rowKey: string, isOpen: boolean): string {
  if (rowKey.startsWith('plugin:') && !isOpen) return 'ArrowRight';
  if (rowKey.startsWith('palette:') && isOpen) return 'ArrowLeft';
  return 'ArrowDown';
}

// Walks down the tree with the keys, opening each closed plugin heading and closing every other open palette
// on the way, until the palette has focus.
async function walkToPalette(page: Page, palette: Locator): Promise<void> {
  for (let presses = 0; presses < MAX_KEY_PRESSES; presses++) {
    if (await isFocused(palette)) return;
    const focused = page.locator(':focus');
    const key = (await focused.getAttribute('data-key')) ?? '';
    const isOpen = (await focused.getAttribute('aria-expanded')) === 'true';
    await page.keyboard.press(nextKey(key, isOpen));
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

// Where a press grabs a palette block, from its top-left corner: right of a Value's plug.
const GRAB = { x: 20, y: 10 };

/** The top-left corner of a block on the page. */
export async function cornerOf(block: Locator): Promise<Point> {
  const box = await boxOf(block);
  return { x: box.x, y: box.y };
}

/** Drags a palette block so its top-left corner lands on `corner`, close enough to snap there. */
export async function dragBlock(page: Page, name: string, corner: Point): Promise<void> {
  // The palette scrolls first: with music and drawing on, its blocks start below a 768 px screen.
  // The drawn block, not its row in the tree, which is indented.
  const picture = paletteBlock(page, name).locator('.rbs-palette-frame');
  await picture.scrollIntoViewIfNeeded();
  const from = await cornerOf(picture);
  await page.mouse.move(from.x + GRAB.x, from.y + GRAB.y);
  await page.mouse.down();
  await page.mouse.move(corner.x + GRAB.x, corner.y + GRAB.y, { steps: 10 });
  await page.mouse.up();
}

/** Checks that the side panel has this palette open. */
export async function expectPaletteOpen(page: Page, name: string): Promise<void> {
  const row = paletteTree(page).getByRole('treeitem', { name: new RegExp(`^${name}`), level: 2 });
  await expect(row).toHaveAttribute('aria-expanded', 'true');
}
