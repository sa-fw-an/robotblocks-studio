import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openApp } from './app-page';
import { chooseLanguage } from './settings-page';
import { paletteRows, paletteTree } from './palette-page';
import { middleOf, mouseDrag, touchDrag, touchSwipe } from './pointer-page';

const SIZES = [
  { name: 'phone', width: 390, height: 844, hasTouch: true },
  { name: 'laptop', width: 1280, height: 800, hasTouch: false },
];

// On a phone the palettes are a drawer from the bottom bar.
async function showPalettes(page: Page, isPhone: boolean): Promise<void> {
  if (!isPhone) return;
  await page
    .getByRole('navigation', { name: 'Views' })
    .getByRole('button', { name: 'Palettes' })
    .click();
}

// The palettes scroll under the bar's header row, which stays.
function paletteScroll(page: Page): Locator {
  return page.locator('#rbs-palette-bar .rbs-palette-scroll');
}

// Reads browser storage itself, so the test knows the setting really reached IndexedDB.
function storedSetting(page: Page, name: string): Promise<unknown> {
  return page.evaluate(
    (key) =>
      new Promise<unknown>((resolve) => {
        const opening = indexedDB.open(`robotblocks:${new URL('./', location.href).pathname}`);
        opening.onsuccess = () => {
          const reading = opening.result.transaction('settings').objectStore('settings').get(key);
          reading.onsuccess = () => {
            const value: unknown = reading.result;
            resolve(value);
          };
        };
      }),
    name,
  );
}

for (const size of SIZES) {
  test.describe(`${size.name}, ${size.width} × ${size.height}`, () => {
    test.use({ viewport: { width: size.width, height: size.height }, hasTouch: size.hasTouch });

    test('a palette row opens and closes with a tap', async ({ page }) => {
      await openApp(page);
      await showPalettes(page, size.hasTouch);
      const boxes = paletteTree(page).getByRole('treeitem', { name: 'Boxes', exact: true });

      await boxes.click();
      await expect(boxes).toHaveAttribute('aria-expanded', 'true');
      await expect(paletteTree(page).getByRole('treeitem', { name: /^set box/ })).toBeVisible();

      await boxes.click();
      await expect(boxes).toHaveAttribute('aria-expanded', 'false');
    });

    test('a plugin row opens and closes with the arrow keys', async ({ page }) => {
      await openApp(page);
      await showPalettes(page, size.hasTouch);
      const logic = paletteTree(page).getByRole('treeitem', { name: 'Logic', exact: true });
      await logic.focus();

      await page.keyboard.press('ArrowLeft');
      await expect(logic).toHaveAttribute('aria-expanded', 'false');
      await expect(paletteTree(page).getByRole('treeitem', { name: 'Flow' })).toHaveCount(0);

      await page.keyboard.press('ArrowRight');
      await expect(logic).toHaveAttribute('aria-expanded', 'true');
      await page.keyboard.press('ArrowDown');
      await expect(paletteTree(page).getByRole('treeitem', { name: 'Flow' })).toBeFocused();
    });
  });
}

test.describe('laptop, 1280 × 800, the palette bar’s look', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('the palette bar scrolls with a thin, quiet scrollbar', async ({ page }) => {
    await openApp(page);

    await expect(paletteScroll(page)).toHaveCSS('scrollbar-width', 'thin');
  });

  test('the search box stays at the top while the palettes scroll under it', async ({ page }) => {
    await openApp(page);
    const scroll = paletteScroll(page);
    const scrollTop = (await scroll.boundingBox())?.y ?? 0;

    await scroll.evaluate((element) => {
      element.scrollTop = element.scrollHeight;
    });
    const searchBox = await scroll.getByRole('searchbox').boundingBox();

    expect(searchBox?.y).toBeGreaterThanOrEqual(scrollTop);
    expect(searchBox?.y).toBeLessThan(scrollTop + 20);
  });

  test('a plugin’s row is a light heading, shorter than its palettes’ rows', async ({ page }) => {
    await openApp(page);
    const logic = paletteTree(page).getByRole('treeitem', { name: 'Logic', exact: true });
    const flow = paletteTree(page).getByRole('treeitem', { name: 'Flow', exact: true });

    const headingHeight = (await logic.boundingBox())?.height ?? 0;
    expect(headingHeight).toBeLessThan((await flow.boundingBox())?.height ?? 0);
  });
});

test.describe('laptop, 1280 × 800, the side panel’s top', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('the tabs line up with the search box under them', async ({ page }) => {
    await openApp(page);
    const bar = page.getByRole('region', { name: 'Side panel' });

    const tabs = await bar.getByRole('group', { name: 'Palettes and tools' }).boundingBox();
    const searchBox = await bar.getByRole('searchbox').boundingBox();
    expect(tabs?.x).toBe(searchBox?.x);
  });
});

test.describe('laptop, 1280 × 800', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('the hide button slides the side panel away, and the rail’s button brings it back', async ({
    page,
  }) => {
    await openApp(page);
    const bar = page.getByRole('region', { name: 'Side panel' });
    const rail = page.getByRole('navigation', { name: 'Palettes and tools' });

    await bar.getByRole('button', { name: 'Hide the side panel' }).click();
    await expect(paletteTree(page)).toBeHidden();

    await rail.getByRole('button', { name: 'Show the side panel' }).click();
    await expect(paletteTree(page)).toBeVisible();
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
    await expect.poll(() => storedSetting(page, 'app.paletteBarWidth')).toBe(Number(wider));

    await page.reload();
    await expect(bar).toHaveCSS('width', `${wider}px`);
  });
});

