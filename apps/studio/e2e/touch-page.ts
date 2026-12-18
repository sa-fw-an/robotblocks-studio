import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openAppAtPicker, presetPicker } from './app-page';
import { bottomBar, showView } from './phone-page';
import { middleOf } from './pointer-page';
import { railToolsButton } from './tool-page';
import type { Point } from './pointer-page';

/** A tablet held sideways: big enough that tool windows float instead of filling the screen. */
export const TABLET = { width: 1024, height: 768 };

/** Opens the app as a first visit and answers the picker with a finger: a card and Start, then closes the tour; or Skip. */
export async function openAppByTouch(page: Page, preset: string): Promise<void> {
  await openAppAtPicker(page);
  const picker = presetPicker(page);
  if (preset === 'Skip') {
    await picker.getByRole('button', { name: 'Skip' }).tap();
    await expect(picker).toHaveCount(0);
    return;
  }
  await picker.getByRole('radio', { name: preset, exact: true }).tap();
  await picker.getByRole('button', { name: 'Start' }).tap();
  await expect(picker).toHaveCount(0);
  const tour = page.getByRole('dialog', { name: 'Welcome tour' });
  await tour.getByRole('button', { name: 'Close the tour' }).tap();
  await expect(tour).toHaveCount(0);
}

// The tools list with a finger: on a phone in the bottom bar's Tools tab, elsewhere in the side panel, which the
// rail's Tools button shows. Pressing that button again would hide the list, so it is tapped only when hidden.
async function tapOpenToolsList(page: Page): Promise<Locator> {
  if ((await bottomBar(page).count()) > 0) {
    await showView(page, 'Tools');
    return page.getByRole('complementary', { name: 'Tools', exact: true });
  }
  const toolsButton = railToolsButton(page);
  if ((await toolsButton.getAttribute('aria-pressed')) !== 'true') await toolsButton.tap();
  return page.getByRole('region', { name: 'Side panel' });
}

/** Opens a tool from the tools list with a finger. A row's name is its title, then its one line. */
export async function openToolByTouch(page: Page, title: string): Promise<Locator> {
  const list = await tapOpenToolsList(page);
  await list.getByRole('button', { name: new RegExp(`^${title}\\b`) }).tap();
  const tool = page.getByRole('dialog', { name: title });
  await expect(tool).toBeVisible();
  return tool;
}

// A finger rests on the screen about this long in a tap; Playwright's own tap lifts it at once.
const FINGER_TAP_MS = 120;

/** Taps a point like a real finger: down, a short rest, up. */
export async function fingerTapAt(page: Page, at: Point): Promise<void> {
  const touches = await page.context().newCDPSession(page);
  await touches.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
  await page.waitForTimeout(FINGER_TAP_MS);
  await touches.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

// A finger's drag is sent as this many moves, one per screen frame.
const DRAG_STEPS = 12;
const FRAME_MS = 16;

function pointsAlong(from: Point, to: Point): Point[] {
  const points: Point[] = [];
  for (let step = 1; step <= DRAG_STEPS; step++) {
    const part = step / DRAG_STEPS;
    points.push({ x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part });
  }
  return points;
}

// Real touches through the DevTools protocol: the browser itself turns them into pointer events,
// scrolls, and checks touch-action, as on an Android phone.
async function touchDrag(page: Page, path: Point[], rests: Rests): Promise<void> {
  const touches = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: Point[]) =>
    touches.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  const [from, ...moves] = path;
  if (from === undefined) return;
  await send('touchStart', [from]);
  await page.waitForTimeout(rests.atStart);
  for (const point of moves) {
    await send('touchMove', [point]);
    await page.waitForTimeout(FRAME_MS);
  }
  await page.waitForTimeout(rests.atEnd);
  await send('touchEnd', []);
}

/** How long a finger rests, in ms, before it starts moving and after it stops. */
type Rests = { atStart: number; atEnd: number };

const NO_RESTS: Rests = { atStart: 0, atEnd: 0 };

/** Drags one finger from one point to another, with real touches. */
export async function fingerDrag(
  page: Page,
  from: Point,
  to: Point,
  rests = NO_RESTS,
): Promise<void> {
  const path = [from, ...pointsAlong(from, to)];
  await touchDrag(page, path, rests);
}

/** Taps the middle of an element like a real finger. */
export async function fingerTap(page: Page, target: Locator): Promise<void> {
  await expect(target).toBeVisible();
  await fingerTapAt(page, await middleOf(target));
}
