import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { openExample } from './open-project-page';
import { showTool } from './tool-page';

async function openMixer(page: Page): Promise<Locator> {
  await openApp(page);
  await pickPreset(page, 'Music');
  await openExample(page, 'Frere Jacques');
  return showTool(page, 'Mixer');
}

test('the keyboard turns a stack down in the Mixer, and one undo turns it up again', async ({
  page,
}) => {
  const mixer = await openMixer(page);
  const slider = mixer.getByRole('listitem').first().getByRole('slider');

  await slider.focus();
  for (let press = 0; press < 5; press++) await page.keyboard.down('ArrowLeft');
  await page.keyboard.up('ArrowLeft');
  await expect(slider).toHaveValue('95');

  await page.keyboard.press('ControlOrMeta+z');
  await expect(slider).toHaveValue('100');
});

test("a playing stack's level moves, and Mute empties it", async ({ page }) => {
  const mixer = await openMixer(page);
  const row = mixer.getByRole('listitem').first();
  const readLevel = () =>
    row
      .locator('[data-level-of]')
      .evaluate((bar: HTMLElement) => Number(bar.style.getPropertyValue('--mixer-level')));

  await mixer.getByRole('button', { name: 'Play', exact: true }).click();
  await expect.poll(readLevel).toBeGreaterThan(0);
  await row.getByRole('button', { name: /^Mute/ }).click();
  await expect.poll(readLevel).toBe(0);
});
