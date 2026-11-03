import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { middleOf, openApp } from './app-page';
import type { Point } from './app-page';

/** A tablet held sideways: big enough that tool windows float instead of filling the screen (09 §6.1). */
export const TABLET = { width: 1024, height: 768 };

/** Opens the app and picks a preset in the welcome with a finger, then closes the tour. */
export async function openAppByTouch(page: Page, preset: string): Promise<void> {
  await openApp(page);
  const welcome = page.getByRole('region', { name: 'Who is using RobotBlocks Studio today?' });
  await welcome.getByRole('button', { name: new RegExp(`^${preset}`) }).tap();
  await expect(welcome).toHaveCount(0);
  if (preset === 'Skip') return;
  const tour = page.getByRole('dialog', { name: 'Welcome tour' });
  await tour.getByRole('button', { name: 'Close the tour' }).tap();
  await expect(tour).toHaveCount(0);
}

/** Opens Settings and taps one of its project actions, like "Tools…". */
export async function tapProjectAction(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: 'Settings', exact: true }).tap();
  await page.getByRole('dialog', { name: 'Settings' }).getByRole('button', { name }).tap();
}

/** Opens a tool from Settings › Tools… with a finger. */
export async function openToolByTouch(page: Page, title: string): Promise<Locator> {
  await tapProjectAction(page, 'Tools…');
  await page.getByRole('dialog', { name: 'Tools' }).getByRole('button', { name: title }).tap();
  const tool = page.getByRole('dialog', { name: title });
  await expect(tool).toBeVisible();
  return tool;
}

// A finger rests on the screen about this long in a tap; Playwright's own tap lifts it at once.
const FINGER_TAP_MS = 120;

/** Whether the page runs in Chromium, where real touches go through the DevTools protocol. WebKit has none. */
function isChromium(page: Page): boolean {
  return page.context().browser()?.browserType().name() === 'chromium';
}

/** Taps a point like a real finger: down, a short rest, up. In WebKit, which can't hold a touch, a plain tap. */
export async function fingerTapAt(page: Page, at: Point): Promise<void> {
  if (!isChromium(page)) {
    await page.touchscreen.tap(at.x, at.y);
    return;
  }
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
async function chromiumDrag(page: Page, path: Point[], rests: Rests): Promise<void> {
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

// WebKit has no way to send real touches, so the page gets pointer events of type "touch".
// As in iPhone Safari, every event of the touch goes to the element first touched, even once it has left the page.
async function webkitDrag(page: Page, path: Point[], rests: Rests): Promise<void> {
  await page.evaluate(
    async ({ points, rested, frame }) => {
      const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
      const [from, ...moves] = points;
      const touched = from === undefined ? null : document.elementFromPoint(from.x, from.y);
      if (from === undefined || touched === null) throw new Error('Nothing is under the finger');
      const send = (type: string, at: { x: number; y: number }, buttons: number) => {
        const shape = { pointerId: 7, pointerType: 'touch', isPrimary: true, button: 0, buttons };
        const place = { clientX: at.x, clientY: at.y, bubbles: true, cancelable: true };
        touched.dispatchEvent(new PointerEvent(type, { ...shape, ...place }));
      };
      send('pointerdown', from, 1);
      await wait(rested.atStart);
      for (const point of moves) {
        send('pointermove', point, 1);
        await wait(frame);
      }
      await wait(rested.atEnd);
      send('pointerup', moves.at(-1) ?? from, 0);
    },
    { points: path, rested: rests, frame: FRAME_MS },
  );
}

/** How long a finger rests, in ms, before it starts moving and after it stops. */
type Rests = { atStart: number; atEnd: number };

const NO_RESTS: Rests = { atStart: 0, atEnd: 0 };

/** Drags one finger from one point to another. Real touches in Chromium; in WebKit, see `webkitDrag`. */
export async function fingerDrag(
  page: Page,
  from: Point,
  to: Point,
  rests = NO_RESTS,
): Promise<void> {
  const path = [from, ...pointsAlong(from, to)];
  if (isChromium(page)) await chromiumDrag(page, path, rests);
  else await webkitDrag(page, path, rests);
}

/** Taps the middle of an element like a real finger. */
export async function fingerTap(page: Page, target: Locator): Promise<void> {
  await expect(target).toBeVisible();
  await fingerTapAt(page, await middleOf(target));
}
