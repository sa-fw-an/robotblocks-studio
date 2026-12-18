import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp } from './app-page';
import { workspace } from './workspace-page';
import {
  makeBigProject,
  measureDrag,
  openBigProject,
  readFrameTimes,
  slowDownLikeMidLaptop,
  startFrameClock,
} from './big-project';
import type { FrameTimes, StackPlan } from './big-project';

const STACK_GAP = 260;
const GRID_COLUMNS = 25;
const WAIT_SECONDS = 0.25;
const WHEEL_TURNS = 30;
const RUN_WATCH_MS = 2000;
// The goal is 60 frames a second, about 16 ms a frame. The page runs 4 times
// slower beside other tests, so only a clear slowdown fails: 3 frames typical, or 15 for the slowest.
const CLEAR_SLOWDOWN_MS = 50;
const CLEAR_SLOWEST_FRAME_MS = 250;
const CLEAR_SLOW_EDIT_MS = 250;
const CLEAR_SLOW_OPEN_MS = 15000;

// 500 stacks of a Start holding 9 waits, in a grid 25 stacks wide.
const FIVE_HUNDRED_STACKS: StackPlan[] = [...Array(500).keys()].map((stack) => ({
  x: (stack % GRID_COLUMNS) * STACK_GAP,
  y: Math.floor(stack / GRID_COLUMNS) * STACK_GAP * 1.5,
  blocks: 10,
}));

// One Start holding 4,999 waits.
const ONE_LONG_STACK: StackPlan[] = [{ x: 0, y: 0, blocks: 5000 }];

type Measures = Record<string, FrameTimes>;

async function measureWheel(page: Page, isZoom: boolean): Promise<FrameTimes> {
  await startFrameClock(page);
  await page.mouse.move(600, 400);
  if (isZoom) await page.keyboard.down('Control');
  for (let turn = 0; turn < WHEEL_TURNS; turn++) await page.mouse.wheel(0, turn < 15 ? 20 : -20);
  if (isZoom) await page.keyboard.up('Control');
  return readFrameTimes(page);
}

// Opens a wait's picker, types a new time and presses OK. Times OK to the next screen frame, in ms.
async function measureSlotEdit(page: Page): Promise<number> {
  await workspace(page)
    .getByRole('button', { name: /^seconds/ })
    .first()
    .click();
  const picker = page.getByRole('dialog');
  await picker.getByRole('textbox').fill('2');
  return picker.getByRole('button', { name: 'OK' }).evaluate(async (button) => {
    if (!(button instanceof HTMLElement)) throw new Error('OK is not a button');
    const started = performance.now();
    button.click();
    await new Promise((resolve) => requestAnimationFrame(resolve));
    return Math.round(performance.now() - started);
  });
}

async function measureRun(page: Page): Promise<FrameTimes> {
  await page.getByRole('button', { name: 'Play' }).click();
  await startFrameClock(page);
  await page.waitForTimeout(RUN_WATCH_MS);
  const run = await readFrameTimes(page);
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  return run;
}

function report(open: number, edit: number, measures: Measures): void {
  test.info().annotations.push(
    { type: 'open ms', description: `${open}` },
    { type: 'edit a slot ms', description: `${edit}` },
    ...Object.entries(measures).map(([name, times]) => ({
      type: `${name} frame ms (median, 95%)`,
      description: `${times.median}, ${times.slowest95}`,
    })),
  );
  expect(open).toBeLessThan(CLEAR_SLOW_OPEN_MS);
  expect(edit).toBeLessThan(CLEAR_SLOW_EDIT_MS);
  for (const times of Object.values(measures)) {
    expect(times.median).toBeLessThan(CLEAR_SLOWDOWN_MS);
    expect(times.slowest95).toBeLessThan(CLEAR_SLOWEST_FRAME_MS);
  }
}

test.describe('5,000 blocks: scrolling and dragging stay smooth (a goal)', () => {
  test.setTimeout(120_000);

  test('500 stacks of 10 blocks', async ({ page }) => {
    await openApp(page);
    await slowDownLikeMidLaptop(page);
    const title = '500 stacks';
    const open = await openBigProject(
      page,
      title,
      makeBigProject(title, FIVE_HUNDRED_STACKS, WAIT_SECONDS),
    );
    const edit = await measureSlotEdit(page);
    const drag = await measureDrag(page, workspace(page).getByRole('treeitem').first());
    const scroll = await measureWheel(page, false);
    const zoom = await measureWheel(page, true);
    const run = await measureRun(page);
    report(open, edit, { drag, scroll, zoom, run });
  });

  test('one stack of 5,000 blocks', async ({ page }) => {
    await openApp(page);
    await slowDownLikeMidLaptop(page);
    const title = 'One long stack';
    const open = await openBigProject(
      page,
      title,
      makeBigProject(title, ONE_LONG_STACK, WAIT_SECONDS),
    );
    const edit = await measureSlotEdit(page);
    const drag = await measureDrag(page, workspace(page).getByRole('treeitem').nth(5));
    const scroll = await measureWheel(page, false);
    const zoom = await measureWheel(page, true);
    report(open, edit, { drag, scroll, zoom });
  });
});
