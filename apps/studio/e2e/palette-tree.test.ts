import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openApp } from './app-page';
import { chooseLanguage } from './settings-page';
import { paletteRows, paletteTree } from './palette-page';
import { openPalettes } from './phone-page';
import { readStore } from './stored-settings-page';
import { boxOf, middleOf, mouseDrag, touchDrag, touchSwipe } from './pointer-page';

test.use({ viewport: { width: 1280, height: 800 } });

// The palettes scroll under the bar's header row, which stays.
function paletteScroll(page: Page): Locator {
  return page.locator('#rbs-palette-bar .rbs-palette-scroll');
}

test('the search box and a plugin’s heading stay at the top while its palettes scroll under them', async ({
  page,
}) => {
  // Without motion, so the rows have their full height before the bar scrolls.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openApp(page);
  const scroll = paletteScroll(page);
  const heading = paletteTree(page).getByRole('treeitem', { name: 'Logic', exact: true });
  const before = await boxOf(heading);
  await scroll.evaluate((element) => {
    element.scrollTop = 400;
  });
  const top = (await boxOf(scroll)).y;
  const searchBox = await boxOf(scroll.getByRole('searchbox'));
  const after = await boxOf(heading);
  expect(searchBox.y).toBeGreaterThanOrEqual(top);
  expect(searchBox.y).toBeLessThan(top + 20);
  expect(after.y).toBeLessThan(before.y);
  expect(after.y).toBeGreaterThan(searchBox.y + searchBox.height);
});

test('dragging the side panel’s edge widens it, and the width is kept after a reload', async ({
  page,
}) => {
  await openApp(page);
  const bar = page.getByRole('region', { name: 'Side panel' });
  const edge = page.getByRole('separator', { name: 'Palette bar width' });
  const wider = String(Number(await edge.getAttribute('aria-valuenow')) + 80);
  const from = await middleOf(edge);

  await mouseDrag(page, from, { x: from.x + 80, y: from.y });
  await expect(edge).toHaveAttribute('aria-valuenow', wider);
  // The width is written to browser storage a moment after the drag ends.
  await expect.poll(() => readStore(page, 'settings')).toMatch(new RegExp(`\\b${wider}\\b`));

  await page.reload();
  await expect(bar).toHaveCSS('width', `${wider}px`);
});
test('in the narrowest side panel every palette row keeps one line, and the tabs their whole words', async ({
  page,
}) => {
  await openApp(page);
  const edge = page.getByRole('separator', { name: 'Palette bar width' });
  await edge.focus();
  for (let press = 0; press < 8; press += 1) await page.keyboard.press('ArrowLeft');
  await expect(edge).toHaveAttribute('aria-valuenow', '200');
  const rows = paletteRows(page);
  await expect(rows.first()).toBeVisible();
  const heights = await rows.evaluateAll((all) => all.map((row) => row.clientHeight));
  expect(new Set(heights).size).toBe(1);
  const words = page.locator('.rbs-side-panel-tabs button > span');
  await expect(words).toHaveText(['Blocks', 'Tools']);
  const isCut = await words.evaluateAll((all) =>
    all.map((one) => one.scrollWidth > one.clientWidth),
  );
  expect(isCut).toEqual([false, false]);
});

test('right to left, the edge to drag is on the bar’s left side, next to the workspace', async ({
  page,
}) => {
  await openApp(page);
  await chooseLanguage(page, 'ar');
  const bar = await page.locator('#rbs-palette-bar').boundingBox();
  const edge = await page.locator('.rbs-palette-resizer').boundingBox();

  expect(Math.abs((edge?.x ?? 0) - (bar?.x ?? 0))).toBeLessThan(2);
});
test.describe('tablet with touch, 1024 × 768', () => {
  test.use({ viewport: { width: 1024, height: 768 }, hasTouch: true });

  test('a finger drags the side panel’s edge too', async ({ page }) => {
    await openApp(page);
    const edge = page.getByRole('separator', { name: 'Palette bar width' });
    const from = await middleOf(edge);
    const before = Number(await edge.getAttribute('aria-valuenow'));

    await touchDrag(await page.context().newCDPSession(page), from, { x: from.x + 100, y: from.y });
    await expect(edge).toHaveAttribute('aria-valuenow', String(before + 100));
  });
});

// How far the palette drawer has scrolled, in px.
function drawerScroll(page: Page): Promise<number> {
  return paletteScroll(page).evaluate((element) => element.scrollTop);
}

// One finger swipes 300 px straight up from the middle of a row.
async function swipeUpFrom(page: Page, row: Locator): Promise<void> {
  const from = await middleOf(row);
  await touchSwipe(await page.context().newCDPSession(page), from, { x: from.x, y: from.y - 300 });
}

// A phone's real touches: a swipe up the drawer scrolls it and never closes it.
test.describe('phone, 390 × 844', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('a swipe up from a block or a plugin heading scrolls the palette drawer and leaves it open', async ({
    page,
  }) => {
    await openApp(page);
    await openPalettes(page);
    await swipeUpFrom(page, paletteTree(page).getByRole('treeitem', { level: 3 }).first());
    await expect.poll(() => drawerScroll(page)).toBeGreaterThan(100);
    await page.getByRole('button', { name: 'Open every palette' }).tap();
    const heading = paletteTree(page).getByRole('treeitem', { name: 'Turtle', exact: true });
    await heading.scrollIntoViewIfNeeded();
    const scrolledBefore = await drawerScroll(page);
    await swipeUpFrom(page, heading);
    await expect.poll(() => drawerScroll(page)).toBeGreaterThan(scrolledBefore + 100);
    await expect(paletteTree(page)).toBeVisible();
  });
});
