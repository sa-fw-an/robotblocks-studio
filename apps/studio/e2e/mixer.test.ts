import { expect, test } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { openExample } from './open-project-page';
import { showTool } from './tool-page';

test('the Mixer turns a stack down by keyboard, undoes it in one step, and shows a level that Mute empties', async ({
  page,
}) => {
  await openApp(page);
  await pickPreset(page, 'Music');
  await openExample(page, 'Frere Jacques');
  const mixer = await showTool(page, 'Mixer');
  const row = mixer.getByRole('listitem').first();
  const slider = row.getByRole('slider');
  await slider.focus();
  for (let press = 0; press < 5; press++) await page.keyboard.down('ArrowLeft');
  await page.keyboard.up('ArrowLeft');
  await expect(slider).toHaveValue('95');
  await page.keyboard.press('ControlOrMeta+z');
  await expect(slider).toHaveValue('100');

  const readLevel = () =>
    row
      .locator('[data-level-of]')
      .evaluate((bar: HTMLElement) => Number(bar.style.getPropertyValue('--mixer-level')));
  await mixer.getByRole('button', { name: 'Play', exact: true }).click();
  await expect.poll(readLevel).toBeGreaterThan(0);
  await row.getByRole('button', { name: /^Mute/ }).click();
  await expect.poll(readLevel).toBe(0);
});
