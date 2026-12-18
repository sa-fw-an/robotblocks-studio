import { expect, test } from '@playwright/test';
import { openApp } from './app-page';
import { workspace } from './workspace-page';
import {
  makeBigProject,
  measureDrag,
  openBigProject,
  readFrameTimes,
  startFrameClock,
} from './big-project';

const STACK_GAP = 260;
// The goal is 60 frames a second, about 16 ms a frame. Only a clear slowdown fails the test.
const CLEAR_SLOWDOWN_MS = 33;
const WHEEL_TURNS = 30;

// 100 stacks of a Start holding 9 waits: 1,000 blocks in a 10 × 10 grid.
const THOUSAND_BLOCKS = [...Array(100).keys()].map((stack) => ({
  x: (stack % 10) * STACK_GAP,
  y: Math.floor(stack / 10) * STACK_GAP * 1.5,
  blocks: 10,
}));

test('1,000 blocks: scrolling and dragging stay smooth (a goal)', async ({ page }) => {
  await openApp(page);
  const title = 'A thousand blocks';
  await openBigProject(page, title, makeBigProject(title, THOUSAND_BLOCKS, 1));

  const drag = await measureDrag(page, workspace(page).getByRole('treeitem').first());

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
