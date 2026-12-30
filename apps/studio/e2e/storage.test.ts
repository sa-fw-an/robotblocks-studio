import { expect, test } from '@playwright/test';
import { closeHome, openApp } from './app-page';
import { readStore } from './stored-settings-page';
import { workspaceBlocks } from './workspace-page';
import { paletteBlock } from './palette-page';

test('Autosave survives a tab crash', async ({ page, context }) => {
  await openApp(page);
  await expect(workspaceBlocks(page)).toHaveCount(0);

  await paletteBlock(page, 'repeat 4').click();
  // Read from browser storage itself, so the project really reached it.
  await expect.poll(() => readStore(page, 'projects')).toContain('logic.repeat');
  const session = await context.newCDPSession(page);
  const crashed = page.waitForEvent('crash');
  // The crash closes the tab's connection, so the command itself never gets an answer.
  void session.send('Page.crash').catch(() => undefined);
  await crashed;
  const reopened = await context.newPage();
  // Not `openApp`, which would first store an empty project over the kept one.
  await reopened.goto('/');
  await closeHome(reopened);

  await expect(workspaceBlocks(reopened)).toHaveCount(1);
});

test('A project opened in a second tab shows the "open in another tab" warning', async ({
  page,
  context,
}) => {
  await openApp(page);

  const secondTab = await context.newPage();
  await openApp(secondTab);

  const warning = 'This project is open in another tab.';
  await expect(secondTab.getByRole('paragraph').filter({ hasText: warning })).toBeVisible();
  await expect(secondTab.getByRole('alert').first()).toHaveText(warning);
  await expect(page.getByText(warning)).toHaveCount(0);

  await page.close({ runBeforeUnload: true });
  await expect(secondTab.getByRole('paragraph').filter({ hasText: warning })).toHaveCount(0);
});
