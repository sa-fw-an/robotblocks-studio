import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openApp } from './app-page';
import { inWorkspace, workspace } from './workspace-page';
import { paletteBlock } from './palette-page';
import { mouseDrag } from './pointer-page';
import type { Point } from './pointer-page';

// A drop lands this far from its spot, well inside the snap distance.
const NEAR_SPOT = 12;
// Long enough to see a whole glide, which takes about 140 ms.
const WATCH_MILLISECONDS = 400;
const TOLERANCE_PX = 0.01;

type Rect = { x: number; y: number; width: number; height: number };

async function rectOf(element: Locator): Promise<Rect> {
  const box = await element.boundingBox();
  if (box === null) throw new Error('The block is not on the page');
  return box;
}

function block(page: Page, id: string): Locator {
  return workspace(page).locator(`[data-block="${id}"]`);
}

async function blockIds(page: Page): Promise<string[]> {
  return workspace(page)
    .locator('[data-block]')
    .evaluateAll((found) => found.map((element) => element.getAttribute('data-block') ?? ''));
}

// Drags a new `repeat 4` from the palette so its top-left corner comes to `corner`.
async function dragNewRepeatTo(page: Page, corner: Point): Promise<string> {
  const drawn = paletteBlock(page, 'repeat 4').locator('.rbs-block').first();
  const from = await rectOf(drawn);
  const before = await blockIds(page);
  await mouseDrag(page, { x: from.x + 20, y: from.y + 10 }, { x: corner.x + 20, y: corner.y + 10 });
  await expect.poll(async () => (await blockIds(page)).length).toBe(before.length + 1);
  return (await blockIds(page)).find((id) => !before.includes(id)) ?? '';
}

type Frame = { top: number; left: number; shiftX: number; shiftY: number };

/** What watchFrames keeps on the page's window: each frame seen, and whether the watch is over. */
type WatchedWindow = { frameWatch: { frames: Frame[]; isDone: boolean } };

// Every frame for a while, the block's place on the page and the move its glide adds to it.
function watchFrames(page: Page, id: string): Promise<void> {
  return page.evaluate(
    ({ id, milliseconds }) => {
      const watch: WatchedWindow['frameWatch'] = { frames: [], isDone: false };
      Object.assign(window, { frameWatch: watch });
      const start = performance.now();
      const look = () => {
        const element = document.querySelector<HTMLElement>(`[data-block="${id}"]`);
        if (element !== null) {
          const rect = element.getBoundingClientRect();
          const shift = new DOMMatrixReadOnly(getComputedStyle(element).transform);
          watch.frames.push({
            top: rect.top,
            left: rect.left,
            shiftX: shift.m41,
            shiftY: shift.m42,
          });
        }
        if (performance.now() - start < milliseconds) requestAnimationFrame(look);
        else watch.isDone = true;
      };
      requestAnimationFrame(look);
    },
    { id, milliseconds: WATCH_MILLISECONDS },
  );
}

// The window is the page's own, so it is read as what watchFrames put there.
async function readFrames(page: Page): Promise<Frame[]> {
  await page.waitForFunction(() => (window as unknown as WatchedWindow).frameWatch.isDone);
  return page.evaluate(() => (window as unknown as WatchedWindow).frameWatch.frames);
}

// Where the last glide starts: the last frame whose shift grew. A drag can pass several spots,
// so a block may glide more than once; each glide starts with a jump in its shift.
function lastGlideStart(shifts: number[]): number {
  let start = 0;
  for (const [index, shift] of shifts.entries()) {
    if (Math.abs(shift) > Math.abs(shifts[index - 1] ?? 0)) start = index;
  }
  return start;
}

// No overshoot: once the last glide starts, the shift only ever shrinks toward 0 and never crosses it.
function expectSettlesWithoutOvershoot(allShifts: number[]): void {
  const shifts = allShifts.slice(lastGlideStart(allShifts));
  const sign = Math.sign(shifts[0] ?? 0);
  for (const [index, shift] of shifts.entries()) {
    expect(shift * sign).toBeGreaterThanOrEqual(-TOLERANCE_PX);
    if (index > 0) expect(Math.abs(shift)).toBeLessThanOrEqual(Math.abs(shifts[index - 1] ?? 0));
  }
  expect(shifts.at(-1)).toBe(0);
}

async function placeTwoRepeats(page: Page): Promise<{ first: string; second: string }> {
  const first = await dragNewRepeatTo(page, await inWorkspace(page, { x: 120, y: 80 }));
  const second = await dragNewRepeatTo(page, await inWorkspace(page, { x: 120, y: 360 }));
  return { first, second };
}

// Drags the second block from its body until its corner is `NEAR_SPOT` px away from under the first.
async function dragUnder(page: Page, moved: Locator, under: Locator): Promise<void> {
  const from = await rectOf(moved);
  const target = await rectOf(under);
  await page.mouse.move(from.x + 20, from.y + 10);
  await page.mouse.down();
  const corner = { x: target.x + NEAR_SPOT, y: target.y + target.height + NEAR_SPOT };
  await page.mouse.move(corner.x + 20, corner.y + 10, { steps: 10 });
}

test('a dropped block glides into its exact spot, with no overshoot and no shaking neighbour', async ({
  page,
}) => {
  await openApp(page);
  const { first, second } = await placeTwoRepeats(page);
  await dragUnder(page, block(page, second), block(page, first));
  const firstBefore = await rectOf(block(page, first));

  await watchFrames(page, second);
  await page.mouse.up();
  const frames = await readFrames(page);

  expect(frames.some((frame) => frame.shiftY !== 0)).toBe(true);
  expectSettlesWithoutOvershoot(frames.map((frame) => frame.shiftX));
  expectSettlesWithoutOvershoot(frames.map((frame) => frame.shiftY));
  const settled = await rectOf(block(page, second));
  expect(Math.abs(settled.x - firstBefore.x)).toBeLessThan(TOLERANCE_PX);
  expect(Math.abs(settled.y - (firstBefore.y + firstBefore.height))).toBeLessThan(TOLERANCE_PX);
  expect(await rectOf(block(page, first))).toEqual(firstBefore);
});

test('the blocks below a spot ease aside while dragging, and stay still on the drop', async ({
  page,
}) => {
  await openApp(page);
  const { first, second } = await placeTwoRepeats(page);
  await dragUnder(page, block(page, second), block(page, first));
  await page.mouse.up();
  const third = await dragNewRepeatTo(page, await inWorkspace(page, { x: 120, y: 360 }));
  await watchFrames(page, second);
  await dragUnder(page, block(page, third), block(page, first));
  const making = await readFrames(page);

  expectSettlesWithoutOvershoot(making.map((frame) => frame.shiftY));
  expect(making.at(-1)?.top).toBeGreaterThan(making[0]?.top ?? Infinity);
  const roomMade = await rectOf(block(page, second));
  await watchFrames(page, second);
  await page.mouse.up();
  const dropped = await readFrames(page);

  expect(new Set(dropped.map((frame) => frame.top))).toEqual(new Set([roomMade.y]));
});

test('with reduced motion a dropped block is in its spot at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openApp(page);
  const { first, second } = await placeTwoRepeats(page);
  await dragUnder(page, block(page, second), block(page, first));

  await page.mouse.up();

  const animations = await block(page, second).evaluate(
    (element) => element.getAnimations().length,
  );
  expect(animations).toBe(0);
  const firstRect = await rectOf(block(page, first));
  expect((await rectOf(block(page, second))).y).toBe(firstRect.y + firstRect.height);
});
