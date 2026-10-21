import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const PAGE = '/storage-check.html';

// Reads browser storage itself, so the test knows the project really reached IndexedDB.
function storedBlockCount(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const opening = indexedDB.open(`robotblocks:${new URL('./', location.href).pathname}`);
        opening.onsuccess = () => {
          const reading = opening.result.transaction('projects').objectStore('projects').getAll();
          reading.onsuccess = () => {
            const texts: unknown[] = reading.result;
            const counts = texts.map((text) =>
              typeof text === 'string' ? (text.match(/"logic\.print"/g) ?? []).length : 0,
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
  await page.goto(PAGE);
  await expect(page.getByText('Blocks: 0')).toBeVisible();

  await page.getByRole('button', { name: 'Add a block' }).click();
  await expect.poll(() => storedBlockCount(page)).toBe(1);
  const session = await context.newCDPSession(page);
  const crashed = page.waitForEvent('crash');
  // The crash closes the tab's connection, so the command itself never gets an answer.
  void session.send('Page.crash').catch(() => undefined);
  await crashed;
  const reopened = await context.newPage();
  await reopened.goto(PAGE);

  await expect(reopened.getByText('Blocks: 1')).toBeVisible();
});

test('A project opened in a second tab shows the "open in another tab" warning', async ({
  page,
  context,
}) => {
  await page.goto(PAGE);
  await expect(page.getByText('Blocks: 0')).toBeVisible();

  const secondTab = await context.newPage();
  await secondTab.goto(PAGE);

  await expect(secondTab.getByText('This project is open in another tab.')).toBeVisible();
  await expect(page.getByText('This project is open in another tab.')).toHaveCount(0);
});
