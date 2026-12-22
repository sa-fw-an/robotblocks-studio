import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { readTrackStates } from './media-streams';
import { openApp, pickPreset } from './app-page';
import { notification } from './notification-page';

// A WebM file starts with these 4 bytes (its EBML header).
const WEBM_START = Buffer.from([0x1a, 0x45, 0xdf, 0xa3]);
const WIDE = { width: 1440, height: 900 };

// Runs in the page before the app: sharing the window gives a moving canvas, as a test browser
// can't share a real one, and every stream it gives is kept, so the test can see when it ends.
function fakeWindowSharing(isRefused: boolean): void {
  const streams: MediaStream[] = [];
  Reflect.set(window, 'rbsStreams', streams);
  navigator.mediaDevices.getDisplayMedia = () => {
    if (isRefused) return Promise.reject(new DOMException('Permission denied', 'NotAllowedError'));
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 240;
    const context = canvas.getContext('2d');
    if (context === null) throw new Error('No canvas');
    let left = 0;
    // A square moves every frame, so the recorder always has something to write.
    const paint = () => {
      left = (left + 4) % 320;
      context.fillStyle = 'white';
      context.fillRect(0, 0, 320, 240);
      context.fillStyle = 'blue';
      context.fillRect(left, 100, 40, 40);
      requestAnimationFrame(paint);
    };
    paint();
    const stream = canvas.captureStream(30);
    streams.push(stream);
    return Promise.resolve(stream);
  };
}

async function openStudio(page: Page): Promise<void> {
  await page.setViewportSize(WIDE);
  await openApp(page);
  await pickPreset(page, 'Studio');
}

function stage(page: Page) {
  return page.getByRole('region', { name: 'Stage' });
}

function statusBar(page: Page) {
  return page.getByRole('contentinfo', { name: 'Status' });
}

test('Record films the window until Stop recording, then saves a WebM file and stops sharing', async ({
  page,
}) => {
  await page.addInitScript(fakeWindowSharing, false);
  await openStudio(page);

  await stage(page).getByRole('button', { name: 'Record a live video' }).click();
  await expect(statusBar(page).getByText('Recording', { exact: true })).toBeVisible();
  await expect(stage(page).getByText('0:01')).toBeVisible();
  const download = page.waitForEvent('download');
  await stage(page).getByRole('button', { name: 'Stop recording' }).click();
  const file = await readFile(await (await download).path());

  expect((await download).suggestedFilename()).toBe('Recording.webm');
  expect(file.subarray(0, WEBM_START.length).equals(WEBM_START)).toBe(true);
  await expect.poll(() => readTrackStates(page)).toEqual([['ended']]);
  await expect(stage(page).getByRole('button', { name: 'Record a live video' })).toBeVisible();
});

test('saying no to sharing the window says recording did not start', async ({ page }) => {
  await page.addInitScript(fakeWindowSharing, true);
  await openStudio(page);

  await stage(page).getByRole('button', { name: 'Record a live video' }).click();

  await expect(notification(page, "Recording didn't start.")).toBeVisible();
  await expect(stage(page).getByRole('button', { name: 'Record a live video' })).toBeVisible();
});
