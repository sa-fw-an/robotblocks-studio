import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp } from './app-page';
import { openTestProject } from './stage-page';

// Chromium's fake microphone and camera, allowed without a question, so the test needs no real device.
test.use({
  launchOptions: {
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  },
});

// Runs in the page before the app: keeps every stream the app is given, or refuses them all.
function watchStreams(isRefused: boolean): void {
  const streams: MediaStream[] = [];
  Reflect.set(window, 'rbsStreams', streams);
  const ask = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  navigator.mediaDevices.getUserMedia = async (constraints) => {
    if (isRefused) throw new DOMException('Permission denied', 'NotAllowedError');
    const stream = await ask(constraints);
    streams.push(stream);
    return stream;
  };
}

// Each stream the app was given, as the states of its tracks, like ['live'] or ['ended'].
function readTrackStates(page: Page): Promise<string[][]> {
  return page.evaluate(() => {
    const streams: unknown = Reflect.get(window, 'rbsStreams');
    // Made by watchStreams above, so it is a list of streams.
    return (streams as MediaStream[]).map((stream) =>
      stream.getTracks().map((track) => track.readyState),
    );
  });
}

async function openMicAndCamera(page: Page): Promise<void> {
  await openApp(page);
  await openTestProject(page, 'mic-and-camera.json');
  const offer = page.getByRole('alertdialog', { name: /Turn on now\?/ });
  await offer.getByRole('button', { name: 'Turn on' }).click();
  await expect(offer).toHaveCount(0);
}

test('Play asks for the microphone and camera the project uses; Stop lets both go', async ({
  page,
}) => {
  await page.addInitScript(watchStreams, false);
  await openMicAndCamera(page);

  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect.poll(() => readTrackStates(page)).toEqual([['live'], ['live']]);
  await page.getByRole('button', { name: 'Stop', exact: true }).click();

  await expect.poll(() => readTrackStates(page)).toEqual([['ended'], ['ended']]);
});

test('a refused microphone and camera read as silence and the run goes on', async ({ page }) => {
  await page.addInitScript(watchStreams, true);
  await openMicAndCamera(page);

  await page.getByRole('button', { name: 'Play', exact: true }).click();

  await expect(page.getByRole('button', { name: 'Stop', exact: true })).toBeVisible();
  const statusBar = page.locator('[data-rbs-target="status.bar"]');
  await expect(statusBar.getByText('0', { exact: true })).toBeVisible();
  expect(await readTrackStates(page)).toEqual([]);
});
