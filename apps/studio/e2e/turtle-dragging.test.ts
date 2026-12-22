import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { openTestProject, waitForRunToEnd } from './stage-page';
import { leftTurtleShare, openZeldaInStudio, spriteCanvas } from './turtle-sprites';

// Far enough to be a drag, not a tap, on any stage size.
const DRAG_PIXELS = 60;
const DRAG_STEPS = 10;
const RUN_TIMEOUT_MS = 10_000;

function stage(page: Page) {
  return page.getByRole('img', { name: 'The stage picture' });
}

// A turtle whose costume picture is still loading isn't painted yet.
async function waitForTurtle(page: Page): Promise<void> {
  await expect.poll(async () => Number.isFinite((await leftTurtleShare(page)).x)).toBe(true);
}

/** The middle of the leftmost turtle, in page pixels, once a turtle shows. */
async function leftTurtleMiddle(page: Page): Promise<{ x: number; y: number }> {
  await waitForTurtle(page);
  const share = await leftTurtleShare(page);
  const box = await spriteCanvas(page).boundingBox();
  if (box === null) throw new Error('The stage is not on the page');
  return { x: box.x + share.x * box.width, y: box.y + share.y * box.height };
}

// Plays the Zelda example until its turtles show on the stage, then stops.
async function playAndStop(page: Page) {
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await waitForTurtle(page);
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
}

// Plays the test project to its end. Its start stack is empty, so its turtle stays where it started.
async function playToEnd(page: Page) {
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await waitForRunToEnd(page, RUN_TIMEOUT_MS);
}

async function dragLeftTurtle(page: Page, from: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x - DRAG_PIXELS, from.y, { steps: DRAG_STEPS });
  await page.mouse.up();
}

test('after Stop, a turtle shows a grab cursor and can be dragged to a new place', async ({
  page,
}) => {
  await openZeldaInStudio(page);
  await playAndStop(page);
  const start = await leftTurtleMiddle(page);

  await page.mouse.move(start.x, start.y);
  await expect(stage(page)).toHaveCSS('cursor', 'grab');
  await page.mouse.down();
  await page.mouse.move(start.x - DRAG_PIXELS, start.y, { steps: DRAG_STEPS });
  await page.mouse.up();

  await expect
    .poll(async () => (await leftTurtleMiddle(page)).x)
    .toBeLessThan(start.x - DRAG_PIXELS / 2);
  await expect(page.locator('.rbs-outline path[style*="drop-shadow"]')).toHaveCount(0);
});

test('a dropped turtle starts there on the next Play, and Undo puts it back where it lay', async ({
  page,
}) => {
  // Zelda's turtles move to a place of their own as they start, so this test uses a project whose turtle stays put.
  await openApp(page);
  await pickPreset(page, 'Art');
  await openTestProject(page, 'silent.json');
  await playToEnd(page);
  const home = await leftTurtleMiddle(page);
  await dragLeftTurtle(page, home);
  await expect
    .poll(async () => (await leftTurtleMiddle(page)).x)
    .toBeLessThan(home.x - DRAG_PIXELS / 2);

  await playToEnd(page);
  await expect
    .poll(async () => (await leftTurtleMiddle(page)).x)
    .toBeLessThan(home.x - DRAG_PIXELS / 2);

  await page.getByRole('button', { name: 'Undo' }).click();
  await expect
    .poll(async () => (await leftTurtleMiddle(page)).x)
    .toBeGreaterThan(home.x - DRAG_PIXELS / 2);
});
