import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openApp, pickPreset, workspace } from './app-page';
import { openTestProject } from './stage-page';

/** Opens a project with a Phrase Maker block `p1` (do 5, mi 4, four 1/4 notes) and a Rhythm Maker block `r1` (a whole snare). */
export async function openPhraseAndRhythm(page: Page): Promise<void> {
  await openApp(page);
  await pickPreset(page, 'Music');
  await openTestProject(page, 'phrase-and-rhythm.json');
  const offer = page.getByRole('alertdialog', { name: 'Turn on plugins?' });
  await offer.getByRole('button', { name: 'Turn on' }).click();
  await page.getByRole('button', { name: 'OK, close' }).click();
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
