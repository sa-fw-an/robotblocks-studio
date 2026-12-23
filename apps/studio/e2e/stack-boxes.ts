import type { Page } from '@playwright/test';
import { boxOf } from './pointer-page';
import type { Box } from './pointer-page';

/** Whether two boxes share some room; boxes that only touch at an edge don't. */
export function overlaps(first: Box, second: Box): boolean {
  const across =
    Math.min(first.x + first.width, second.x + second.width) - Math.max(first.x, second.x);
  const down =
    Math.min(first.y + first.height, second.y + second.height) - Math.max(first.y, second.y);
  return across > 0 && down > 0;
}

/** Each stack's box on the page, around the blocks drawn in it. Blocks far off screen are not drawn. */
export function readStackBoxes(page: Page): Promise<Box[]> {
  return page.locator('.rbs-stack').evaluateAll((stacks) =>
    stacks.flatMap((stack) => {
      const rects = [...stack.querySelectorAll('.rbs-block')].map((block) =>
        block.getBoundingClientRect(),
      );
      if (rects.length === 0) return [];
      const left = Math.min(...rects.map((rect) => rect.left));
      const top = Math.min(...rects.map((rect) => rect.top));
      const right = Math.max(...rects.map((rect) => rect.right));
      const bottom = Math.max(...rects.map((rect) => rect.bottom));
      return [{ x: left, y: top, width: right - left, height: bottom - top }];
    }),
  );
}

/** The stage window's box on the page. */
export function readStageBox(page: Page): Promise<Box> {
  return boxOf(page.locator('#rbs-stage'));
}
