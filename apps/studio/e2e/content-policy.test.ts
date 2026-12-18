import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp } from './app-page';
import { openExample } from './open-project-page';

// Long enough for the first sounds to load and play.
const PLAY_MS = 2000;

// Collects every policy violation the page reports, from its very first script on.
async function watchViolations(page: Page): Promise<() => Promise<string[]>> {
  await page.addInitScript(() => {
    const seen: string[] = [];
    Reflect.set(window, 'rbsViolations', seen);
    document.addEventListener('securitypolicyviolation', (event) => {
      seen.push(`${event.effectiveDirective} ${event.blockedURI}`);
    });
  });
  return () =>
    page.evaluate(() => {
      const seen: unknown = Reflect.get(window, 'rbsViolations');
      return Array.isArray(seen) ? seen.map(String) : ['the watcher did not start'];
    });
}

test('the built app page carries its Content Security Policy', async ({ page }) => {
  await openApp(page);

  const policy = page.locator('meta[http-equiv="Content-Security-Policy"]');

  await expect(policy).toHaveAttribute('content', /script-src 'self' 'sha256-/);
});

test('opening the app and playing an example with sound breaks no policy', async ({ page }) => {
  const readViolations = await watchViolations(page);
  await openApp(page);

  await openExample(page, 'Frere Jacques');
  await page.getByRole('button', { name: 'Play' }).click();
  await page.waitForTimeout(PLAY_MS);
  await page.getByRole('button', { name: 'Stop', exact: true }).click();

  expect(await readViolations()).toEqual([]);
});
