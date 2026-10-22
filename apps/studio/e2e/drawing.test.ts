import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp } from './app-page';
import { countDrawnPixels, openTestProject } from './stage-page';

async function chooseWelcomePreset(page: Page, preset: string): Promise<void> {
  const welcome = page.getByRole('region', { name: 'Who is using RobotBlocks Studio today?' });
  await welcome.getByRole('button', { name: new RegExp(`^${preset}`) }).click();
  await expect(welcome).toHaveCount(0);
}

async function openArtSquares(page: Page): Promise<void> {
  await openApp(page);
  await chooseWelcomePreset(page, 'Art');
  await openTestProject(page, 'two-squares.json');
}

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
