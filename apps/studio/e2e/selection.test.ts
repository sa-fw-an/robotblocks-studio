import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { inWorkspace, workspace, workspaceBlocks } from './workspace-page';
import { paletteBlock } from './palette-page';
import { middleOf, mouseDrag } from './pointer-page';
import type { Point } from './pointer-page';

// A point on a block's own top bar, clear of its slots, where a press reaches the block.
async function onTopBar(block: Locator): Promise<Point> {
  const box = await block.boundingBox();
  if (box === null) throw new Error('The block is not on the page');
  return { x: box.x + 8, y: box.y + 12 };
}

async function shiftClick(page: Page, block: Locator): Promise<void> {
  const point = await onTopBar(block);
  await page.keyboard.down('Shift');
  await page.mouse.click(point.x, point.y);
  await page.keyboard.up('Shift');
}

function repeats(page: Page): Locator {
  return workspace(page).getByRole('treeitem', { name: /^repeat 4,/ });
}

test('select several blocks: they move as one undo step, and Ctrl A then Delete clears the workspace', async ({
  page,
}) => {
  await openApp(page);
  await pickPreset(page, 'Skip');
  for (const offset of [
    { x: 160, y: 300 },
    { x: 160, y: 460 },
  ]) {
    await mouseDrag(
      page,
      await middleOf(paletteBlock(page, 'repeat 4')),
      await inWorkspace(page, offset),
    );
  }
  await expect(repeats(page).last()).toHaveAttribute('aria-level', '1');
  const blockCount = await workspaceBlocks(page).count();
  const undo = page.getByRole('button', { name: 'Undo' });

  await shiftClick(page, repeats(page).first());
  await shiftClick(page, repeats(page).last());
  await expect(repeats(page).first()).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('status').first()).toHaveText('2 blocks selected');

  const before = await repeats(page).last().boundingBox();
  const from = await onTopBar(repeats(page).first());
  await mouseDrag(page, from, { x: from.x + 120, y: from.y });
  const after = await repeats(page).last().boundingBox();
  expect(Math.round((after?.x ?? 0) - (before?.x ?? 0))).toBeGreaterThan(60);
  await undo.click();
  await expect.poll(async () => (await repeats(page).last().boundingBox())?.x).toBe(before?.x);

  await repeats(page).first().focus();
  await page.keyboard.press('ControlOrMeta+a');
  await expect(workspace(page).locator('[aria-selected="true"]')).toHaveCount(blockCount);
  await page.keyboard.press('Delete');
  await expect(workspaceBlocks(page)).toHaveCount(0);
  await undo.click();
  await expect(workspaceBlocks(page)).toHaveCount(blockCount);
});

test('select mode: a box selects blocks, and the bar deletes them as one undo step', async ({
  page,
}) => {
  await openApp(page);
  await mouseDrag(
    page,
    await middleOf(paletteBlock(page, 'repeat 4')),
    await inWorkspace(page, { x: 160, y: 300 }),
  );
  await expect(repeats(page)).toHaveCount(1);
  await page.getByRole('button', { name: 'Select blocks' }).click();
  const hint = page.getByRole('group', { name: 'Tap blocks, or drag a box around them' });
  await expect(hint).toBeVisible();

  const box = await repeats(page).boundingBox();
  if (box === null) throw new Error('The block is not on the page');
  await mouseDrag(page, { x: box.x - 30, y: box.y - 30 }, { x: box.x + 20, y: box.y + 20 });
  const bar = page.getByRole('group', { name: '1 block selected' });
  await bar.getByRole('button', { name: 'Delete' }).click();

  await expect(workspaceBlocks(page)).toHaveCount(0);
  await expect(workspace(page)).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(hint).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(repeats(page)).toHaveCount(1);
});
