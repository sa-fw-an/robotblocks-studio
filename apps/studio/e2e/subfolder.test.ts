import { expect, test } from '@playwright/test';

// The plain static server from the Playwright setup: the same build at `/` and at `/a/b/`.
const STATIC_ADDRESS = 'http://localhost:4174';

for (const path of ['/', '/a/b/', '/a/b']) {
  test(`The same build works at ${path} on a plain static server`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await page.goto(`${STATIC_ADDRESS}${path}`);

    await expect(page.locator('main')).toBeAttached();
    expect(new URL(page.url()).pathname.endsWith('/')).toBe(true);
    expect(errors).toEqual([]);
  });
}
