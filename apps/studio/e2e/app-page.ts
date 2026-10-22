import { expect } from '@playwright/test';
import type { CDPSession, Locator, Page } from '@playwright/test';

/** The Logic palettes, in the order the palette bar shows them. */
export const LOGIC_PALETTES = ['Flow', 'Action', 'Boxes', 'Number', 'Boolean', 'Extras'];

/** A point on the page, in CSS pixels. */
export type Point = { x: number; y: number };

/** Opens the real app and waits until the workspace is drawn. */
export async function openApp(page: Page, path = '/'): Promise<void> {
  await page.goto(path);
  await expect(page.getByRole('tree')).toBeVisible();
}

/** Opens Settings and presses one of its project actions, like "My projects…" (09 §5). */
export async function chooseProjectAction(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('dialog', { name: 'Settings' }).getByRole('button', { name }).click();
}

/** Opens a project file through My Projects, as a user picking it from their computer would. */
export async function openFile(
  page: Page,
  file: { name: string; mimeType: string; buffer: Buffer },
): Promise<void> {
  await chooseProjectAction(page, 'My projects…');
  await page.getByLabel('Open a file…').setInputFiles(file);
}

export function workspace(page: Page): Locator {
  return page.getByRole('tree');
}

/** The blocks drawn in the workspace, as tree items. */
export function workspaceBlocks(page: Page): Locator {
  return workspace(page).getByRole('treeitem');
}

/** The blocks of the chosen palette, as buttons. */
export function paletteBlocks(page: Page): Locator {
  return page.getByRole('navigation', { name: 'Palettes' }).getByRole('list').getByRole('button');
}

export async function choosePalette(page: Page, name: string): Promise<void> {
  await page.getByRole('region', { name: 'Logic' }).getByRole('button', { name }).click();
}

// More key presses than the window has spaces or the palette bar has stops.
const MAX_KEY_PRESSES = 20;

function isFocused(element: Locator): Promise<boolean> {
  return element.evaluate((node) => node === document.activeElement);
}

// Presses a key until the element has focus, as a keyboard user would.
async function pressUntilFocused(page: Page, key: string, element: Locator): Promise<void> {
  for (let presses = 0; presses < MAX_KEY_PRESSES; presses++) {
    if (await isFocused(element)) return;
    await page.keyboard.press(key);
  }
  throw new Error(`${key} never reached the element`);
}

/** With the keyboard alone: F6 to the palette bar, Tab to the palette's chip, Enter, then Tab to its first block (09 §13.1). */
export async function choosePaletteWithKeys(page: Page, name: string): Promise<void> {
  const bar = page.getByRole('region', { name: 'Palettes' });
  await pressUntilFocused(page, 'F6', bar);
  await pressUntilFocused(page, 'Tab', bar.getByRole('button', { name, exact: true }));
  await page.keyboard.press('Enter');
  await pressUntilFocused(page, 'Tab', paletteBlocks(page).first());
}

/** The middle of an element on the page, after scrolling it into view. */
export async function middleOf(element: Locator): Promise<Point> {
  await element.scrollIntoViewIfNeeded();
  const box = await element.boundingBox();
  if (box === null) throw new Error('The element is not on the page');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** A point on a block's body near its top-left, where a press grabs the block, not a slot. */
export async function bodyOf(block: Locator): Promise<Point> {
  const box = await block.boundingBox();
  if (box === null) throw new Error('The block is not on the page');
  return { x: box.x + 30, y: box.y + 16 };
}

/** A point in the empty workspace, this far from its top-left corner. */
export async function inWorkspace(page: Page, offset: Point): Promise<Point> {
  const box = await workspace(page).boundingBox();
  if (box === null) throw new Error('The workspace is not on the page');
  return { x: box.x + offset.x, y: box.y + offset.y };
}

/** Drags with the mouse in small steps, as a hand would. */
export async function mouseDrag(page: Page, from: Point, to: Point): Promise<void> {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 8 });
  await page.mouse.up();
}

/** The value a picker is given: a name for name slots, otherwise 7. */
export function typedValueFor(textboxName: string): string {
  return textboxName === 'New name' ? 'total' : '7';
}

/** Picks a new value in the open picker with the mouse or a tap: types into its box, or picks the other choice. */
export async function pickNewValue(page: Page, tap: (target: Locator) => Promise<void>) {
  const picker = page.getByRole('dialog');
  const box = picker.getByRole('textbox');
  if ((await box.count()) > 0) {
    await box.fill(typedValueFor((await box.getAttribute('aria-label')) ?? ''));
    await tap(picker.getByRole('button', { name: 'OK' }));
  } else {
    await tap(picker.getByRole('option', { selected: false }).first());
  }
  await expect(picker).toHaveCount(0);
}

/** Drags with one finger in small steps. Playwright's touchscreen only taps, so this sends raw touches. */
export async function touchDrag(touches: CDPSession, from: Point, to: Point): Promise<void> {
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: Point[]) =>
    touches.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  await touch('touchStart', [from]);
  // The finger first moves sideways, so the palette's own up-and-down scrolling doesn't take it (08 §13.1).
  await touch('touchMove', [{ x: from.x + 20, y: from.y }]);
  for (let step = 1; step <= 8; step++) {
    const x = from.x + ((to.x - from.x) * step) / 8;
    await touch('touchMove', [{ x, y: from.y + ((to.y - from.y) * step) / 8 }]);
  }
  await touch('touchEnd', []);
}
