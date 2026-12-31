import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { inWorkspace, workspace, workspaceBlocks } from './workspace-page';
import { choosePalette, paletteBlock } from './palette-page';
import { bodyOf, boxOf, middleOf } from './pointer-page';
import { openPalettes } from './phone-page';
import { TABLET, fingerDrag, fingerTap, fingerTapAt } from './touch-page';

// Where a block dropped under a start block's top lands in its mouth.
const INTO_MOUTH = { x: 24, y: 44 };
// Longer than a long press, which is 500 ms.
const HOLD_MS = 700;
// How far the forward block's top is panned past the workspace's top edge.
const PAST_TOP_EDGE = 4;

function block(page: Page, name: RegExp): Locator {
  return workspace(page).getByRole('treeitem', { name });
}

// "start, forward 100": each block is dragged sideways out of the drawer, which slides away.
async function buildProgram(page: Page): Promise<void> {
  await openPalettes(page);
  await choosePalette(page, 'Action');
  const from = await middleOf(paletteBlock(page, 'start'));
  await fingerDrag(page, from, await inWorkspace(page, { x: 200, y: 160 }));
  await expect(workspaceBlocks(page)).toHaveCount(1);
  await openPalettes(page);
  await choosePalette(page, 'Graphics');
  const start = await bodyOf(block(page, /^start/));
  // Held at the drawn block, not its indented row, so the block's corner lands where the start block's is.
  const forward = await bodyOf(paletteBlock(page, 'forward 100').locator('.rbs-palette-frame'));
  await fingerDrag(page, forward, { x: start.x + INTO_MOUTH.x, y: start.y + INTO_MOUTH.y });
  // Inside the start block's mouth, it is one level deeper in the blocks tree.
  await expect(block(page, /^forward/)).toHaveAttribute('aria-level', '2');
}

test.beforeEach(async ({ page }) => {
  await openApp(page);
  await pickPreset(page, 'Studio');
});

test('on a phone a finger drags blocks out, snaps them, edits a value, moves and deletes them', async ({
  page,
}) => {
  await buildProgram(page);
  await fingerTap(page, workspace(page).getByRole('button', { name: 'steps: 100' }));
  const sheet = page.getByRole('dialog');
  await sheet.getByRole('textbox').fill('200');
  await fingerTap(page, sheet.getByRole('button', { name: 'OK' }));
  await expect(workspace(page).getByRole('button', { name: 'steps: 200' })).toBeVisible();
  const from = await bodyOf(block(page, /^start/));
  await fingerDrag(page, from, { x: from.x - 60, y: from.y + 150 });
  const moved = await bodyOf(block(page, /^start/));
  expect(Math.round(moved.x - from.x)).toBe(-60);
  expect(Math.round(moved.y - from.y)).toBe(150);
  const body = await bodyOf(block(page, /^forward/));
  await fingerDrag(page, body, body, { atStart: HOLD_MS, atEnd: 0 });
  await fingerTap(page, page.getByRole('menuitem', { name: 'Delete' }));
  await expect(workspaceBlocks(page)).toHaveCount(1);
  const trash = await middleOf(page.getByRole('button', { name: 'Trash' }));
  await fingerDrag(page, moved, trash);
  await expect(workspaceBlocks(page)).toHaveCount(0);
});

test('a block held still in the palette, then dragged down, lands in the workspace', async ({
  page,
}) => {
  await openPalettes(page);
  await choosePalette(page, 'Action');
  const from = await middleOf(paletteBlock(page, 'start'));
  const to = { x: from.x + 20, y: from.y + 200 };
  await fingerDrag(page, from, to, { atStart: HOLD_MS, atEnd: 0 });
  await expect(workspaceBlocks(page)).toHaveCount(1);
});

test.describe('on a tablet, where the palette stays open', () => {
  test.use({ viewport: TABLET });

  test('a block dragged back onto the palette is deleted', async ({ page }) => {
    await choosePalette(page, 'Action');
    const palette = await middleOf(paletteBlock(page, 'start'));
    await fingerDrag(page, palette, await inWorkspace(page, { x: 120, y: 200 }));
    await expect(workspaceBlocks(page)).toHaveCount(1);

    await fingerDrag(page, await bodyOf(block(page, /^start/)), palette);

    await expect(workspaceBlocks(page)).toHaveCount(0);
  });
});

// Where the box is once it has stopped moving: a pan shows on the next screen frame, and a tap
// at a place, unlike a tap on a locator, doesn't wait for that.
async function settledBox(page: Page, target: Locator) {
  let before = await boxOf(target);
  for (;;) {
    await page.evaluate(() => new Promise(requestAnimationFrame));
    const now = await boxOf(target);
    if (now.x === before.x && now.y === before.y) return now;
    before = now;
  }
}

test('a finger pans the view, and a value box cut by the top edge still opens its picker', async ({
  page,
}) => {
  await buildProgram(page);
  const area = await boxOf(workspace(page));
  const from = { x: area.x + 20, y: area.y + area.height * 0.75 };
  const upBy = (await boxOf(block(page, /^forward/))).y - area.y + PAST_TOP_EDGE;
  await fingerDrag(page, from, { x: from.x, y: from.y - upBy });
  await expect.poll(async () => (await boxOf(block(page, /^forward/))).y).toBeLessThan(area.y);
  // Only the lower half of the value box is on screen, so a finger taps there.
  const steps = workspace(page).getByRole('button', { name: 'steps: 100' });
  const box = await settledBox(page, steps);
  await fingerTapAt(page, { x: box.x + box.width / 2, y: box.y + (box.height * 3) / 4 });
  await expect(page.getByRole('dialog')).toBeVisible();
});
