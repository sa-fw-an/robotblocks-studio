import { expect, test } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { openExample } from './open-project-page';
import { showTool } from './tool-page';

test('the keyboard sets the swing while the song plays, and undo and Back to 0 take it off', async ({
  page,
}) => {
  await openApp(page);
  await pickPreset(page, 'Music');
  await openExample(page, 'Frere Jacques');
  const groove = await showTool(page, 'Groove');
  const swing = groove.getByRole('slider', { name: 'Swing' });

  await groove.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(groove.getByRole('button', { name: 'Stop', exact: true })).toBeVisible();
  await swing.press('End');
  await expect(swing).toHaveValue('100');
  await page.keyboard.press('ControlOrMeta+z');
  await expect(swing).toHaveValue('0');

  await swing.press('PageUp');
  await expect(swing).not.toHaveValue('0');
  await groove.getByRole('button', { name: 'Back to 0' }).click();
  await expect(swing).toHaveValue('0');
});
