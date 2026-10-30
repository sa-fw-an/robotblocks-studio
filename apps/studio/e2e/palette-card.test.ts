import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { middleOf, mouseDrag, openApp, paletteTree } from './app-page';

test.use({ viewport: { width: 1280, height: 800 } });

async function popOutPalettes(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Pop out the palettes' }).click();
  await expect(page.locator('#rbs-workspace #rbs-palette-bar')).toBeVisible();
}

// Where an element's left and right edges are on the page.
async function edgesOf(element: Locator): Promise<{ left: number; right: number }> {
  const box = await element.boundingBox();
  const left = box?.x ?? 0;
  return { left, right: left + (box?.width ?? 0) };
}

test('a block drags out of the floating palette bar onto the workspace', async ({ page }) => {
  await openApp(page);
  await popOutPalettes(page);
  // The floating palettes sit inside the workspace after its blocks, so the blocks are the first tree.
  const blocks = page.locator('#rbs-workspace').getByRole('tree').first().getByRole('treeitem');
  const before = await blocks.count();
  const repeat = paletteTree(page).getByRole('treeitem', { name: 'repeat 4', exact: true });
  const middle = await middleOf(page.locator('#rbs-workspace'));

  await mouseDrag(page, await middleOf(repeat), { x: middle.x, y: middle.y + 100 });

  await expect(blocks).toHaveCount(before + 1);
});

test('dragging the floating palette bar’s header moves it, and it stays inside the workspace', async ({
  page,
}) => {
  await openApp(page);
  await popOutPalettes(page);
  const card = page.locator('#rbs-palette-bar');
  const title = card.getByRole('heading', { name: 'Palettes' });
  const from = await middleOf(title);

  await mouseDrag(page, from, { x: from.x + 120, y: from.y + 40 });
  expect((await edgesOf(card)).left).toBeGreaterThan(100);

  await mouseDrag(page, await middleOf(title), { x: 2000, y: from.y });
  const workspaceRight = (await edgesOf(page.locator('#rbs-workspace'))).right;
  expect((await edgesOf(card)).right).toBeLessThanOrEqual(workspaceRight + 1);
});
