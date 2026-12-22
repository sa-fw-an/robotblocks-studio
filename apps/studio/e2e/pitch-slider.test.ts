import { expect, test } from '@playwright/test';
import { openTool } from './tool-page';
import { workspaceBlocks } from './workspace-page';

test('a recorded drag of the Pitch slider becomes a glide of notes', async ({ page }) => {
  const tool = await openTool(page, 'Pitch slider');
  const track = await tool.getByRole('slider', { name: 'Slider 1' }).boundingBox();
  if (track === null) throw new Error('The slider is not on the page');
  const across = track.x + track.width / 2;

  await tool.getByRole('button', { name: 'Record', exact: true }).click();
  await page.mouse.move(across, track.y + track.height / 2);
  await page.mouse.down();
  for (const part of [0.4, 0.3, 0.2]) {
    await page.mouse.move(across, track.y + track.height * part);
    await page.waitForTimeout(250);
  }
  await page.mouse.up();
  await tool.getByRole('button', { name: 'Stop recording' }).click();
  await tool.getByRole('button', { name: 'Make blocks' }).click();

  await expect(workspaceBlocks(page).filter({ hasText: 'glide' }).first()).toBeVisible();
  await expect(tool.getByRole('button', { name: 'Update blocks' })).toBeVisible();
});
