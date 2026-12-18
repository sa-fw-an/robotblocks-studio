import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { workspace } from './workspace-page';
import { openTestProject } from './stage-page';
import { acceptTurnOnPlugins } from './settings-page';

/** Opens a project with a Phrase maker block `p1` (do 5, mi 4, four 1/4 notes) and a Rhythm maker block `r1` (a whole snare). */
export async function openPhraseAndRhythm(page: Page): Promise<void> {
  await openApp(page);
  await pickPreset(page, 'Music');
  await openTestProject(page, 'phrase-and-rhythm.json');
  await acceptTurnOnPlugins(page);
}

/** Clicks the block with this id near the corner where its words start, which opens its tool, and gives the tool's window. */
export async function openFromBlock(page: Page, blockId: string, title: string): Promise<Locator> {
  const block = workspace(page).locator(`[data-block="${blockId}"]`);
  const box = await block.boundingBox();
  const isRightToLeft = (await page.locator('html').getAttribute('dir')) === 'rtl';
  const x = isRightToLeft && box !== null ? box.width - 30 : 30;
  await block.click({ position: { x, y: 12 } });
  const tool = page.getByRole('dialog', { name: title });
  await expect(tool).toBeVisible();
  return tool;
}
