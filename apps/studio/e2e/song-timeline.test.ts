import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { openExample } from './open-project-page';
import { showTool } from './tool-page';
import { workspaceBlocks } from './workspace-page';

// Its Start plays part 1 twice, part 2, then part 1.
async function openTimeline(page: Page): Promise<Locator> {
  await openApp(page);
  await pickPreset(page, 'Music');
  await openExample(page, 'Hot cross buns graphics');
  return showTool(page, 'Song timeline');
}

function boxNames(tool: Locator): Promise<string[]> {
  return tool.locator('.song-timeline-box-name').allInnerTexts();
}

async function middleOf(box: Locator): Promise<{ x: number; y: number }> {
  const place = await box.boundingBox();
  if (place === null) throw new Error('The box is not on the page');
  return { x: place.x + place.width / 2, y: place.y + place.height / 2 };
}

test('a box dragged to the front plays first, and one undo puts it back', async ({ page }) => {
  const tool = await openTimeline(page);
  const boxes = tool.getByRole('gridcell');
  await expect(boxes).toHaveCount(3);

  const from = await middleOf(boxes.nth(1));
  const to = await middleOf(boxes.nth(0));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x - 60, to.y, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => boxNames(tool)).toEqual(['part 2', 'part 1', 'part 1']);

  await tool.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(() => boxNames(tool)).toEqual(['part 1', 'part 2', 'part 1']);
});

test('Escape in the middle of a drag keeps the song and the window', async ({ page }) => {
  const tool = await openTimeline(page);
  const from = await middleOf(tool.getByRole('gridcell').nth(2));

  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x - 200, from.y, { steps: 5 });
  await page.keyboard.press('Escape');
  await page.mouse.up();

  await expect(tool).toBeVisible();
  expect(await boxNames(tool)).toEqual(['part 1', 'part 2', 'part 1']);
});

test('the playhead moves while the song plays', async ({ page }) => {
  const tool = await openTimeline(page);
  const playhead = tool.locator('.song-timeline-playhead');
  await expect(playhead).toBeHidden();

  await tool.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(playhead).toBeVisible();
  const before = (await playhead.boundingBox())?.x ?? 0;
  await expect.poll(async () => (await playhead.boundingBox())?.x ?? 0).toBeGreaterThan(before + 5);

  await tool.getByRole('button', { name: 'Stop' }).click();
  await expect(playhead).toBeHidden();
});

test('a part loops from the timeline, with the playhead inside it', async ({ page }) => {
  const tool = await openTimeline(page);
  const box = tool.getByRole('gridcell').nth(1);
  await box.click();

  await tool.getByRole('button', { name: 'Loop' }).click();

  await expect(page.getByText('Looping', { exact: true })).toBeVisible();
  const place = await box.boundingBox();
  await expect
    .poll(async () => (await tool.locator('.song-timeline-playhead').boundingBox())?.x ?? 0)
    .toBeGreaterThan(place?.x ?? Infinity);
});

test('Show its blocks brings them out from behind the tool', async ({ page }) => {
  await openApp(page);
  await pickPreset(page, 'Music');
  const tool = await showTool(page, 'Song timeline');
  await tool.getByRole('button', { name: 'Start a song' }).click();

  await tool.getByRole('button', { name: 'Show its blocks' }).click();

  const name = workspaceBlocks(page).and(page.getByRole('treeitem', { name: /^action part 1/ }));
  await expect
    .poll(async () => {
      const block = await name.boundingBox();
      const window = await tool.boundingBox();
      if (block === null || window === null) return false;
      return block.y > window.y + window.height || block.x > window.x + window.width;
    })
    .toBe(true);
});
