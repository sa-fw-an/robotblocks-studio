import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { inWorkspace, workspace, workspaceBlocks } from './workspace-page';
import { choosePalette, paletteBlock } from './palette-page';
import { bodyOf, middleOf } from './pointer-page';
import { openPalettes } from './phone-page';
import { TABLET, fingerDrag, fingerTap } from './touch-page';

// Where a block dropped under a start block's top lands in its mouth.
const INTO_MOUTH = { x: 24, y: 44 };
// Longer than a long press, which is 500 ms.
const HOLD_MS = 700;
// Long enough near an edge for the view to pan for many screen frames.
const AT_EDGE_MS = 500;
// How far from the workspace's right edge the finger stops, inside its 40 px auto-scroll band.
const NEAR_EDGE = 10;

// A start block, dragged sideways out of the drawer, which slides away.
async function dragOutStart(page: Page): Promise<void> {
  await openPalettes(page);
  await choosePalette(page, 'Action');
  const from = await middleOf(paletteBlock(page, 'start'));
  await fingerDrag(page, from, await inWorkspace(page, { x: 300, y: 160 }));
  await expect(workspaceBlocks(page)).toHaveCount(1);
}

function startBlock(page: Page) {
  return workspace(page).getByRole('treeitem', { name: /^start/ });
}

test.beforeEach(async ({ page }) => {
  await openApp(page);
  await pickPreset(page, 'Studio');
});

test.describe('on a phone, a block from the palette', () => {
  test('a block dragged sideways out of the palette lands in the workspace', async ({ page }) => {
    await dragOutStart(page);
  });

  test('a block held still in the palette, then dragged down, lands in the workspace', async ({
    page,
  }) => {
    await openPalettes(page);
    await choosePalette(page, 'Action');
    const from = await middleOf(paletteBlock(page, 'start'));

    await fingerDrag(
      page,
      from,
      { x: from.x + 20, y: from.y + 200 },
      { atStart: HOLD_MS, atEnd: 0 },
    );

    await expect(workspaceBlocks(page)).toHaveCount(1);
  });

  test('a block dropped under a start block snaps into its mouth', async ({ page }) => {
    await dragOutStart(page);
    await openPalettes(page);
    await choosePalette(page, 'Graphics');
    const start = await bodyOf(startBlock(page));
    // Held at the drawn block, not its indented row, so the block's corner lands where the start block's is.
    const forward = await bodyOf(paletteBlock(page, 'forward 100').locator('.rbs-palette-frame'));

    await fingerDrag(page, forward, { x: start.x + INTO_MOUTH.x, y: start.y + INTO_MOUTH.y });

    await expect(workspaceBlocks(page)).toHaveCount(2);
    // Inside the start block's mouth, it is one level deeper in the blocks tree.
    const forwardBlock = workspace(page).getByRole('treeitem', { name: /^forward/ });
    await expect(forwardBlock).toHaveAttribute('aria-level', '2');
  });
});

test.describe('on a phone, a block in the workspace', () => {
  test('moves where the finger takes it', async ({ page }) => {
    await dragOutStart(page);
    const from = await bodyOf(startBlock(page));

    await fingerDrag(page, from, { x: from.x - 100, y: from.y + 200 });

    const moved = await bodyOf(startBlock(page));
    expect({ x: Math.round(moved.x - from.x), y: Math.round(moved.y - from.y) }).toEqual({
      x: -100,
      y: 200,
    });
  });

  test('a block dragged onto the trash button is deleted', async ({ page }) => {
    await dragOutStart(page);
    const trash = await middleOf(page.getByRole('button', { name: 'Trash' }));

    await fingerDrag(page, await bodyOf(startBlock(page)), trash);

    await expect(workspaceBlocks(page)).toHaveCount(0);
  });

  test('a finger held on a block opens its menu', async ({ page }) => {
    await dragOutStart(page);
    const body = await bodyOf(startBlock(page));

    await fingerDrag(page, body, body, { atStart: HOLD_MS, atEnd: 0 });

    await expect(page.getByRole('menu')).toBeVisible();
    await fingerTap(page, page.getByRole('menuitem', { name: 'Delete' }));
    await expect(workspaceBlocks(page)).toHaveCount(0);
  });

  test('a tap on a value box opens its picker, and a tap on a choice sets it', async ({ page }) => {
    await openPalettes(page);
    await choosePalette(page, 'Graphics');
    const from = await bodyOf(paletteBlock(page, 'forward 100'));
    await fingerDrag(page, from, await inWorkspace(page, { x: 200, y: 200 }));

    await fingerTap(page, workspace(page).getByRole('button', { name: 'steps: 100' }));
    const sheet = page.getByRole('dialog');
    await sheet.getByRole('textbox').fill('200');
    await fingerTap(page, sheet.getByRole('button', { name: 'OK' }));

    await expect(workspace(page).getByRole('button', { name: 'steps: 200' })).toBeVisible();
  });
});

test.describe('on a tablet, where the palette stays open', () => {
  test.use({ viewport: TABLET });

  test('a block dragged back onto the palette is deleted', async ({ page }) => {
    await choosePalette(page, 'Action');
    await fingerDrag(
      page,
      await middleOf(paletteBlock(page, 'start')),
      await inWorkspace(page, { x: 120, y: 200 }),
    );
    await expect(workspaceBlocks(page)).toHaveCount(1);

    await fingerDrag(
      page,
      await bodyOf(startBlock(page)),
      await middleOf(paletteBlock(page, 'start')),
    );

    await expect(workspaceBlocks(page)).toHaveCount(0);
  });
});

test.describe('on a phone, a block dragged near an edge', () => {
  test('held near the right edge, it pans the view that way', async ({ page }) => {
    await dragOutStart(page);
    const world = page.locator('.rbs-world');
    const before = await world.getAttribute('style');
    const area = await workspace(page).boundingBox();
    if (area === null) throw new Error('The workspace is not on the page');
    const edge = { x: area.x + area.width - NEAR_EDGE, y: area.y + area.height / 2 };

    await fingerDrag(page, await bodyOf(startBlock(page)), edge, { atStart: 0, atEnd: AT_EDGE_MS });

    expect(await world.getAttribute('style')).not.toBe(before);
  });
});
