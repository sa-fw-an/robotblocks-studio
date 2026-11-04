import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openApp, pickPreset, workspace } from './app-page';
import { openTestProject } from './stage-page';

/** Opens a project that plays G4 then C3 in D major, opens its Live score and plays it, so a grand staff shows. */
export async function playIntoLiveScore(page: Page): Promise<Locator> {
  await openApp(page);
  await pickPreset(page, 'Music');
  await openTestProject(page, 'live-score.json');
  // The Music preset has no Live score, so the project offers to turn it on.
  const offer = page.getByRole('alertdialog', { name: 'Turn on plugins?' });
  await offer.getByRole('button', { name: 'Turn on' }).click();
  await workspace(page)
    .locator('[data-block="ls"]')
    .click({ position: { x: 30, y: 12 } });
  const tool = page.getByRole('dialog', { name: 'Live score' });
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(tool.locator('[data-clef="bass"]')).toBeVisible();
  return tool;
}
