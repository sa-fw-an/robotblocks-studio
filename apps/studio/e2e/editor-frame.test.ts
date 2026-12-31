import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openApp } from './app-page';
import { paletteTree } from './palette-page';
import { boxOf } from './pointer-page';

function rail(page: Page): Locator {
  return page.getByRole('navigation', { name: 'Palettes and tools' });
}

function sidePanel(page: Page): Locator {
  return page.getByRole('region', { name: 'Side panel' });
}

// The palettes scroll under the panel's header row, which stays.
function paletteScroll(page: Page): Locator {
  return page.locator('#rbs-palette-bar .rbs-palette-scroll');
}

// Where an element starts and ends along the window's width.
async function sidesOf(element: Locator): Promise<{ start: number; end: number }> {
  const box = await boxOf(element);
  return { start: box.x, end: box.x + box.width };
}

test.use({ viewport: { width: 1280, height: 800 } });

async function hidePanel(page: Page): Promise<void> {
  await sidePanel(page).getByRole('button', { name: 'Hide the side panel' }).click();
  await expect(paletteTree(page)).toBeHidden();
}

test('hiding the side panel gives its room to the rail and the workspace, and the rail opens it again', async ({
  page,
}) => {
  await openApp(page);
  await expect(rail(page)).toBeHidden();
  const panel = await sidesOf(sidePanel(page));
  const wide = page.locator('#rbs-workspace');
  expect(panel.start).toBe(0);
  expect((await sidesOf(wide)).start).toBeGreaterThanOrEqual(panel.end);
  await hidePanel(page);
  // The rail slides in to the window's edge, and the workspace starts where it ends.
  await expect.poll(async () => (await sidesOf(rail(page))).start).toBe(0);
  const railEnd = (await sidesOf(rail(page))).end;
  await expect.poll(async () => (await sidesOf(wide)).start).toBe(railEnd);
  expect(railEnd).toBeLessThan(panel.end - 100);
  await rail(page).getByRole('button', { name: 'Boxes', exact: true }).click();
  await expect(rail(page)).toBeHidden();
  const boxes = paletteTree(page).getByRole('treeitem', { name: 'Boxes', exact: true });
  await expect(boxes).toHaveAttribute('aria-expanded', 'true');
  // The palette asked for is scrolled up to the top of the panel.
  await expect
    .poll(async () => (await boxOf(boxes)).y - (await boxOf(paletteScroll(page))).y)
    .toBeLessThan(120);
});

test("the side panel button's tip opens beside it, where the rail can't cut it off", async ({
  page,
}) => {
  await openApp(page);
  await hidePanel(page);
  const show = rail(page).getByRole('button', { name: 'Show the side panel' });

  await show.hover();

  // A tip is drawn by ::after, so its place is read from its style: its left edge, from the button's.
  const tipLeft = await show.evaluate((button) =>
    Number.parseFloat(getComputedStyle(button, '::after').left),
  );
  const buttonWidth = await show.evaluate((button) => button.getBoundingClientRect().width);
  expect(tipLeft).toBeGreaterThanOrEqual(buttonWidth);
  await expect(rail(page)).not.toHaveCSS('overflow', 'hidden');
});
