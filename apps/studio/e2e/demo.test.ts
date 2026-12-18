import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openApp } from './app-page';
import { inWorkspace, workspace } from './workspace-page';
import { choosePalette, paletteBlock } from './palette-page';
import type { Point } from './pointer-page';

test.use({ viewport: { width: 1024, height: 768 }, hasTouch: true });

// Where a press grabs a palette block, from its top-left corner.
const GRAB = { x: 10, y: 10 };
// A Start's mouth and a holder's mouth start this far in and down from the block's corner.
const START_MOUTH = { x: 12, y: 40.5 };
const HOLDER_MOUTH = { x: 12, y: 32 };

async function cornerOf(block: Locator): Promise<Point> {
  const box = await block.boundingBox();
  if (box === null) throw new Error('The block is not on the page');
  return { x: box.x, y: box.y };
}

// Drags a palette block so its top-left corner lands on `corner`, close enough to snap there.
// The palette scrolls first: with music and drawing on, its blocks start below a 768 px screen.
async function dragBlock(page: Page, name: string, corner: Point): Promise<void> {
  // The drawn block, not its row in the tree, which is indented.
  const picture = paletteBlock(page, name).locator('.rbs-palette-frame');
  await picture.scrollIntoViewIfNeeded();
  const from = await cornerOf(picture);
  await page.mouse.move(from.x + GRAB.x, from.y + GRAB.y);
  await page.mouse.down();
  await page.mouse.move(corner.x + GRAB.x, corner.y + GRAB.y, { steps: 10 });
  await page.mouse.up();
}

function block(page: Page, name: RegExp): Locator {
  return workspace(page).getByRole('treeitem', { name });
}

// Drops a palette block just under a block in the workspace.
async function dragUnder(page: Page, name: string, above: Locator): Promise<void> {
  const box = await above.boundingBox();
  if (box === null) throw new Error('The block is not on the page');
  await dragBlock(page, name, { x: box.x, y: box.y + box.height });
}

// start → [set box 0, repeat 4 → [change box 1, wait 1]]
async function buildCountingStack(page: Page, at: Point, nth: number): Promise<void> {
  await choosePalette(page, 'Action');
  await dragBlock(page, 'start', at);
  await choosePalette(page, 'Boxes');
  const startCorner = await cornerOf(block(page, /^start,/).nth(nth));
  await dragBlock(page, 'set box 0', {
    x: startCorner.x + START_MOUTH.x,
    y: startCorner.y + START_MOUTH.y,
  });
  const set = block(page, /^set box 0,/).nth(nth);
  await expect(set).toHaveAttribute('aria-level', '2');
  await choosePalette(page, 'Flow');
  await dragUnder(page, 'repeat 4', set);
  const repeat = block(page, /^repeat 4,/).nth(nth);
  await expect(repeat).toHaveAttribute('aria-level', '2');
  await choosePalette(page, 'Boxes');
  const repeatCorner = await cornerOf(repeat);
  await dragBlock(page, 'change box 1', {
    x: repeatCorner.x + HOLDER_MOUTH.x,
    y: repeatCorner.y + HOLDER_MOUTH.y,
  });
  const change = block(page, /^change box 1,/).nth(nth);
  await expect(change).toHaveAttribute('aria-level', '3');
  await choosePalette(page, 'Extras');
  await dragUnder(page, 'wait 1', change);
  await expect(block(page, /^wait 1,/).nth(nth)).toHaveAttribute('aria-level', '3');
}

test('the demo: drag two counting stacks, edit a value with the number pad, run, see highlights', async ({
  page,
}) => {
  await openApp(page);
  await buildCountingStack(page, await inWorkspace(page, { x: 40, y: 40 }), 0);
  await buildCountingStack(page, await inWorkspace(page, { x: 360, y: 40 }), 1);

  const times = workspace(page).getByRole('button', { name: 'times: 4' }).first();
  await times.tap();
  const pad = page.getByRole('dialog', { name: 'times' });
  await pad.getByRole('button', { name: '1', exact: true }).tap();
  await pad.getByRole('button', { name: '0', exact: true }).tap();
  await pad.getByRole('button', { name: 'OK' }).tap();
  await expect(workspace(page).getByRole('button', { name: 'times: 10' })).toBeVisible();

  await page.getByRole('button', { name: 'Play' }).tap();

  await expect(page.locator('.rbs-outline path[style*="drop-shadow"]').first()).toBeAttached();
  await expect(page.getByRole('contentinfo', { name: 'Status' })).toContainText('Running');
  await expect(workspace(page).locator('.rbs-failure')).toHaveCount(0);
});
