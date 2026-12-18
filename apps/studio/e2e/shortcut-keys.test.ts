import { expect, test } from '@playwright/test';
import { openApp } from './app-page';
import { openExample } from './open-project-page';
import { workspace, workspaceBlocks } from './workspace-page';

test('Alt+R plays and Alt+S stops, from anywhere on the page', async ({ page }) => {
  await openApp(page);
  await openExample(page, 'Frere Jacques');
  const status = page.getByRole('contentinfo', { name: 'Status' });
  await page.locator('body').focus();

  await page.keyboard.press('Alt+KeyR');
  await expect(status).toContainText('Running');
  await page.keyboard.press('Alt+KeyS');

  await expect(status).toContainText('Stopped');
});

test('Shift+Space makes the stage fill the screen, and again puts it back', async ({ page }) => {
  await openApp(page);
  const stage = page.getByRole('region', { name: 'Stage' });
  await page.locator('body').focus();

  await page.keyboard.press('Shift+Space');
  await expect(stage).toHaveAttribute('data-mode', 'full');
  await page.keyboard.press('Shift+Space');

  await expect(stage).toHaveAttribute('data-mode', 'card');
});

test("Shift+Down moves the focused block's stack down, and plain Down still moves focus", async ({
  page,
}) => {
  await openApp(page);
  await openExample(page, 'Frere Jacques');
  // The first block inside the first start block: it has a block below it for plain Down to reach.
  const first = workspace(page).locator('[data-block="b255"]');
  await first.focus();
  const before = await first.boundingBox();

  await page.keyboard.press('Shift+ArrowDown');

  await expect.poll(async () => (await first.boundingBox())?.y).toBeGreaterThan(before?.y ?? 0);
  await expect(first).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(first).not.toBeFocused();
});

test('Page Down moves the view down by half the workspace', async ({ page }) => {
  await openApp(page);
  await openExample(page, 'Frere Jacques');
  const first = workspaceBlocks(page).first();
  const before = await first.boundingBox();
  await workspace(page).focus();

  await page.keyboard.press('PageDown');

  await expect.poll(async () => (await first.boundingBox())?.y).toBeLessThan(before?.y ?? 0);
});
