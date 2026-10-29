import { expect, test } from '@playwright/test';
import { workspaceBlocks } from './app-page';
import { PHONES } from './phone-page';
import { openTool } from './tool-page';

// Snare: an action, a repeat, a note and a drum. Kick: an action, a note and a drum.
const DRUM_MACHINE_BLOCKS = 7;

test('split a ruler in Rhythm Maker, play it, save it as a drum machine, and undo it in one step', async ({
  page,
}) => {
  const tool = await openTool(page, 'Rhythm Maker');
  const blocksBefore = await workspaceBlocks(page).count();

  await tool.getByRole('button', { name: 'snare, piece 1, 1' }).click();
  await expect(tool.getByRole('button', { name: 'snare, piece 2, 1/2' })).toBeVisible();
  await tool.getByRole('button', { name: 'Play all' }).click();
  await expect(tool.locator('[data-state="playing"]').first()).toBeVisible();
  await tool.getByRole('button', { name: 'Stop', exact: true }).click();
  await expect(tool.getByRole('button', { name: 'Play all' })).toBeVisible();

  await tool.getByRole('button', { name: 'Save drum machine' }).click();
  await expect(workspaceBlocks(page)).toHaveCount(blocksBefore + DRUM_MACHINE_BLOCKS);
  await tool.press('Control+z');
  await expect(workspaceBlocks(page)).toHaveCount(blocksBefore);
});

for (const phone of PHONES) {
  test(`on an ${phone.name} phone the Rhythm Maker is a sheet whose rulers split by touch`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: phone.width, height: phone.height });
    const tool = await openTool(page, 'Rhythm Maker');
    const box = await tool.boundingBox();
    expect(box?.width).toBe(phone.width);

    await tool.getByRole('button', { name: 'kick, piece 1, 1' }).click();

    await expect(tool.getByRole('button', { name: 'kick, piece 2, 1/2' })).toBeVisible();
  });
}
