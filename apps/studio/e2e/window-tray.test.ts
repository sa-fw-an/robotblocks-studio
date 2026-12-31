import { expect, test } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { turnOnPlugins } from './settings-page';
import { showTool } from './tool-page';

test.beforeEach(async ({ page }) => {
  await openApp(page);
  await pickPreset(page, 'Music');
  await turnOnPlugins(page, ['Tempo', 'Meter']);
});

test('tools minimize to their own chips, come back in front with their work, and never cover the chips', async ({
  page,
}) => {
  const tempo = await showTool(page, 'Tempo');
  await tempo.getByRole('button', { name: 'Faster' }).click();
  const meter = await showTool(page, 'Meter');
  await tempo.getByRole('button', { name: 'Minimize' }).click();
  await meter.getByRole('button', { name: 'Minimize' }).click();
  const tray = page.getByRole('group', { name: 'Minimized windows' });
  await expect(tray.getByRole('button')).toHaveText(['Tempo', 'Meter']);
  await expect(tray.getByRole('button', { name: 'Bring back Meter' })).toBeFocused();

  await tray.getByRole('button', { name: 'Bring back Tempo' }).click();
  await expect(tempo).toBeFocused();
  await expect(tempo.getByRole('spinbutton', { name: 'Beats per minute' })).toHaveValue('99');
  await expect(meter).toBeHidden();

  await tempo.getByRole('button', { name: 'Maximize' }).click();
  await tray.getByRole('button', { name: 'Bring back Meter' }).click();
  await expect(meter).toBeVisible();
});

test('a stage in a bottom corner moves up while the tray shows, so the tray never covers it', async ({
  page,
}) => {
  const card = page.locator('#rbs-stage');
  await card.getByRole('heading', { name: 'Stage' }).focus();
  await page.keyboard.press('ArrowDown');
  await expect(card).toHaveAttribute('data-corner', 'bottom-right');
  // The stage glides into its new corner, so it is measured once the glide is over.
  await card.evaluate((element) =>
    Promise.all(element.getAnimations().map((glide) => glide.finished)),
  );
  const before = await card.boundingBox();
  const tempo = await showTool(page, 'Tempo');

  await tempo.getByRole('button', { name: 'Minimize' }).click();

  const tray = await page.getByRole('group', { name: 'Minimized windows' }).boundingBox();
  await expect.poll(async () => (await card.boundingBox())?.y).toBeLessThan(before?.y ?? 0);
  const after = await card.boundingBox();
  expect((after?.y ?? 0) + (after?.height ?? 0)).toBeLessThanOrEqual(tray?.y ?? 0);
});
