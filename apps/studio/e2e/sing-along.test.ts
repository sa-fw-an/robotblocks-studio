import { expect, test } from '@playwright/test';
import { openTool } from './tool-page';

test('a song is counted in, lights up word by word, plays on when Escape leaves full screen, and stops', async ({
  page,
}) => {
  const tool = await openTool(page, 'Sing-along');
  await tool.getByRole('button', { name: 'Add an example song' }).click();
  await expect(tool.getByText('Ready to sing.')).toBeVisible();
  await tool.getByRole('button', { name: 'Sing along' }).click();
  await expect(tool.getByText('Starts in 3')).toBeVisible();
  const lit = tool.locator('[data-state="lit"]');
  await expect(lit).toHaveText('Sing');
  await expect(lit).toHaveText('with');

  const fullScreen = tool.getByRole('button', { name: 'Full screen' });
  await fullScreen.click();
  const screen = page.locator('.sing-along-full');
  await expect(screen).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(screen).toHaveCount(0);
  await expect(tool.getByText('Singing.')).toBeVisible();
  await expect(fullScreen).toBeFocused();

  await tool.getByRole('button', { name: 'Stop' }).click();
  await expect(tool.locator('[data-state="lit"]')).toHaveCount(0);
});
