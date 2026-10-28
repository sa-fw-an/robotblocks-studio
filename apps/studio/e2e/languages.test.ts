import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import {
  isEveryLoadedFileKept,
  SHIPPED_PRESETS,
  choosePalette,
  inWorkspace,
  mouseDrag,
  openApp,
  paletteBlock,
  paletteBlocks,
  pickPreset,
  workspaceBlocks,
} from './app-page';
import { listPaletteOverflows } from './label-fit';

// The test languages are offered only when the page address asks for them (12 §8).
const WITH_TEST_LANGUAGES = '/?pseudo-languages';
// Some of v3's languages too: one with long words (German, Tamil), one CJK (Japanese) and one right to left (Hebrew).
const LANGUAGES = ['es', 'ar', 'de', 'ta', 'ja', 'he', 'en-x-reversed', 'en-x-rtl'];
const DONE_WHEN = 'A right-to-left pseudo-language and a right-to-left language lay out correctly';

// Chosen in Settings, as a user would. The new words show once their file has arrived (10 §3.2).
async function chooseLanguage(page: Page, language: string): Promise<void> {
  await page.getByRole('button', { name: 'Settings' }).click();
  const settings = page.getByRole('dialog', { name: 'Settings' });
  await settings.getByRole('button', { name: 'General' }).click();
  await settings.getByRole('combobox', { name: 'Language' }).selectOption(language);
  await expect(page.locator('html')).toHaveAttribute('lang', language);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

async function openInLanguage(page: Page, language: string): Promise<void> {
  await openApp(page, WITH_TEST_LANGUAGES);
  await chooseLanguage(page, language);
}

async function boxOf(element: Locator): Promise<{ x: number; y: number; width: number }> {
  const box = await element.boundingBox();
  if (box === null) throw new Error('The element is not on the page');
  return box;
}

// Each letter's left edge on the page, in the order the letters are written.
function letterLefts(element: Locator): Promise<number[]> {
  return element.evaluate((node) => {
    const text = node.firstChild;
    if (text === null) return [];
    const range = document.createRange();
    return Array.from({ length: text.textContent?.length ?? 0 }, (_unused, index) => {
      range.setStart(text, index);
      range.setEnd(text, index + 1);
      return range.getBoundingClientRect().left;
    });
  });
}

function isLeftToRight(lefts: number[]): boolean {
  return lefts.every((left, index) => index === 0 || left > (lefts[index - 1] ?? 0));
}

for (const language of LANGUAGES) {
  test(`"every language fits its labels": ${language}, every palette block in every preset`, async ({
    browser,
  }) => {
    for (const preset of SHIPPED_PRESETS) {
      const page = await browser.newPage();
      await openApp(page, WITH_TEST_LANGUAGES);
      await pickPreset(page, preset);
      await chooseLanguage(page, language);
      expect(await listPaletteOverflows(page), preset).toEqual([]);
      await page.close();
    }
  });
}

test(`"${DONE_WHEN}": Arabic mirrors the window, and the stage stays on the end side`, async ({
  page,
}) => {
  await openInLanguage(page, 'ar');

  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  const workspace = await boxOf(page.locator('.rbs-surface'));
  const palettes = await boxOf(page.locator('.rbs-palettes'));
  const stage = await boxOf(page.locator('#rbs-stage'));
  expect(palettes.x).toBeGreaterThan(workspace.x);
  expect(stage.x).toBeLessThan(workspace.x + workspace.width / 2);
  expect(stage.x + stage.width).toBeLessThan(palettes.x);
});

test(`"${DONE_WHEN}": Arabic blocks are mirrored, with the words on the right and slots on the left`, async ({
  page,
}) => {
  await openInLanguage(page, 'ar');

  await page.locator('.rbs-palette-block').first().click();

  const block = workspaceBlocks(page).first();
  const label = await boxOf(block.locator('.rbs-block-label').first());
  const valueBox = await boxOf(block.locator('.rbs-value-box').first());
  expect(label.x).toBeGreaterThan(valueBox.x + valueBox.width);
});

test(`"${DONE_WHEN}": a menu opened near the start edge stays on screen in Arabic`, async ({
  page,
}) => {
  await openInLanguage(page, 'ar');
  const workspace = await boxOf(page.locator('.rbs-surface'));

  await page.mouse.click(workspace.x + workspace.width - 20, workspace.y + 200, {
    button: 'right',
  });

  const menu = await boxOf(page.getByRole('menu'));
  expect(menu.x).toBeGreaterThanOrEqual(0);
  expect(menu.x + menu.width).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0);
});

