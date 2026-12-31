import { expect, test } from '@playwright/test';

// The plain static server from the Playwright setup: the same build at `/` and at `/a/b/`.
const STATIC_ADDRESS = 'http://localhost:4174';

test('the build works in a subfolder of a plain static server, also without the last slash', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const path of ['/a/b/', '/a/b']) {
    await page.goto(`${STATIC_ADDRESS}${path}`);
    await expect(page.locator('main'), path).toBeAttached();
    expect(new URL(page.url()).pathname, path).toBe('/a/b/');
  }
  expect(errors).toEqual([]);
});
