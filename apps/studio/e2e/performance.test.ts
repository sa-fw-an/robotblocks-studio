import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { bodyOf, openApp, workspace } from './app-page';

const STACKS = 100;
const BLOCKS_PER_STACK = 10;
const STACK_GAP = 260;
// The goal is 60 frames a second, about 16 ms a frame (08 §15). Only a clear slowdown fails the test.
const CLEAR_SLOWDOWN_MS = 33;
const DRAG_STEPS = 60;
const WHEEL_TURNS = 30;

type Blocks = Record<
  string,
  {
    name: string;
    slots: Record<string, string | number>;
    inside?: Record<string, string>;
    next?: string;
  }
>;

// 100 stacks of a Start holding 9 waits: 1,000 blocks in a 10 × 10 grid.
function makeThousandBlocks(): string {
  const blocks: Blocks = {};
  const stacks = [];
  for (let stack = 0; stack < STACKS; stack++) {
    const ids = [...Array(BLOCKS_PER_STACK).keys()].map((index) => `s${stack}b${index}`);
    ids.forEach((id, index) => {
      const next = index > 0 && index < ids.length - 1 ? ids[index + 1] : undefined;
      blocks[id] =
        index === 0
          ? { name: 'logic.start', slots: { name: '' }, inside: { do: ids[1] ?? '' } }
          : { name: 'logic.wait', slots: { seconds: 1 }, ...(next === undefined ? {} : { next }) };
    });
    stacks.push({
      top: ids[0],
      x: (stack % 10) * STACK_GAP,
      y: Math.floor(stack / 10) * STACK_GAP * 1.5,
    });
  }
  const now = '2026-10-22T00:00:00Z';
  return JSON.stringify({
    format: 1,
    id: 'p_thousand',
    title: 'A thousand blocks',
    created: now,
    modified: now,
    app: '0.1.0',
    plugins: [{ name: 'logic', version: 1 }],
    settings: {},
    pluginData: {},
    assets: [],
    stacks,
    blocks,
  });
}

async function openThousandBlocks(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('menuitem', { name: 'My projects…' }).click();
  await page.getByLabel('Open a file…').setInputFiles({
    name: 'thousand.json',
    mimeType: 'application/json',
    buffer: Buffer.from(makeThousandBlocks()),
  });
  await expect(page.getByRole('dialog', { name: 'My Projects' })).toHaveCount(0);
  await expect(page.getByText('A thousand blocks')).toBeVisible();
}

// Records how long each screen frame takes, from now on.
function startFrameClock(page: Page): Promise<void> {
  return page.evaluate(() => {
    const frames: number[] = [];
    Reflect.set(window, 'frameTimes', frames);
    let last = performance.now();
    const tick = (now: number): void => {
      frames.push(now - last);
      last = now;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

async function readFrameTimes(page: Page): Promise<{ median: number; slowest95: number }> {
  const frames = await page.evaluate(() => {
    const times: unknown = Reflect.get(window, 'frameTimes');
    return Array.isArray(times) ? times.filter((time) => typeof time === 'number') : [];
  });
  const sorted = frames.slice(1).toSorted((first, second) => first - second);
  const at = (share: number): number => sorted[Math.floor(share * (sorted.length - 1))] ?? 0;
  return { median: Math.round(at(0.5) * 10) / 10, slowest95: Math.round(at(0.95) * 10) / 10 };
}

test('1,000 blocks: scrolling and dragging stay smooth (a goal, 08 §15)', async ({ page }) => {
  await openApp(page);
  await openThousandBlocks(page);

  await startFrameClock(page);
  const from = await bodyOf(workspace(page).getByRole('treeitem').first());
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let step = 1; step <= DRAG_STEPS; step++) {
    await page.mouse.move(from.x + step * 5, from.y + step * 3);
  }
  await page.mouse.up();
  const drag = await readFrameTimes(page);

  await startFrameClock(page);
  await page.mouse.move(600, 400);
  for (let turn = 0; turn < WHEEL_TURNS; turn++) await page.mouse.wheel(0, 40);
  const scroll = await readFrameTimes(page);

  test.info().annotations.push(
    { type: 'drag frame ms (median, 95%)', description: `${drag.median}, ${drag.slowest95}` },
    {
      type: 'scroll frame ms (median, 95%)',
      description: `${scroll.median}, ${scroll.slowest95}`,
    },
  );
  expect(drag.median).toBeLessThan(CLEAR_SLOWDOWN_MS);
  expect(scroll.median).toBeLessThan(CLEAR_SLOWDOWN_MS);
});
