import type { Locator, Page } from '@playwright/test';
import type { Point } from './pointer-page';

/** How far in and down a Start's mouth begins, from the block's corner. */
export const START_MOUTH = { x: 12, y: 40.5 };

/** The workspace's tree of blocks, in any language. */
export function workspace(page: Page): Locator {
  return page.locator('#rbs-workspace').getByRole('tree');
}

/** The blocks drawn in the workspace, as tree items. */
export function workspaceBlocks(page: Page): Locator {
  return workspace(page).getByRole('treeitem');
}

/** A point in the empty workspace, this far from its top-left corner. */
export async function inWorkspace(page: Page, offset: Point): Promise<Point> {
  const box = await workspace(page).boundingBox();
  if (box === null) throw new Error('The workspace is not on the page');
  return { x: box.x + offset.x, y: box.y + offset.y };
}
