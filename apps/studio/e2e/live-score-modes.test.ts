import { expect, test } from '@playwright/test';
import { playIntoLiveScore } from './live-score-page';

test('the Live score opens in View, where a tapped note shows no edit buttons until Edit', async ({
  page,
}) => {
  const tool = await playIntoLiveScore(page);
  await expect(tool.getByRole('button', { name: 'View' })).toHaveAttribute('aria-pressed', 'true');
  const note = tool.locator('[data-staff="pitch"] .live-score-note[data-edit="pitch"]').first();

  await note.click();
  await expect(note).toHaveAttribute('aria-pressed', 'true');
  await expect(tool.getByRole('button', { name: 'Tie' })).toHaveCount(0);
  await tool.getByRole('button', { name: 'Edit' }).click();

  await expect(tool.getByRole('button', { name: 'Tie' })).toBeVisible();
});
