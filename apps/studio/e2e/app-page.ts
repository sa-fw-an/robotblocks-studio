import { expect } from '@playwright/test';
import type { CDPSession, Locator, Page } from '@playwright/test';

/** The Logic palettes, in the order the palette bar shows them. */
export const LOGIC_PALETTES = ['Flow', 'Action', 'Boxes', 'Number', 'Boolean', 'Extras'];

/** A point on the page, in CSS pixels. */
export type Point = { x: number; y: number };

/** The presets the app ships, as their cards in the welcome name them. */
export const SHIPPED_PRESETS = ['Starter', 'Music', 'Art', 'Studio', 'Skip'];

/** Picks a preset in the welcome a fresh app shows. A picked preset opens the welcome tour, so this closes it. */
export async function pickPreset(page: Page, preset: string): Promise<void> {
  const welcome = page.getByRole('region', { name: 'Who is using RobotBlocks Studio today?' });
  await welcome.getByRole('button', { name: new RegExp(`^${preset}`) }).click();
  await expect(welcome).toHaveCount(0);
  if (preset === 'Skip') return;
  await page
    .getByRole('dialog', { name: 'Welcome tour' })
    .getByRole('button', { name: 'Close the tour' })
    .click();
}

/** Opens the real app and waits until the workspace is drawn. */
export async function openApp(page: Page, path = '/'): Promise<void> {
  await page.goto(path);
  await expect(workspace(page)).toBeVisible();
}

/** Opens Settings and presses one of its project actions, like "My projects…". */
export async function chooseProjectAction(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('dialog', { name: 'Settings' }).getByRole('button', { name }).click();
}

/** Turns plugins on in Plugins and presets, saying Yes when one needs another. One already on stays on. */
export async function turnOnPlugins(page: Page, titles: readonly string[]): Promise<void> {
  await chooseProjectAction(page, 'Plugins and presets…');
  const screen = page.getByRole('dialog', { name: 'Plugins and presets' });
  for (const title of titles) {
    const pluginSwitch = screen.getByRole('switch', { name: title, exact: true });
    if (await pluginSwitch.isChecked()) continue;
    await pluginSwitch.click();
    const question = page.getByRole('alertdialog');
    if ((await question.count()) > 0)
      await question.getByRole('button', { name: 'Turn on' }).click();
    await expect(pluginSwitch).toBeChecked();
  }
  await screen.getByRole('button', { name: 'Close plugins and presets' }).click();
  await expect(screen).toHaveCount(0);
}

