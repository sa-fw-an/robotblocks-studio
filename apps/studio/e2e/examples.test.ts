import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { chooseProjectAction, openApp } from './app-page';
import { countDrawnPixels, readRecording, recordSoundAndDrawing } from './stage-page';

const PHONE = { width: 390, height: 844 };

// Picks an example and waits until it is open and the dialogs have gone.
async function openExample(page: Page, title: string): Promise<void> {
  await chooseProjectAction(page, 'Examples…');
  const examples = page.getByRole('dialog', { name: 'Examples' });
  await examples.getByRole('button', { name: title, exact: true }).click();
  await expect(page.locator('.rbs-title-name')).toHaveText(title);
}

async function expectDialogsClosed(page: Page): Promise<void> {
  await expect(page.getByRole('dialog', { name: 'Examples' })).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'Settings' })).toHaveCount(0);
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