test(`"${DONE_WHEN}": a block dragged from the palette lands under the pointer`, async ({
  page,
}) => {
  await openInLanguage(page, 'en-x-rtl');
  // The drawn block, not its tree row, which is indented on the start side.
  const repeat = paletteBlock(page, 'repeat 4').locator('.rbs-palette-frame');
  await repeat.scrollIntoViewIfNeeded();
  const from = await boxOf(repeat);
  // The words sit at the block's right end when mirrored, so it is held there.
  const grab = { x: from.x + from.width - 20, y: from.y + 12 };
  // Clear of the stage card, which sits on the left when mirrored.
  const drop = await inWorkspace(page, { x: 700, y: 300 });

  await mouseDrag(page, grab, drop);

  const dropped = await boxOf(workspaceBlocks(page).first());
  expect(Math.abs(dropped.x + dropped.width - 20 - drop.x)).toBeLessThan(2);
  expect(Math.abs(dropped.y + 12 - drop.y)).toBeLessThan(2);
});

test(`"${DONE_WHEN}": a picker opens from the slot's right edge, and numbers read left to right`, async ({
  page,
}) => {
  await openInLanguage(page, 'en-x-rtl');
  await choosePalette(page, 'Number');
  await paletteBlocks(page)
    .and(page.getByRole('treeitem', { name: 'abs -5' }))
    .click();
  const shown = workspaceBlocks(page).first().locator('.rbs-value-box span');
  expect(isLeftToRight(await letterLefts(shown))).toBe(true);
  const valueBox = workspaceBlocks(page).first().getByRole('button', { name: 'number: -5' });
  const slot = await boxOf(valueBox);

  await valueBox.click();
  const picker = page.getByRole('dialog');
  const panel = await boxOf(picker);
  expect(Math.abs(panel.x + panel.width - (slot.x + slot.width))).toBeLessThan(2);
  await picker.getByRole('textbox').fill('-12');
  await picker.getByRole('button', { name: 'OK' }).click();

  await expect(shown).toHaveText('-12');
  expect(isLeftToRight(await letterLefts(shown))).toBe(true);
});

test(`"${DONE_WHEN}": note values like 1/4 read left to right in Arabic`, async ({ page }) => {
  await openInLanguage(page, 'ar');
  await choosePalette(page, 'الإيقاع');

  await paletteBlocks(page).first().click();

  const fraction = workspaceBlocks(page).locator('.rbs-value-box span').filter({ hasText: '/' });
  expect(isLeftToRight(await letterLefts(fraction.first()))).toBe(true);
});

test(`"${DONE_WHEN}": the stage card goes full screen, hides and resizes from its left corner`, async ({
  page,
}) => {
  // The card only grows while it still fits above the workspace buttons, so the window is tall enough to grow it.
  await page.setViewportSize({ width: 1280, height: 900 });
  await openInLanguage(page, 'en-x-rtl');
  const card = page.locator('#rbs-stage');
  const before = await boxOf(card);
  const corner = await boxOf(card.locator('.rbs-stage-resize'));

  expect(corner.x).toBeLessThan(before.x + before.width / 2);

  await mouseDrag(page, { x: corner.x + 10, y: corner.y + 10 }, { x: corner.x - 50, y: corner.y });
  expect((await boxOf(card)).width).toBeGreaterThan(before.width + 40);

  await page.getByRole('button', { name: 'Full screen' }).click();
  await expect(card).toHaveAttribute('data-mode', 'full');
  await page.getByRole('button', { name: 'Leave full screen' }).click();
  await page.getByRole('button', { name: 'Hide the stage' }).click();
  await expect(card).toHaveAttribute('data-mode', 'hidden');
});

// A words file is built as assets/text/<language>-<8-letter hash>.js.
const WORDS_FILE = /\/assets\/text\/(.+)-[\w-]{8}\.js$/;

// The language of every words file the page fetches, as it fetches them.
function watchWordsFiles(page: Page): Set<string> {
  const languages = new Set<string>();
  page.on('request', (request) => {
    const language = WORDS_FILE.exec(request.url())?.[1];
    if (language !== undefined) languages.add(language);
  });
  return languages;
}

test('the app starts with only the words in use, and fetches a new language when it is chosen', async ({
  page,
}) => {
  const fetched = watchWordsFiles(page);
  await openApp(page);
  expect([...fetched]).toEqual(['en']);

  await chooseLanguage(page, 'de');

  await expect(page.getByRole('button', { name: 'Spielen' })).toBeVisible();
  expect([...fetched]).toEqual(['en', 'de']);
});

test('a language chosen on the first visit still shows after an offline reload', async ({
  page,
  context,
}) => {
  await openApp(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await chooseLanguage(page, 'de');
  await expect(page.getByRole('button', { name: 'Spielen' })).toBeVisible();
  await expect.poll(() => isEveryLoadedFileKept(page)).toBe(true);

  await context.setOffline(true);
  await page.reload();

  await expect(page.getByRole('button', { name: 'Spielen' })).toBeVisible();
});
