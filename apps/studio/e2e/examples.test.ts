import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { expectSettingsClosed, openApp, openExample, pickPreset } from './app-page';
import {
  countDrawnPixels,
  openTestProject,
  readRecording,
  recordSoundAndDrawing,
} from './stage-page';

const PHONE = { width: 390, height: 844 };

async function expectDialogsClosed(page: Page): Promise<void> {
  await expect(page.getByRole('dialog', { name: 'Examples' })).toHaveCount(0);
  await expectSettingsClosed(page);
}

test('picking an example opens it as a new project and closes Examples and Settings', async ({
  page,
}) => {
  await openApp(page);

  await openExample(page, 'Frere Jacques');

  await expectDialogsClosed(page);
});

test.describe('on a phone', () => {
  test.use({ viewport: PHONE, hasTouch: true });

  test('picking an example closes Examples and Settings there too', async ({ page }) => {
    await openApp(page);

    await openExample(page, 'Frere Jacques');

    await expectDialogsClosed(page);
  });
});

// Musical tree plays the default synth, whose notes start oscillators the page can count.
test('an example picked from Examples plays its notes and draws on Play', async ({ page }) => {
  await recordSoundAndDrawing(page);
  await openApp(page);
  await openExample(page, 'Musical tree');
  await expectDialogsClosed(page);

  await page.getByRole('button', { name: 'Play', exact: true }).click();

  await expect.poll(async () => (await readRecording(page)).noteStarts.length).toBeGreaterThan(0);
  await expect.poll(() => countDrawnPixels(page)).toBeGreaterThan(0);
});

// Coin flip's avatars hold pictures, kept as files beside the example (05 §7.1).
// Studio has media on already, so the thumbnails are drawn the moment the example shows.
test("an example's pictures open with it and show as thumbnails in their file slots", async ({
  page,
}) => {
  await openApp(page);
  await pickPreset(page, 'Studio');

  await openExample(page, 'Coin flip');

  const thumbnail = page.locator('.rbs-surface .rbs-file-thumbnail').first();
  await expect(thumbnail).toBeVisible();
  const width = await thumbnail.evaluate((image: HTMLImageElement) => image.naturalWidth);
  expect(width).toBeGreaterThan(0);
});

// Grand staff only shows a staff grid, so every drawn pixel is the grid; Zelda shows no grid.
test("opening an example gives a fresh stage, without the last project's staff grid", async ({
  page,
}) => {
  await openApp(page);
  await openTestProject(page, 'grand-staff.json');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect.poll(() => countDrawnPixels(page)).toBeGreaterThan(0);

  await openExample(page, 'Zelda');

  await expect.poll(() => countDrawnPixels(page)).toBe(0);
});
