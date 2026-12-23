import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp } from './app-page';
import { openExample } from './open-project-page';

// Long enough for the first sound file to load and play.
const SOUND_TIMEOUT = 15_000;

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

// Notes each sound file's playing. Notes are booked ahead; the sound library's own checks start at time 0.
async function watchSoundFiles(page: Page): Promise<() => Promise<boolean>> {
  await page.addInitScript(() => {
    const nativeStart: unknown = Reflect.get(AudioBufferSourceNode.prototype, 'start');
    if (typeof nativeStart !== 'function') return;
    AudioBufferSourceNode.prototype.start = function (...startArguments: number[]) {
      if ((startArguments[0] ?? 0) > 0) Reflect.set(window, 'rbsHasPlayedFile', true);
      Reflect.apply(nativeStart, this, startArguments);
    };
  });
  return () => page.evaluate(() => Reflect.get(window, 'rbsHasPlayedFile') === true);
}

test('the built app page carries its Content Security Policy', async ({ page }) => {
  await openApp(page);

  const policy = page.locator('meta[http-equiv="Content-Security-Policy"]');

  await expect(policy).toHaveAttribute('content', /script-src 'self' 'sha256-/);
});

test('opening the app and playing an example with sound breaks no policy', async ({ page }) => {
  const readViolations = await watchViolations(page);
  const hasPlayedFile = await watchSoundFiles(page);
  await openApp(page);

  await openExample(page, 'Frere Jacques');
  await page.getByRole('button', { name: 'Play' }).click();
  await expect.poll(hasPlayedFile, { timeout: SOUND_TIMEOUT }).toBe(true);
  await page.getByRole('button', { name: 'Stop', exact: true }).click();

  expect(await readViolations()).toEqual([]);
});
