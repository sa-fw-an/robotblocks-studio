import { readdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { closeHome, home, intro, openApp, presetPicker } from './app-page';
import { openExample } from './open-project-page';
import { workspace } from './workspace-page';
import { paletteBlock } from './palette-page';
import { isEveryLoadedFileKept } from './offline-page';
import { chooseFromProjectMenu } from './project-menu-page';
import { storeReturnVisit } from './stored-settings-page';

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
  await expect.poll(() => isEveryLoadedFileKept(page)).toBe(true);

  await context.setOffline(true);
  await page.reload();

  await expect(workspace(page)).toBeVisible();
  await expect(paletteBlock(page, 'repeat 4')).toBeVisible();
  expect(errors).toEqual([]);
});

// Room for the shell to grow, but not to take in the examples, which are bigger than this.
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

const UPDATE_READY = 'Update ready';

test('an example that fails to download says so, and nothing claims there is an update', async ({
  page,
}) => {
  await openApp(page);
  await page.route('**/assets/examples/**', (route) => route.abort());
  await chooseFromProjectMenu(page, 'Examples…');
  const examples = page.getByRole('dialog', { name: 'Examples' });
  const hostAsked = page.waitForResponse((answer) => answer.request().method() === 'HEAD');

  await examples.getByRole('button', { name: 'Polygons', exact: true }).click();

  await expect(
    examples.getByText("This example couldn't be opened. Check you're online, then try again."),
  ).toBeVisible();
  await (await hostAsked).finished();
  await expect(page.getByRole('alertdialog', { name: UPDATE_READY })).toHaveCount(0);
});

test('a file gone after a deploy asks to reload into the new version', async ({ page }) => {
  await openApp(page);
  await page.route('**/assets/examples/**', (route) => route.fulfill({ status: 404 }));
  await page.route('**/assets/*.js', (route) => route.fulfill({ status: 404 }));
  await chooseFromProjectMenu(page, 'Examples…');

  await page.getByRole('button', { name: 'Polygons', exact: true }).click();

  await expect(page.getByRole('alertdialog', { name: UPDATE_READY })).toBeVisible();
});

test('plugins lost to a bad connection at the start are told, and Later goes on without them', async ({
  page,
}) => {
  await storeReturnVisit(page);
  await page.route('**/assets/plugins/drums-*', (route) => route.abort());
  await page.goto('/');

  const lost = page.getByRole('alertdialog', { name: "Some parts didn't load" });
  await expect(lost.getByRole('button', { name: 'Reload' })).toBeFocused();
  await lost.getByRole('button', { name: 'Later' }).click();

  await expect(lost).toHaveCount(0);
  // Home has the focus back, so the keyboard goes on from there.
  await expect(home(page).locator(':focus')).toHaveCount(1);
  await closeHome(page);
  await expect(paletteBlock(page, 'repeat 4')).toBeVisible();
});

test('on a first visit, lost plugins are told after the intro, over the picker', async ({
  page,
}) => {
  await page.route('**/assets/plugins/drums-*', (route) => route.abort());
  await page.goto('/');
  const lost = page.getByRole('alertdialog', { name: "Some parts didn't load" });
  await expect(intro(page)).toBeVisible();
  await expect(lost).toHaveCount(0);

  await intro(page).press('Escape');

  await expect(lost.getByRole('button', { name: 'Reload' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(presetPicker(page).locator(':focus')).toHaveCount(1);
});

test('plugin files gone after a deploy ask for the new version, not for a connection', async ({
  page,
}) => {
  await storeReturnVisit(page);
  await page.route('**/assets/plugins/drums-*', (route) => route.fulfill({ status: 404 }));
  await page.route('**/assets/*.js', (route) =>
    route.request().method() === 'HEAD' ? route.fulfill({ status: 404 }) : route.continue(),
  );
  await page.goto('/');

  await expect(page.getByRole('alertdialog', { name: UPDATE_READY })).toBeVisible();
});
