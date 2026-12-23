import type { CDPSession, Locator, Page } from '@playwright/test';

/** A point on the page, in CSS pixels. */
export type Point = { x: number; y: number };

/** A box on the page, in CSS pixels. */
export type Box = Point & { width: number; height: number };

/** Where an element is on the page. */
export async function boxOf(element: Locator): Promise<Box> {
  const box = await element.boundingBox();
  if (box === null) throw new Error('The element is not on the page');
  return box;
}

/** The middle of an element on the page, after scrolling it into view. */
export async function middleOf(element: Locator): Promise<Point> {
  await element.scrollIntoViewIfNeeded();
  const box = await boxOf(element);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** A point on a block's body near its top-left, where a press grabs the block, not a slot. */
export async function bodyOf(block: Locator): Promise<Point> {
  const box = await boxOf(block);
  return { x: box.x + 30, y: box.y + 16 };
}

/** Drags with the mouse in small steps, as a hand would. */
export async function mouseDrag(page: Page, from: Point, to: Point): Promise<void> {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 8 });
  await page.mouse.up();
}

/** Drags with one finger in small steps. Playwright's touchscreen only taps, so this sends raw touches. */
export async function touchDrag(touches: CDPSession, from: Point, to: Point): Promise<void> {
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: Point[]) =>
    touches.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  await touch('touchStart', [from]);
  // The finger first moves sideways, so the palette's own up-and-down scrolling doesn't take it.
  await touch('touchMove', [{ x: from.x + 20, y: from.y }]);
  for (let step = 1; step <= 8; step++) {
    const x = from.x + ((to.x - from.x) * step) / 8;
    await touch('touchMove', [{ x, y: from.y + ((to.y - from.y) * step) / 8 }]);
  }
  await touch('touchEnd', []);
}

/** Swipes one finger straight from one point to another in small steps, as a hand scrolling a list does. */
export async function touchSwipe(touches: CDPSession, from: Point, to: Point): Promise<void> {
  await touches.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
  for (let step = 1; step <= 12; step++) {
    const point = {
      x: from.x + ((to.x - from.x) * step) / 12,
      y: from.y + ((to.y - from.y) * step) / 12,
    };
    await touches.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point] });
  }
  await touches.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
