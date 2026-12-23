import { expect, test } from '@playwright/test';
import { openApp } from './app-page';
import { openBigProject, readFrameTimes, startFrameClock } from './big-project';
import { countDrawnPixels } from './stage-page';

const TITLE = 'Fifty turtles';
const TURTLES = 50;
// 50 turtles of 300 moves is 45,050 blocks, under the 50,000 a project may hold, and runs 5 seconds.
const MOVES = 300;
const STACK_GAP = 260;
const WATCH_MS = 3000;
// The goal is about 16 ms a screen frame. Only a clear slowdown fails the test.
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
    title: TITLE,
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

test('50 turtles drawing together stay under about 16 ms per screen frame', async ({ page }) => {
  await openApp(page);
  await openBigProject(page, TITLE, makeFiftyTurtles());
  await expect(page.getByRole('img', { name: 'The stage picture' })).toBeVisible();

  await page.getByRole('button', { name: 'Play' }).click();
  await startFrameClock(page);
  await page.waitForTimeout(WATCH_MS);
  const frames = await readFrameTimes(page);

  test.info().annotations.push({
    type: '50 turtles frame ms (median, 95%)',
    description: `${frames.median}, ${frames.slowest95}`,
  });
  expect(await countDrawnPixels(page)).toBeGreaterThan(0);
  expect(frames.median).toBeLessThan(CLEAR_SLOWDOWN_MS);
});
