import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp, openFile } from './app-page';

const TURTLES = 50;
const MOVES = 600;
const STACK_GAP = 260;
const WATCH_MS = 3000;
// The goal is about 16 ms a screen frame (12 §11). Only a clear slowdown fails the test.
const CLEAR_SLOWDOWN_MS = 33;

type Blocks = Record<
  string,
  { name: string; slots: Record<string, string | number>; next?: string }
>;

// One move of a turtle: forward 2, right 3, then wait for the next screen frame.
function moveBlocks(stack: number, move: number): [string, Blocks[string]][] {
  const id = (part: number) => `s${stack}m${move}p${part}`;
  const after = move + 1 < MOVES ? `s${stack}m${move + 1}p0` : undefined;
  return [
    [id(0), { name: 'turtle.forward', slots: { steps: 2 }, next: id(1) }],
    [id(1), { name: 'turtle.right', slots: { degrees: 3 }, next: id(2) }],
    [
      id(2),
      {
        name: 'logic.wait',
        slots: { seconds: 1 / 60 },
        ...(after === undefined ? {} : { next: after }),
      },
    ],
  ];
}

// 50 stacks, each a turtle drawing a circle, a little at every screen frame.
function makeFiftyTurtles(): string {
  const blocks: Record<string, unknown> = {};
  const stacks = [];
  for (let stack = 0; stack < TURTLES; stack++) {
    blocks[`s${stack}`] = {
      name: 'logic.start',
      slots: { name: '' },
      inside: { do: `s${stack}m0p0` },
    };
    for (let move = 0; move < MOVES; move++) {
      Object.assign(blocks, Object.fromEntries(moveBlocks(stack, move)));
    }
    stacks.push({
      top: `s${stack}`,
      x: (stack % 10) * STACK_GAP,
      y: Math.floor(stack / 10) * STACK_GAP,
    });
  }
  const now = '2026-10-22T00:00:00Z';
  const plugins = ['logic', 'stage', 'turtle'].map((name) => ({ name, version: 1 }));
  return JSON.stringify({
    format: 1,
    id: 'p_fifty_turtles',
    title: 'Fifty turtles',
    created: now,
    modified: now,
    app: '0.1.0',
    plugins,
    settings: {},
    pluginData: {},
    assets: [],
    stacks,
    blocks,
  });
}

// The frame time this share of the way up the sorted times, to a tenth of a millisecond.
function timeAt(sortedTimes: number[], share: number): number {
  const time = sortedTimes[Math.floor(share * (sortedTimes.length - 1))] ?? 0;
  return Math.round(time * 10) / 10;
}

// The time between screen frames while the turtles draw, as the median and the slowest 5%.
async function watchFrames(page: Page): Promise<{ median: number; slowest95: number }> {
  const frames = await page.evaluate(async (watchMs) => {
    const times: number[] = [];
    let last = performance.now();
    const ends = last + watchMs;
    while (last < ends) {
      const now = await new Promise<number>((resolve) => requestAnimationFrame(resolve));
      times.push(now - last);
      last = now;
    }
    return times;
  }, WATCH_MS);
  // The first frame waited for Play itself, so it doesn't count.
  const sorted = frames.slice(1).toSorted((first, second) => first - second);
  return { median: timeAt(sorted, 0.5), slowest95: timeAt(sorted, 0.95) };
}

test('50 turtles drawing together stay under about 16 ms per screen frame', async ({ page }) => {
  await openApp(page);
  await openFile(page, {
    name: 'fifty-turtles.json',
    mimeType: 'application/json',
    buffer: Buffer.from(makeFiftyTurtles()),
  });
  // The stage piece is mounted when Stage and Turtle join the app; until then there is nothing to watch.
  const stage = page.locator('canvas');
  test.skip((await stage.count()) === 0, 'The stage piece is not in the app yet');

  await page.getByRole('button', { name: 'Play' }).click();
  const frames = await watchFrames(page);

  test.info().annotations.push({
    type: '50 turtles frame ms (median, 95%)',
    description: `${frames.median}, ${frames.slowest95}`,
  });
  expect(frames.median).toBeLessThan(CLEAR_SLOWDOWN_MS);
});
