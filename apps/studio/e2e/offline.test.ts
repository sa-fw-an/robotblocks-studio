import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const PAGE = '/storage-check.html';

// How many plugin files the service worker keeps for offline use.
function cachedPluginFiles(page: Page): Promise<number> {
  return page.evaluate(async () => {
    const names = await caches.keys();
    const pluginsCache = names.find((name) => name.endsWith('-plugins'));
    if (pluginsCache === undefined) return 0;
    return (await (await caches.open(pluginsCache)).keys()).length;
  });
}

test('after one visit, the app reloads and runs its plugins while offline', async ({
  page,
  context,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(PAGE);
  await expect(page.getByText('Blocks: 0')).toBeVisible();
  await expect.poll(() => cachedPluginFiles(page)).toBeGreaterThan(0);

  await context.setOffline(true);
  await page.reload();

  await expect(page.getByText('Blocks: 0')).toBeVisible();
  expect(errors).toEqual([]);
});
