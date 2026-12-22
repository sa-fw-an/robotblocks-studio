import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { workspace } from './workspace-page';
import { acceptTurnOnPlugins } from './settings-page';
import { openTestProject } from './stage-page';

/** Turns on Edit in an open Live score, which opens in View. */
export async function chooseEditMode(tool: Locator): Promise<void> {
  const edit = tool.getByRole('button', { name: 'Edit', exact: true });
  await edit.click();
  await expect(edit).toHaveAttribute('aria-pressed', 'true');
}

/** Presses Zoom in once for each percentage, waiting for each to show. */
export async function zoomInThrough(tool: Locator, percents: string[]): Promise<void> {
  for (const percent of percents) {
    await tool.getByRole('button', { name: 'Zoom in' }).click();
    await expect(tool.getByRole('button', { name: /back to normal size/ })).toHaveText(percent);
  }
}

/** Opens a test project with a Live score block, opens the score, plays the project and waits for `drawn` to show. The default plays G4 then C3 in D major, so a grand staff shows. */
export async function playIntoLiveScore(
  page: Page,
  fileName = 'live-score.json',
  drawn = '[data-clef="bass"]',
): Promise<Locator> {
  await openApp(page);
  await pickPreset(page, 'Music');
  await openTestProject(page, fileName);
  // The Music preset has no Live score, so the project offers to turn it on.
  await acceptTurnOnPlugins(page);
  // The block is a grey placeholder, which opens nothing, until its plugin has started.
  await workspace(page)
    .locator('[data-block="ls"]:not(.is-placeholder)')
    .click({ position: { x: 30, y: 12 } });
  const tool = page.getByRole('dialog', { name: 'Live score' });
  // The toolbar's Play; the Live score window has a Play button of its own.
  await page
    .getByRole('group', { name: 'Run controls' })
    .getByRole('button', { name: 'Play' })
    .click();
  await expect(tool.locator(drawn)).toBeVisible();
  return tool;
}
