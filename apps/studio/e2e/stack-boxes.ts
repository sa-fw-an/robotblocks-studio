import type { Page } from '@playwright/test';

/** A box on the page, in page pixels. */
type Box = { x: number; y: number; width: number; height: number };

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
export async function readStageBox(page: Page): Promise<Box> {
  const stage = await page.locator('#rbs-stage').boundingBox();
  if (stage === null) throw new Error('The stage window is not shown');
  return stage;
}
