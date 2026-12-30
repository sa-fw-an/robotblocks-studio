import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { turnOnPlugins } from './settings-page';
import { showTool } from './tool-page';
import { readTrackStates } from './media-streams';

// A PNG file starts with these 8 bytes.
const PNG_START = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

// Runs in the page before the app: the camera is a canvas of a green plate with one red brick,
// and every stream the app is given is kept, so the test can see when it ends.
function fakeCamera(): void {
  const streams: MediaStream[] = [];
  Reflect.set(window, 'rbsStreams', streams);
  navigator.mediaDevices.getUserMedia = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 240;
    const context = canvas.getContext('2d');
    if (context === null) throw new Error('No canvas');
    context.fillStyle = 'green';
    context.fillRect(0, 0, 320, 240);
    context.fillStyle = 'red';
    context.fillRect(0, 0, 80, 30);
    const stream = canvas.captureStream(10);
    streams.push(stream);
    return Promise.resolve(stream);
  };
}

// A picture of a green plate with one red brick in its top left corner, as a PNG file.
async function brickPicture(page: Page): Promise<Buffer> {
  const url = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 160;
    const context = canvas.getContext('2d');
    if (context === null) throw new Error('No canvas');
    context.fillStyle = 'green';
    context.fillRect(0, 0, 320, 160);
    context.fillStyle = 'red';
    context.fillRect(0, 0, 40, 20);
    return canvas.toDataURL('image/png');
  });
  return Buffer.from(url.split(',')[1] ?? '', 'base64');
}

async function openScanner(page: Page): Promise<Locator> {
  await openApp(page);
  await pickPreset(page, 'Music');
  await turnOnPlugins(page, ['Camera', 'LEGO scanner']);
  return showTool(page, 'LEGO scanner');
}

async function choosePicture(page: Page, scanner: Locator): Promise<void> {
  const buffer = await brickPicture(page);
  await scanner
    .locator('input[type="file"]')
    .setInputFiles({ name: 'bricks.png', mimeType: 'image/png', buffer });
  await expect(scanner.getByText('The picture is scanned')).toBeVisible();
}

test('zoom in and out shows the percent and scans the picture again', async ({ page }) => {
  const scanner = await openScanner(page);
  await choosePicture(page, scanner);
  const zoom = scanner.getByRole('group', { name: 'Zoom' });

  await zoom.getByRole('button', { name: 'Zoom in' }).click();
  await expect(zoom.getByText('110%')).toBeVisible();
  await zoom.getByRole('button', { name: 'Zoom out' }).click();
  await zoom.getByRole('button', { name: 'Zoom out' }).click();

  await expect(zoom.getByText('90%')).toBeVisible();
  await expect(scanner.locator('[data-cell="0:0"]')).toHaveAttribute('aria-pressed', 'true');
});

test('a wide picture stays under the cells the scan read it into', async ({ page }) => {
  const scanner = await openScanner(page);
  await choosePicture(page, scanner);

  const picture = await scanner.locator('.lego-scanner-picture').boundingBox();
  const cells = await scanner.getByRole('group', { name: 'Notes', exact: true }).boundingBox();

  expect(cells?.height).toBeCloseTo(picture?.height ?? 0, 0);
});

test('Save as .png file saves the grid as a PNG picture', async ({ page }) => {
  const scanner = await openScanner(page);
  await choosePicture(page, scanner);

  await scanner.getByRole('button', { name: 'More actions' }).click();
  const download = page.waitForEvent('download');
  await scanner.getByRole('menuitem', { name: 'Save as .png file' }).click();
  const file = await readFile(await (await download).path());

  expect((await download).suggestedFilename()).toBe('bricks.png');
  expect(file.subarray(0, PNG_START.length).equals(PNG_START)).toBe(true);
});

// Opens the scanner with a stand-in camera and turns the live camera on.
async function openLiveCamera(page: Page): Promise<Locator> {
  await page.addInitScript(fakeCamera);
  const scanner = await openScanner(page);
  await scanner.getByRole('button', { name: 'Live camera' }).click();
  await expect(scanner.getByText('The camera is live')).toBeVisible();
  return scanner;
}

test('the live camera scans each frame, and Capture keeps one and lets go of the camera', async ({
  page,
}) => {
  const scanner = await openLiveCamera(page);

  await expect(scanner.locator('[data-cell="0:0"]')).toHaveAttribute('aria-pressed', 'true');
  await scanner.getByRole('button', { name: 'Capture' }).click();

  await expect(scanner.getByText('Picture captured')).toBeVisible();
  await expect.poll(() => readTrackStates(page)).toEqual([['ended']]);
});

test('closing the scanner while the camera is live lets go of the camera', async ({ page }) => {
  const scanner = await openLiveCamera(page);

  await scanner.getByRole('button', { name: /^Close/ }).click();

  await expect.poll(() => readTrackStates(page)).toEqual([['ended']]);
});
