import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { closeHome, openApp } from './app-page';
import { inWorkspace, workspaceBlocks } from './workspace-page';
import { paletteBlock, paletteTree } from './palette-page';
import { middleOf, mouseDrag } from './pointer-page';

function rail(page: Page): Locator {
  return page.getByRole('navigation', { name: 'Palettes and tools' });
}

function sidePanel(page: Page): Locator {
  return page.getByRole('region', { name: 'Side panel' });
}

function railPalette(page: Page, name: string): Locator {
  return rail(page).getByRole('button', { name, exact: true });
}

// Where an element starts and ends along the window's width.
async function sidesOf(element: Locator): Promise<{ start: number; end: number }> {
  const box = await element.boundingBox();
  if (box === null) throw new Error('The element is not on the page');
  return { start: box.x, end: box.x + box.width };
}

// A laptop, 1280 × 800, for every test but the phone's.
test.use({ viewport: { width: 1280, height: 800 } });

test('the rail sits at the window’s edge, then the side panel, then the workspace', async ({
  page,
}) => {
  await openApp(page);
  const railSides = await sidesOf(rail(page));
  const panelSides = await sidesOf(sidePanel(page));
  const workspaceSides = await sidesOf(page.locator('#rbs-workspace'));

  expect(railSides.start).toBe(0);
  expect(panelSides.start).toBe(railSides.end);
  expect(workspaceSides.start).toBeGreaterThanOrEqual(panelSides.end);
});

test('the rail groups each plugin’s palettes, with Tools and Add at its foot', async ({ page }) => {
  await openApp(page);

  const logic = rail(page).getByRole('group', { name: 'Logic' });
  await expect(logic.getByRole('button')).toHaveText([
    'Flow',
    'Action',
    'Boxes',
    'Number',
    'Boolean',
    'Extras',
  ]);
  await expect(rail(page).getByRole('button').last()).toHaveText('Add');
});

test('pressing a palette in the rail opens it in the panel, at the top, and marks it', async ({
  page,
}) => {
  await openApp(page);
  const boxes = paletteTree(page).getByRole('treeitem', { name: 'Boxes', exact: true });

  await railPalette(page, 'Boxes').click();

  await expect(boxes).toHaveAttribute('aria-expanded', 'true');
  await expect(railPalette(page, 'Boxes')).toHaveAttribute('aria-current', 'true');
  const scrollTop = (await page.locator('.rbs-palette-scroll').boundingBox())?.y ?? 0;
  expect(((await boxes.boundingBox())?.y ?? 0) - scrollTop).toBeLessThan(120);
});

test('scrolling the panel marks the palette now at its top', async ({ page }) => {
  await openApp(page);
  await page.getByRole('button', { name: 'Open every palette' }).click();

  await page.locator('.rbs-palette-scroll').evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });

  await expect(railPalette(page, 'Flow')).not.toHaveAttribute('aria-current', 'true');
  await expect(rail(page).locator('[aria-current="true"]')).toHaveCount(1);
});

test('Tools shows the tools list; a second press hides the panel, and the rail brings it back', async ({
  page,
}) => {
  await openApp(page);
  const tools = rail(page).getByRole('button', { name: 'Tools', exact: true });

  await tools.click();
  await expect(sidePanel(page).getByRole('heading', { name: 'Tools' })).toBeVisible();
  await expect(tools).toHaveAttribute('aria-pressed', 'true');

  await tools.click();
  await expect(sidePanel(page).getByRole('heading', { name: 'Tools' })).toBeHidden();
  await rail(page).getByRole('button', { name: 'Show the side panel' }).click();
  await expect(sidePanel(page).getByRole('heading', { name: 'Tools' })).toBeVisible();
});

test("the side panel button's tip opens beside it, where the rail can't cut it off", async ({
  page,
}) => {
  await openApp(page);
  const tools = rail(page).getByRole('button', { name: 'Tools', exact: true });
  await tools.click();
  await tools.click();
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

test('the view the panel shows is remembered after a reload', async ({ page }) => {
  await openApp(page);

  await rail(page).getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('menuitem', { name: 'More tools' }).click();
  await expect(sidePanel(page).getByRole('heading', { name: 'More tools' })).toBeVisible();
  await page.reload();
  await closeHome(page);

  await expect(sidePanel(page).getByRole('heading', { name: 'More tools' })).toBeVisible();
  await expect(sidePanel(page).getByRole('switch').first()).toBeVisible();
});

test('a palette in the rail brings a hidden panel back on the blocks', async ({ page }) => {
  await openApp(page);
  await page.keyboard.press('ControlOrMeta+b');
  await expect(paletteTree(page)).toBeHidden();

  await railPalette(page, 'Action').click();

  await expect(paletteTree(page)).toBeVisible();
  await expect(paletteBlock(page, 'start')).toBeVisible();
});

test('F6 goes from the toolbar to the rail, the side panel, then the workspace', async ({
  page,
}) => {
  await openApp(page);
  await page.getByRole('banner').focus();

  await page.keyboard.press('F6');
  await expect(rail(page)).toBeFocused();
  await page.keyboard.press('F6');
  await expect(sidePanel(page)).toBeFocused();
  await page.keyboard.press('F6');
  await expect(page.locator('#rbs-workspace')).toBeFocused();
});

test('a block dragged out of the side panel lands in the workspace', async ({ page }) => {
  await openApp(page);
  await railPalette(page, 'Action').click();

  await mouseDrag(
    page,
    await middleOf(paletteBlock(page, 'start')),
    await inWorkspace(page, { x: 200, y: 160 }),
  );

  await expect(workspaceBlocks(page)).toHaveCount(1);
});

test.describe('phone, 390 × 844', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('a phone has no rail: its blocks stay in the bottom bar’s drawer', async ({ page }) => {
    await openApp(page);

    await expect(rail(page)).toHaveCount(0);
  });
});
