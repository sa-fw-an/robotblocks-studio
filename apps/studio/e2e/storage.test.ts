import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { closeHome, openApp } from './app-page';
import { workspaceBlocks } from './workspace-page';
import { paletteBlock } from './palette-page';

// Reads browser storage itself, so the test knows the project really reached IndexedDB.
function storedRepeatCount(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const opening = indexedDB.open(`robotblocks:${new URL('./', location.href).pathname}`);
        opening.onsuccess = () => {
          const reading = opening.result.transaction('projects').objectStore('projects').getAll();
          reading.onsuccess = () => {
            const texts: unknown[] = reading.result;
            const counts = texts.map((text) =>
              typeof text === 'string' ? (text.match(/"logic\.repeat"/g) ?? []).length : 0,
            );
            resolve(Math.max(0, ...counts));
          };
        };
      }),
  );
}

test('Autosave survives a tab crash (kill tab in Playwright, reopen)', async ({
  page,
  context,
}) => {
  await openApp(page);
  await expect(workspaceBlocks(page)).toHaveCount(0);

  await paletteBlock(page, 'repeat 4').click();
  await expect.poll(() => storedRepeatCount(page)).toBe(1);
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
});
