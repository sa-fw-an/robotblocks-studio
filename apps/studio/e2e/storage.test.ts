import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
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

for (const { way, leave } of [
  { way: 'a reload', leave: (page: Page) => page.reload() },
  { way: 'a link to another address', leave: (page: Page) => page.goto('about:blank') },
  { way: 'closing the tab', leave: (page: Page) => page.close({ runBeforeUnload: true }) },
]) {
  test(`a block added just before ${way} is kept`, async ({ page, context }) => {
    await openApp(page);
    await paletteBlock(page, 'repeat 4').click();
    await expect(workspaceBlocks(page)).toHaveCount(1);

    await leave(page);

    const later = await context.newPage();
    await later.goto('/');
    await closeHome(later);
    await expect(workspaceBlocks(later)).toHaveCount(1);
  });
}

test('A project opened in a second tab shows the "open in another tab" warning until the first tab closes', async ({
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
