import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openApp } from './app-page';
import { inWorkspace, workspaceBlocks } from './workspace-page';
import { paletteBlock, paletteTree } from './palette-page';
import { middleOf, mouseDrag } from './pointer-page';
import { toolsTab } from './tool-page';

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

async function hidePanel(page: Page): Promise<void> {
  await sidePanel(page).getByRole('button', { name: 'Hide the side panel' }).click();
  await expect(paletteTree(page)).toBeHidden();
}

test('the open side panel sits at the window’s edge, then the workspace, with no rail', async ({
  page,
}) => {
  await openApp(page);

  await expect(rail(page)).toBeHidden();
  const panelSides = await sidesOf(sidePanel(page));
  const workspaceSides = await sidesOf(page.locator('#rbs-workspace'));
  expect(panelSides.start).toBe(0);
  expect(workspaceSides.start).toBeGreaterThanOrEqual(panelSides.end);
});

test('hiding the side panel brings the rail in its place, and its first button swaps them back', async ({
  page,
}) => {
  await openApp(page);

  await hidePanel(page);
  await expect(rail(page)).toBeVisible();
  await expect.poll(async () => (await sidesOf(rail(page))).start).toBe(0);

  await rail(page).getByRole('button', { name: 'Show the side panel' }).click();
  await expect(paletteTree(page)).toBeVisible();
  await expect(rail(page)).toBeHidden();
});

test('the rail groups each plugin’s palettes, with Tools and Add at its foot', async ({ page }) => {
  await openApp(page);
  await hidePanel(page);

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

test('pressing a palette in the rail opens the panel with that palette at the top', async ({
  page,
}) => {
  await openApp(page);
  await hidePanel(page);
  const boxes = paletteTree(page).getByRole('treeitem', { name: 'Boxes', exact: true });

  await railPalette(page, 'Boxes').click();

  await expect(boxes).toHaveAttribute('aria-expanded', 'true');
  const scrollTop = (await page.locator('.rbs-palette-scroll').boundingBox())?.y ?? 0;
  await expect
    .poll(async () => ((await boxes.boundingBox())?.y ?? 0) - scrollTop)
    .toBeLessThan(120);
});

test('the Blocks and Tools tabs swap what the side panel shows', async ({ page }) => {
  await openApp(page);

  await toolsTab(page).click();
  await expect(sidePanel(page).getByRole('searchbox', { name: 'Find a tool' })).toBeVisible();
  await expect(toolsTab(page)).toHaveAttribute('aria-pressed', 'true');

  await sidePanel(page).getByRole('button', { name: 'Blocks', exact: true }).click();
  await expect(paletteTree(page)).toBeVisible();
});

test('the focus outline of a rail button stays inside the button', async ({ page }) => {
  await openApp(page);
  await hidePanel(page);
  const tools = rail(page).getByRole('button', { name: 'Tools', exact: true });

  await tools.focus();
  await page.keyboard.press('Tab');

  const add = rail(page).getByRole('button', { name: 'Add', exact: true });
  await expect(add).toBeFocused();
  const outline = await add.evaluate((button) => {
    const style = getComputedStyle(button);
    return Number.parseFloat(style.outlineWidth) + Number.parseFloat(style.outlineOffset);
  });
  expect(outline).toBeLessThanOrEqual(0);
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

test('the view the panel shows is remembered after a reload', async ({ page }) => {
  await openApp(page);

  await sidePanel(page).getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('menuitem', { name: 'More tools' }).click();
  await expect(sidePanel(page).getByRole('heading', { name: 'More tools' })).toBeVisible();
  await page.reload();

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

test('F6 goes from the toolbar to the side panel, then the workspace', async ({ page }) => {
  await openApp(page);
  await page.getByRole('banner').focus();

  await page.keyboard.press('F6');
  await expect(sidePanel(page)).toBeFocused();
  await page.keyboard.press('F6');
  await expect(page.locator('#rbs-workspace')).toBeFocused();
});

test('a block dragged out of the side panel lands in the workspace', async ({ page }) => {
  await openApp(page);
  await paletteTree(page).getByRole('treeitem', { name: 'Action', exact: true }).click();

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

test('the side panel’s tabs show their whole words in the narrowest panel', async ({ page }) => {
  await openApp(page);
  const edge = page.getByRole('separator', { name: 'Palette bar width' });
  await edge.focus();
  for (let press = 0; press < 8; press++) await page.keyboard.press('ArrowLeft');
  await expect(edge).toHaveAttribute('aria-valuenow', '200');

  const words = page.locator('.rbs-side-panel-tabs button > span');
  await expect(words).toHaveText(['Blocks', 'Tools']);
  const isCut = await words.evaluateAll((all) =>
    all.map((one) => one.scrollWidth > one.clientWidth),
  );
  expect(isCut).toEqual([false, false]);
});
