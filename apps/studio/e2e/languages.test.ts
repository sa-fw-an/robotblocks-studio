import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { chooseLanguage, turnOnPlugins } from './settings-page';
import { openToolsList } from './tool-page';
import { inWorkspace, workspaceBlocks } from './workspace-page';
import { choosePalette, paletteBlock, paletteBlocks } from './palette-page';
import { boxOf, mouseDrag } from './pointer-page';
import { isEveryLoadedFileKept } from './offline-page';
import { listPaletteOverflows } from './label-fit';
import { readsLeftToRight } from './letter-order';

// The test languages are offered only when the page address asks for them.
const WITH_TEST_LANGUAGES = '/?pseudo-languages';
// Tamil has the longest words, and Arabic runs right to left. The presets' own test checks English.
const LANGUAGES = ['ta', 'ar'];

async function openInLanguage(page: Page, language: string): Promise<void> {
  await openApp(page, WITH_TEST_LANGUAGES);
  await chooseLanguage(page, language);
}

for (const language of LANGUAGES) {
  test(`${language} words fit every palette block`, async ({ page }) => {
    test.slow();
    await openApp(page);
    await pickPreset(page, 'Studio');
    await chooseLanguage(page, language);
    expect(await listPaletteOverflows(page)).toEqual([]);
  });
}

test('Arabic mirrors the window and its blocks, keeps a menu on screen, and reads 1/4 left to right', async ({
  page,
}) => {
  await openApp(page);
  await chooseLanguage(page, 'ar');
  const surface = await boxOf(page.locator('.rbs-surface'));
  const palettes = await boxOf(page.locator('.rbs-palettes'));
  const stage = await boxOf(page.locator('#rbs-stage'));
  expect(palettes.x).toBeGreaterThan(surface.x);
  expect(stage.x).toBeLessThan(surface.x + surface.width / 2);
  expect(stage.x + stage.width).toBeLessThan(palettes.x);

  const nearStart = { x: surface.x + surface.width - 20, y: surface.y + 200 };
  await page.mouse.click(nearStart.x, nearStart.y, { button: 'right' });
  const menu = await boxOf(page.getByRole('menu'));
  expect(menu.x).toBeGreaterThanOrEqual(0);
  expect(menu.x + menu.width).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0);
  await page.keyboard.press('Escape');

  await choosePalette(page, 'الإيقاع');
  await paletteBlocks(page).first().click();
  const block = workspaceBlocks(page).first();
  const label = await boxOf(block.locator('.rbs-block-label').first());
  const valueBox = await boxOf(block.locator('.rbs-value-box').first());
  expect(label.x).toBeGreaterThan(valueBox.x + valueBox.width);
  const fraction = workspaceBlocks(page).locator('.rbs-value-box span').filter({ hasText: '/' });
  expect(await readsLeftToRight(fraction.first())).toBe(true);
});

test('a block dragged from the palette lands under the pointer', async ({ page }) => {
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

test(`a picker opens from the slot's right edge, and numbers read left to right`, async ({
  page,
}) => {
  await openInLanguage(page, 'en-x-rtl');
  await choosePalette(page, 'Number');
  await paletteBlocks(page)
    .and(page.getByRole('treeitem', { name: 'abs -5' }))
    .click();
  const shown = workspaceBlocks(page).first().locator('.rbs-value-box span');
  expect(await readsLeftToRight(shown)).toBe(true);
  const valueBox = workspaceBlocks(page).first().getByRole('button', { name: 'number: -5' });
  const slot = await boxOf(valueBox);

  await valueBox.click();
  const picker = page.getByRole('dialog');
  const panel = await boxOf(picker);
  expect(Math.abs(panel.x + panel.width - (slot.x + slot.width))).toBeLessThan(2);
  await picker.getByRole('textbox').fill('-12');
  await picker.getByRole('button', { name: 'OK' }).click();

  await expect(shown).toHaveText('-12');
  expect(await readsLeftToRight(shown)).toBe(true);
});

test('a chord like vii° and a note like do♯ keep their sign at their end in Arabic', async ({
  page,
}) => {
  await openApp(page);
  await turnOnPlugins(page, ['Chord builder', 'Mode wheel']);
  await openToolsList(page);
  await chooseLanguage(page, 'ar');

  await page.getByRole('button', { name: /^باني الكوردات/ }).click();
  const chord = page.getByRole('button', { name: 'vii°', exact: true });
  expect(await readsLeftToRight(chord)).toBe(true);
  await page.getByRole('button', { name: /^عجلة الأنماط/ }).click();
  const step = page.getByRole('checkbox', { name: 'do♯' }).locator('text');
  expect(await readsLeftToRight(step)).toBe(true);
});

// A words file is built as assets/text/<language>-<8-letter hash>.js.
const WORDS_FILE = /\/assets\/text\/(.+)-[\w-]{8}\.js$/;

// The language of every words file the page fetches, in order.
function watchWordsFiles(page: Page): string[] {
  const languages: string[] = [];
  page.on('request', (request) => {
    const language = WORDS_FILE.exec(request.url())?.[1];
    if (language !== undefined) languages.push(language);
  });
  return languages;
}

test('the app starts with only the words in use, and fetches a new language when it is chosen', async ({
  page,
}) => {
  const fetched = watchWordsFiles(page);
  await openApp(page);
  // One file for all the plugins: one each would be 60 requests before a slow line shows the app.
  expect(fetched).toEqual(['en']);

  await chooseLanguage(page, 'de');

  await expect(page.getByRole('button', { name: 'Spielen' })).toBeVisible();
  // The window's own words and the plugins' words.
  expect(fetched).toEqual(['en', 'de', 'de']);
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
