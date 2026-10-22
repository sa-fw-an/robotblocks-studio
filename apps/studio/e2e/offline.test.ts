import { readdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp, openExample, paletteBlock, workspace } from './app-page';

// How many plugin files the service worker keeps for offline use.
function cachedPluginFiles(page: Page): Promise<number> {
  return page.evaluate(async () => {
    const names = await caches.keys();
    const pluginsCache = names.find((name) => name.endsWith('-plugins'));
    if (pluginsCache === undefined) return 0;
    return (await (await caches.open(pluginsCache)).keys()).length;
  });
}

// The built piano recording's address, like assets/media/piano-1a2b3c.mp3, as the sound plugin asks for it.
function pianoAddress(): string {
  const mediaFolder = new URL('../dist/assets/media/', import.meta.url);
  const piano = readdirSync(mediaFolder).find((file) => /^piano-.*\.mp3$/.test(file));
  if (piano === undefined) throw new Error('Build the app first: no piano recording in dist');
  return `assets/media/${piano}`;
}

// Fetches and decodes a recording in the page, as Tone does when an instrument loads.
function decodeInPage(address: string): Promise<number> {
  return fetch(address)
    .then((answer) => answer.arrayBuffer())
    .then((bytes) => new OfflineAudioContext(1, 1, 44100).decodeAudioData(bytes))
    .then((recording) => recording.duration);
}

// The first visit installs the service worker; from the next load on, it answers every request.
async function reloadUnderServiceWorker(page: Page): Promise<void> {
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null))
    .toBe(true);
}

test('a recording loaded once still loads and decodes while offline', async ({ page, context }) => {
  await openApp(page);
  await reloadUnderServiceWorker(page);
  const address = pianoAddress();
  expect(await page.evaluate(decodeInPage, address)).toBeGreaterThan(1);

  await context.setOffline(true);

  expect(await page.evaluate(decodeInPage, address)).toBeGreaterThan(1);
});

test('after one visit, the app reloads and runs its plugins while offline', async ({
  page,
  context,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openApp(page);
  await expect.poll(() => cachedPluginFiles(page)).toBeGreaterThan(0);

  await context.setOffline(true);
  await page.reload();

  await expect(workspace(page)).toBeVisible();
  await expect(paletteBlock(page, 'repeat 4')).toBeVisible();
  expect(errors).toEqual([]);
});

// The shell was about 1.1 MB before the 2.3 MB of examples came: room to grow, not to take them in again.
const SHELL_BUDGET_BYTES = 1.5 * 1024 * 1024;

// What the service worker keeps up front: the address and size of every file in its shell cache.
function readShellCache(page: Page) {
  return page.evaluate(async () => {
    const shellName = (await caches.keys()).find((name) => name.includes('-shell'));
    if (shellName === undefined) return [];
    const shell = await caches.open(shellName);
    const requests = await shell.keys();
    return Promise.all(
      requests.map(async (request) => {
        const answer = await shell.match(request);
        return { address: request.url, bytes: (await answer?.arrayBuffer())?.byteLength ?? 0 };
      }),
    );
  });
}

test('the shell the service worker keeps up front has no examples, and stays small', async ({
  page,
}) => {
  await openApp(page);
  await page.evaluate(() => navigator.serviceWorker.ready);

  const shell = await readShellCache(page);

  expect(shell.length).toBeGreaterThan(0);
  expect(shell.filter((file) => file.address.includes('/assets/examples/'))).toEqual([]);
  expect(shell.reduce((total, file) => total + file.bytes, 0)).toBeLessThan(SHELL_BUDGET_BYTES);
});

test('an example opened once opens again while offline', async ({ page, context }) => {
  await openApp(page);
  await reloadUnderServiceWorker(page);
  await openExample(page, 'Frere Jacques');

  await context.setOffline(true);
  await page.reload();
  await openExample(page, 'Frere Jacques');
});
