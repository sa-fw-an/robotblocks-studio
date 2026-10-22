import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp, openFile } from './app-page';
import {
  countDrawnPixels,
  openTestProject,
  spriteHeightShare,
  waitForRunToEnd,
} from './stage-page';

const RUN_TIMEOUT_MS = 10_000;
// Slow waits half a second between blocks, and each square has 15 blocks.
const SLOW_RUN_TIMEOUT_MS = 20_000;
const WAIT_THEN_DRAW = new URL('../tests/projects/wait-then-draw.json', import.meta.url);
// What spriteHeightShare gives when no turtle is on the stage.
const NO_TURTLE = -1;
// Enough presses of Step for both turtles to reach their first `forward`.
const MOST_STEPS = 20;

async function chooseWelcomePreset(page: Page, preset: string): Promise<void> {
  const welcome = page.getByRole('region', { name: 'Who is using RobotBlocks Studio today?' });
  await welcome.getByRole('button', { name: new RegExp(`^${preset}`) }).click();
  await expect(welcome).toHaveCount(0);
}

// The same project with "keep drawing" on: the Settings screen only shows project settings for now.
async function openWithKeepDrawing(page: Page): Promise<void> {
  // Our own test file, so it is a project object.
  const project = JSON.parse(readFileSync(WAIT_THEN_DRAW, 'utf8')) as Record<string, unknown>;
  const changed = {
    ...project,
    id: 'p_keep_drawing',
    settings: { stage: { keepDrawing: true } },
  };
  await openFile(page, {
    name: 'keep-drawing.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(changed)),
  });
}

async function openArtSquares(page: Page): Promise<void> {
  await openApp(page);
  await chooseWelcomePreset(page, 'Art');
  await openTestProject(page, 'two-squares.json');
}

// Presses Step until something is drawn, as a user stepping through would.
async function stepUntilDrawn(page: Page): Promise<void> {
  const step = page.getByRole('button', { name: 'Step', exact: true });
  for (let presses = 0; presses < MOST_STEPS; presses++) {
    await step.click();
    if ((await countDrawnPixels(page)) > 0) return;
  }
  throw new Error('Nothing was drawn after stepping');
}

test('Stop and re-run: turtles go home; drawing clears unless "keep drawing" is on.', async ({
  page,
}) => {
  await openApp(page);
  await chooseWelcomePreset(page, 'Art');
  // The project waits 1.5 s before it draws, so each new run is seen before it draws again.
  await openTestProject(page, 'wait-then-draw.json');
  const play = page.getByRole('button', { name: 'Play' });
  await play.click();
  await waitForRunToEnd(page, RUN_TIMEOUT_MS);
  const firstPixels = await countDrawnPixels(page);
  const firstHeight = await spriteHeightShare(page);
  expect(firstPixels).toBeGreaterThan(0);

  await play.click();
  await expect.poll(() => countDrawnPixels(page)).toBe(0);
  // The old turtle leaves the stage; the run's own turtle shows at home once it moves.
  expect(await spriteHeightShare(page)).toBe(NO_TURTLE);
  await waitForRunToEnd(page, RUN_TIMEOUT_MS);
  expect(await countDrawnPixels(page)).toBe(firstPixels);
  expect(await spriteHeightShare(page)).toBeCloseTo(firstHeight);

  await openWithKeepDrawing(page);
  await play.click();
  await waitForRunToEnd(page, RUN_TIMEOUT_MS);
  await play.click();
  await expect(page.getByRole('contentinfo', { name: 'Status' })).toContainText('Running');
  expect(await countDrawnPixels(page)).toBe(firstPixels);
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
});

test('a hidden tab still draws: the wake-up timer shows due drawings when no screen frames come', async ({
  page,
}) => {
  // A hidden tab gets no screen frames (07 §5), so the page is told it is hidden and frames never come.
  await page.addInitScript(() => {
    Object.defineProperty(document, 'hidden', { get: () => true });
    window.requestAnimationFrame = () => 0;
  });
  await openArtSquares(page);

  await page.getByRole('button', { name: 'Play' }).click();

  await expect.poll(() => countDrawnPixels(page)).toBeGreaterThan(0);
});

test('the Art preset runs in step mode: each press of Step draws more', async ({ page }) => {
  // Fails today: a paused run's time stays before 0, so drawings booked while stepping never come due.
  test.fail();
  await openArtSquares(page);

  await stepUntilDrawn(page);

  await expect(page.getByRole('contentinfo', { name: 'Status' })).toContainText('Paused');
});

test('the Art preset runs slow, then normal', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openArtSquares(page);

  await page.getByRole('button', { name: 'Slow' }).click();
  await page.getByRole('button', { name: 'Play' }).click();
  await waitForRunToEnd(page, SLOW_RUN_TIMEOUT_MS);
  const slowPixels = await countDrawnPixels(page);
  await page.getByRole('button', { name: 'Normal' }).click();
  await page.getByRole('button', { name: 'Play' }).click();
  await waitForRunToEnd(page, RUN_TIMEOUT_MS);

  expect(slowPixels).toBeGreaterThan(0);
  expect(await countDrawnPixels(page)).toBe(slowPixels);
  expect(errors).toEqual([]);
});
