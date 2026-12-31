import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openPluginsPage } from './settings-page';
import { storeReturnVisit } from './stored-settings-page';
import { workspace } from './workspace-page';

/** The presets the app ships, as their cards in the picker name them, and the picker's Skip. */
export const SHIPPED_PRESETS = ['Starter', 'Music', 'Art', 'Studio', 'Skip'];

/** The intro a first visit shows, named by the app's name. */
export function intro(page: Page): Locator {
  return page.getByRole('dialog', { name: 'RobotBlocks Studio' });
}

/** "Who's making today?", the picker a first visit shows after the intro. */
export function presetPicker(page: Page): Locator {
  return page.getByRole('dialog', { name: "Who's making today?" });
}

/** Home, which covers the window at the start of each later visit. */
export function home(page: Page): Locator {
  return page.getByRole('dialog', { name: 'Welcome back' });
}

/** Opens the real app fresh and skips the intro, so the picker shows. */
export async function openAppAtPicker(page: Page): Promise<void> {
  await page.goto('/');
  await intro(page).press('Escape');
  await expect(presetPicker(page)).toBeVisible();
}

/** Answers the picker as a first visit does: a card and Start, which opens the welcome tour, so this closes it; or Skip. */
export async function answerPicker(page: Page, preset: string): Promise<void> {
  const picker = presetPicker(page);
  if (preset === 'Skip') {
    await picker.getByRole('button', { name: 'Skip' }).click();
    await expect(picker).toHaveCount(0);
    return;
  }
  await picker.getByRole('radio', { name: preset, exact: true }).click();
  await picker.getByRole('button', { name: 'Start' }).click();
  await expect(picker).toHaveCount(0);
  await page
    .getByRole('dialog', { name: 'Welcome tour' })
    .getByRole('button', { name: 'Close the tour' })
    .click();
}

/** Closes Home, which covers the window at the start of a later visit. A reload in a project stays there. Its close
 * button is found by its place, so this works in any language. */
export async function closeHome(page: Page): Promise<void> {
  const homeScreen = page.locator('.rbs-home');
  await homeScreen.locator('.rbs-home-top button').click();
  await expect(homeScreen).toHaveCount(0);
}

/** Switches to a preset in Settings › Blocks and tools, after `openApp` has skipped the picker. Skip keeps the stored Music preset. */
export async function pickPreset(page: Page, preset: string): Promise<void> {
  if (preset === 'Skip') return;
  const screen = await openPluginsPage(page);
  const card = screen.getByRole('radio', { name: new RegExp(`^${preset}`) });
  // The card is ticked once the preset's plugins have loaded, not at the click itself, so `check()` can't be used.
  await card.click();
  await expect(card).toBeChecked();
  await page.keyboard.press('Escape');
  await expect(screen).toHaveCount(0);
}

/** Opens the real app as a later visit, closes Home, and waits until the workspace is drawn. */
export async function openApp(page: Page, path = '/'): Promise<void> {
  await storeReturnVisit(page);
  await page.goto(path);
  await closeHome(page);
  await expect(workspace(page)).toBeVisible();
}

/** Waits until nothing on the page is moving, like a window still opening or a dialog still fading. */
export async function waitForStillPage(page: Page): Promise<void> {
  // While a new theme is revealed, the other animations are paused, and go on after it.
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every(({ playState }) => playState !== 'running' && playState !== 'paused'),
  );
}

/** The part of the page's address after #, which names the open project or screen. */
export function addressHash(page: Page): string {
  return new URL(page.url()).hash;
}