test.describe('laptop, 1280 × 800, hiding the side panel', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('hidden, the side panel gives its room to the rail and the workspace', async ({ page }) => {
    await openApp(page);
    const workspaceSpace = page.locator('#rbs-workspace');
    const rail = page.getByRole('navigation', { name: 'Palettes and tools' });
    const openWidth = (await workspaceSpace.boundingBox())?.width ?? 0;

    await page.keyboard.press('ControlOrMeta+b');
    await expect(paletteTree(page)).toBeHidden();

    // The rail slides in to the window's edge, and the workspace starts where it ends.
    await expect.poll(async () => (await rail.boundingBox())?.x).toBe(0);
    const railWidth = (await rail.boundingBox())?.width;
    await expect.poll(async () => (await workspaceSpace.boundingBox())?.x).toBe(railWidth);
    expect((await workspaceSpace.boundingBox())?.width ?? 0).toBeGreaterThan(openWidth + 100);
  });
});

test.describe('laptop, 1280 × 800, the palette tree’s motion and headings', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('in the narrowest bar every palette row keeps one line and the same height', async ({
    page,
  }) => {
    await openApp(page);
    await page.getByRole('separator', { name: 'Palette bar width' }).focus();
    for (let press = 0; press < 6; press += 1) await page.keyboard.press('ArrowLeft');
    const rows = paletteRows(page);

    const heights = await rows.evaluateAll((elements) => elements.map((row) => row.clientHeight));
    expect(new Set(heights).size).toBe(1);
    await expect(rows.first().locator('.rbs-tree-words')).toHaveCSS('text-overflow', 'ellipsis');
  });

  test('an opened palette’s blocks unfold, and its arrow turns smoothly', async ({ page }) => {
    await openApp(page);
    const boxes = paletteTree(page).getByRole('treeitem', { name: 'Boxes', exact: true });

    await boxes.click();

    const firstBlock = paletteTree(page).getByRole('treeitem', { name: /^set box/ });
    await expect(firstBlock.locator('.rbs-palette-frame')).toHaveCSS(
      'animation-name',
      'rbs-unfold',
    );
    await expect(boxes.locator('.rbs-tree-arrow')).toHaveCSS('transition-property', 'transform');
  });
});

// Without motion, so the rows have their full height before the bar scrolls.
test.describe('laptop, 1280 × 800, still, the palette tree’s headings', () => {
  test.use({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });

  test('a plugin’s heading stays at the top while its palettes scroll under it', async ({
    page,
  }) => {
    await openApp(page);
    const scroll = paletteScroll(page);
    const logic = paletteTree(page).getByRole('treeitem', { name: 'Logic', exact: true });
    const before = (await logic.boundingBox())?.y ?? 0;

    await scroll.evaluate((element) => {
      element.scrollTop = 400;
    });

    const searchBox = await scroll.getByRole('searchbox').boundingBox();
    const after = (await logic.boundingBox())?.y ?? 0;
    expect(after).toBeLessThan(before);
    expect(after).toBeGreaterThan((searchBox?.y ?? 0) + (searchBox?.height ?? 0));
  });
});

test.describe('laptop, 1280 × 800, right to left and the tree button', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('right to left, the edge to drag is on the bar’s left side, next to the workspace', async ({
    page,
  }) => {
    await openApp(page);
    await chooseLanguage(page, 'ar');
    const bar = await page.locator('#rbs-palette-bar').boundingBox();
    const edge = await page.locator('.rbs-palette-resizer').boundingBox();

    expect(Math.abs((edge?.x ?? 0) - (bar?.x ?? 0))).toBeLessThan(2);
  });

  test('one tree button shows every palette’s blocks, then flips to leave only the plugins', async ({
    page,
  }) => {
    await openApp(page);

    await page.getByRole('button', { name: 'Open every palette' }).click();
    await expect(paletteRows(page).and(page.locator('[aria-expanded="false"]'))).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Open every palette' })).toHaveCount(0);

    await page.getByRole('button', { name: 'Close every palette' }).click();
    await expect(paletteTree(page).getByRole('treeitem', { level: 2 })).toHaveCount(0);
  });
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

test.describe('phone, 390 × 844', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('the bottom bar opens the palette drawer and closes it again', async ({ page }) => {
    await openApp(page);
    const button = page.getByRole('navigation', { name: 'Views' }).getByRole('button', {
      name: 'Palettes',
    });

    await button.tap();
    await expect(paletteTree(page)).toBeVisible();
    await button.tap();
    await expect(paletteTree(page)).toBeHidden();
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
test.describe('phone, 390 × 844, scrolling the palette drawer', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('a finger swiping up from a plugin heading scrolls the drawer and leaves it open', async ({
    page,
  }) => {
    await openApp(page);
    await showPalettes(page, true);
    await page.getByRole('button', { name: 'Open every palette' }).tap();
    const heading = paletteTree(page).getByRole('treeitem', { name: 'Turtle', exact: true });
    await heading.scrollIntoViewIfNeeded();
    const scrolledBefore = await drawerScroll(page);

    await swipeUpFrom(page, heading);

    await expect(paletteTree(page)).toBeVisible();
    await expect.poll(() => drawerScroll(page)).toBeGreaterThan(scrolledBefore + 100);
  });

  test('a finger swiping up over a palette block scrolls the drawer and leaves it open', async ({
    page,
  }) => {
    await openApp(page);
    await showPalettes(page, true);

    await swipeUpFrom(page, paletteTree(page).getByRole('treeitem', { level: 3 }).first());

    await expect(paletteTree(page)).toBeVisible();
    await expect.poll(() => drawerScroll(page)).toBeGreaterThan(100);
  });
});
