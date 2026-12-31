import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { answerPicker, openAppAtPicker } from './app-page';
import { overlaps, readStackBoxes, readStageBox } from './stack-boxes';
import { workspaceBlocks } from './workspace-page';

const TABLET_WINDOW = { width: 1024, height: 768 };
const PHONE_WINDOW = { width: 390, height: 844 };

// Starter draws the biggest blocks.
async function openFirstBlocks(page: Page): Promise<void> {
  await openAppAtPicker(page);
  await answerPicker(page, 'Starter');
  await expect(workspaceBlocks(page).first()).toHaveAccessibleName(/^start/);
}

test('on a tablet the first blocks are clear of the stage window', async ({ page }) => {
  await page.setViewportSize(TABLET_WINDOW);
  await openFirstBlocks(page);
  const stage = await readStageBox(page);
  const boxes = await readStackBoxes(page);
  expect(boxes).toHaveLength(1);
  expect(boxes.filter((box) => overlaps(box, stage))).toEqual([]);
});

test('on a phone the first blocks are whole on the Blocks tab', async ({ page }) => {
  await page.setViewportSize(PHONE_WINDOW);
  await openFirstBlocks(page);

  const [box] = await readStackBoxes(page);

  expect(box?.x).toBeGreaterThanOrEqual(0);
  expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(PHONE_WINDOW.width);
});
