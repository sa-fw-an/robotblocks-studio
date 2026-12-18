import { expect, test } from '@playwright/test';
import { openApp } from './app-page';
import { turnOnPlugins } from './settings-page';
import { chooseEditMode } from './live-score-page';
import { openTestProject, waitForRunToEnd } from './stage-page';
import { showTool } from './tool-page';

// The round's three voices play for about 8 seconds.
const ROUND_TIMEOUT_MS = 20_000;

test('Condensed puts the round on one grand staff, where a head finds its block but edits stay in Separate parts', async ({
  page,
}) => {
  await openApp(page);
  await openTestProject(page, 'frere-jacques-round.json');
  await turnOnPlugins(page, ['Live score']);
  const tool = await showTool(page, 'Live score');
  await page
    .getByRole('group', { name: 'Run controls' })
    .getByRole('button', { name: 'Play' })
    .click();
  await waitForRunToEnd(page, ROUND_TIMEOUT_MS);

  await tool.getByRole('button', { name: 'Condensed' }).click();
  // The window opens in View, and only Edit says why an edit can't happen here.
  await chooseEditMode(tool);

  await expect(tool.locator('[data-staff="pitch"]')).toHaveCount(1);
  await expect(tool.getByText('All parts')).toBeVisible();
  const head = tool.locator('.live-score-note[data-block="pitch1"]').first();
  await head.click();
  await expect(head).toHaveAttribute('aria-pressed', 'true');
  await head.press('ArrowUp');
  await expect(tool.getByRole('status')).toHaveText('Switch to Separate parts to edit.');
});
