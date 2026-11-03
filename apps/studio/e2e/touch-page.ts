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

/** Taps the middle of an element like a real finger. */
export async function fingerTap(page: Page, target: Locator): Promise<void> {
  await expect(target).toBeVisible();
  await fingerTapAt(page, await middleOf(target));
}