/** Types the server address in Settings › General, as a user would, then closes Settings. */
export async function setServerAddress(page: Page, address: string): Promise<void> {
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  const settings = page.getByRole('dialog', { name: 'Settings' });
  await settings.getByRole('button', { name: 'General' }).click();
  await settings.getByRole('textbox', { name: 'Server address' }).fill(address);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

/** What the polite live region says now, as a screen reader would read it. */
export function politeWords(page: Page): Promise<string> {
  return page.getByRole('status').first().innerText();
}

/** Chooses a language in Settings, as a user would. The new words show once their file has arrived. */
export async function chooseLanguage(page: Page, language: string): Promise<void> {
  await page.getByRole('button', { name: 'Settings' }).click();
  const settings = page.getByRole('dialog', { name: 'Settings' });
  await settings.getByRole('button', { name: 'General' }).click();
  await settings.getByRole('combobox', { name: 'Language' }).selectOption(language);
  await expect(page.locator('html')).toHaveAttribute('lang', language);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

// Opening over a project with blocks asks "Replace or merge?"; the helpers below replace, as opening did before.
// The question shows at once, or the dialog it was opened from closes, or another question shows.
async function replaceIfAsked(page: Page, openedFrom: Locator): Promise<void> {
  const question = page.getByRole('alertdialog', { name: 'Replace or merge?' });
  const anyQuestion = page.getByRole('alertdialog');
  await expect
    .poll(async () => (await anyQuestion.count()) > 0 || !(await openedFrom.isVisible()))
    .toBe(true);
  if ((await question.count()) === 0) return;
  await question.getByRole('button', { name: 'Replace', exact: true }).click();
}

/** Picks an example in Settings and waits until it is open in place of the project. */
export async function openExample(page: Page, title: string): Promise<void> {
  await chooseProjectAction(page, 'Examples…');
  const examples = page.getByRole('dialog', { name: 'Examples' });
  await examples.getByRole('button', { name: title, exact: true }).click();
  await replaceIfAsked(page, examples);
  await expect(page.locator('.rbs-title-name')).toHaveText(title);
}

/** Picks a theme in Settings › Look and size, like "Dark", and closes Settings. */
export async function chooseTheme(page: Page, theme: string): Promise<void> {
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  const settings = page.getByRole('dialog', { name: 'Settings' });
  await settings.getByText('Look and size', { exact: true }).click();
  // The new theme comes in with a reveal, so the choice is ticked a frame after the click.
  const choice = settings.getByRole('radio', { name: theme, exact: true });
  await choice.click({ force: true });
  await expect(choice).toBeChecked();
  await page.keyboard.press('Escape');
}

/** Checks Settings has closed and given focus back to its button. */
export async function expectSettingsClosed(page: Page): Promise<void> {
  await expect(page.getByRole('dialog', { name: 'Settings' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Settings', exact: true })).toBeFocused();
}

/** Takes Chrome's file pickers away, which Playwright can't answer, so files go up and down as in Safari and Firefox. */
export async function withoutFilePickers(page: Page): Promise<void> {
  await page.evaluate(() => {
    Object.assign(window, { showOpenFilePicker: undefined, showSaveFilePicker: undefined });
  });
}

/** Opens a project file through My Projects, as a user picking it from their computer would. */
export async function openFile(
  page: Page,
  file: { name: string; mimeType: string; buffer: Buffer },
): Promise<void> {
  await withoutFilePickers(page);
  await chooseProjectAction(page, 'My projects…');
  await page.getByLabel('Open a file…').setInputFiles(file);
  await replaceIfAsked(page, page.getByRole('dialog', { name: 'My Projects' }));
}

/** The workspace's tree of blocks, in any language. */
export function workspace(page: Page): Locator {
  return page.locator('#rbs-workspace').getByRole('tree');
}

/** The palette tree: plugins, their palettes, and the palettes' blocks, in any language. */
export function paletteTree(page: Page): Locator {
  return page.locator('#rbs-palette-bar').getByRole('tree');
}

/** One block in the palette tree, by the words on it, like "repeat 4". */
export function paletteBlock(page: Page, name: string): Locator {
  return paletteTree(page).getByRole('treeitem', { name, exact: true });
}

/** The blocks drawn in the workspace, as tree items. */
export function workspaceBlocks(page: Page): Locator {
  return workspace(page).getByRole('treeitem');
}

/** The blocks of the open palettes, as tree rows. */
export function paletteBlocks(page: Page): Locator {
  return paletteTree(page).getByRole('treeitem', { level: 3 });
}

/** Opens one palette in the tree and closes the others, so only its blocks show. */
export async function choosePalette(page: Page, name: string): Promise<void> {
  const openPalettes = paletteTree(page).getByRole('treeitem', { level: 2, expanded: true });
  while ((await openPalettes.count()) > 0) {
    await openPalettes.first().click();
  }
  const palette = paletteTree(page).getByRole('treeitem', { level: 2, name, exact: true });
  await palette.click();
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
      (await focused.getAttribute('aria-level')) === '2' &&
      (await focused.getAttribute('aria-expanded')) === 'true';
    await page.keyboard.press(isOpenPalette ? 'ArrowLeft' : 'ArrowDown');
  }
  throw new Error('The keys never reached the palette');
}

/** With the keyboard alone: F6 to the palette bar, Tab into the tree, then open only this palette and go to its first block. */
export async function choosePaletteWithKeys(page: Page, name: string): Promise<void> {
  const bar = page.getByRole('region', { name: 'Palettes' });
  const palette = paletteTree(page).getByRole('treeitem', { level: 2, name, exact: true });
  await pressUntilFocused(page, 'F6', bar);
  await pressUntilFocused(page, 'Tab', paletteTree(page).locator('[tabindex="0"]'));
  await page.keyboard.press('Home');
  await walkToPalette(page, palette);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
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
  // The finger first moves sideways, so the palette's own up-and-down scrolling doesn't take it.
  await touch('touchMove', [{ x: from.x + 20, y: from.y }]);
  for (let step = 1; step <= 8; step++) {
    const x = from.x + ((to.x - from.x) * step) / 8;
    await touch('touchMove', [{ x, y: from.y + ((to.y - from.y) * step) / 8 }]);
  }
  await touch('touchEnd', []);
}

/** Swipes one finger straight from one point to another in small steps, as a hand scrolling a list does. */
export async function touchSwipe(touches: CDPSession, from: Point, to: Point): Promise<void> {
  await touches.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
  for (let step = 1; step <= 12; step++) {
    const point = {
      x: from.x + ((to.x - from.x) * step) / 12,
      y: from.y + ((to.y - from.y) * step) / 12,
    };
    await touches.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point] });
  }
  await touches.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

/** Whether every plugin and words file the page loaded is in the service worker's caches, so it opens offline. */
export function isEveryLoadedFileKept(page: Page): Promise<boolean> {
  return page.evaluate(async () => {
    const loaded = performance
      .getEntriesByType('resource')
      .map((entry) => entry.name)
      .filter(
        (address) => address.includes('/assets/plugins/') || address.includes('/assets/text/'),
      );
    const kept = await Promise.all(
      loaded.map((address) => caches.match(address, { ignoreVary: true })),
    );
    return loaded.length > 0 && kept.every((response) => response !== undefined);
  });
}
