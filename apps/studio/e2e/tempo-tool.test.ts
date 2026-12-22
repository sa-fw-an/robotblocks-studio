import { expect, test } from '@playwright/test';
import { openTool } from './tool-page';
import { workspaceBlocks } from './workspace-page';

test('Alt+Enter plays and stops the Tempo tool, and its keys change the tempo as soon as it opens', async ({
  page,
}) => {
  const tempo = await openTool(page, 'Tempo');

  await page.keyboard.press('ArrowUp');
  await expect(tempo.getByRole('spinbutton', { name: 'Beats per minute' })).toHaveValue('91');
  await page.keyboard.press('Alt+Enter');
  await expect(tempo.getByRole('button', { name: 'Stop' })).toBeVisible();
  await page.keyboard.press('Alt+Enter');
  await expect(tempo.getByRole('button', { name: 'Play' })).toBeVisible();
});

test('the live link changes the tempo block it made, and adds no second one', async ({ page }) => {
  const tempo = await openTool(page, 'Tempo');
  await tempo.getByRole('button', { name: 'Make blocks' }).click();
  const count = await workspaceBlocks(page).count();

  await tempo.getByRole('switch', { name: 'Live link to the program' }).check();
  await tempo.getByRole('button', { name: 'Faster' }).click();

  await expect(workspaceBlocks(page).filter({ hasText: '99' })).toHaveCount(1);
  await tempo.getByRole('button', { name: 'Update blocks' }).click();
  await expect(workspaceBlocks(page)).toHaveCount(count);
});

test('opening Tempo shows no tip over its first metronome', async ({ page }) => {
  const tempo = await openTool(page, 'Tempo');
  const play = tempo.getByRole('button', { name: 'Play' });

  await expect(play).not.toBeFocused();
  const tip = play.evaluate((button) => getComputedStyle(button, '::after').visibility);

  expect(await tip).toBe('hidden');
});

test('the tempo number is as big on a phone as on a computer', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const tempo = await openTool(page, 'Tempo');

  await expect(tempo.getByRole('spinbutton', { name: 'Beats per minute' })).toHaveCSS(
    'font-size',
    '36px',
  );
});
