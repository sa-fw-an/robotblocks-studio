import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { boxOf, mouseDrag } from './pointer-page';
import { overlaps, readStageBox } from './stack-boxes';

// The window fills the page exactly: nothing sticks out to make the page scroll.
function pageOverflow(page: Page) {
  return page.evaluate(() => {
    const root = document.documentElement;
    return {
      sideways: root.scrollWidth - root.clientWidth,
      downwards: root.scrollHeight - root.clientHeight,
    };
  });
}

// True when the stage card's box and the workspace's trash, Home and zoom buttons meet.
async function cardMeetsButtons(page: Page): Promise<boolean> {
  const card = await boxOf(page.locator('.rbs-stage-card'));
  return overlaps(card, await boxOf(page.locator('.rbs-workspace-buttons')));
}

// Short windows first, where the stage card and the buttons have the least room.
const WINDOWS = [
  { width: 1366, height: 600 },
  { width: 1024, height: 520 },
  { width: 640, height: 500 },
  { width: 800, height: 1000 },
  { width: 1280, height: 720 },
];

test('at every window size nothing sticks out, and the stage card clears the workspace buttons', async ({
  page,
}) => {
  await openApp(page);
  for (const preset of ['Skip', 'Art']) {
    await pickPreset(page, preset);
    for (const size of WINDOWS) {
      const where = `${preset}, ${size.width} × ${size.height}`;
      await page.setViewportSize(size);
      await expect.poll(() => cardMeetsButtons(page), where).toBe(false);
      expect(await pageOverflow(page), where).toEqual({ sideways: 0, downwards: 0 });
    }
  }
  const header = await boxOf(page.locator('.rbs-stage-card .rbs-card-header'));
  const from = { x: header.x + 40, y: header.y + header.height / 2 };
  await mouseDrag(page, from, { x: from.x, y: 2000 });
  expect(await cardMeetsButtons(page), 'the card dragged down').toBe(false);
});

test('the empty workspace line is clear of the stage window', async ({ page }) => {
  await openApp(page);
  const hint = page.getByText('Drag a block here, or open Examples.');
  for (const size of [
    { width: 1280, height: 800 },
    { width: 1024, height: 768 },
    { width: 768, height: 1024 },
  ]) {
    await page.setViewportSize(size);
    await expect(hint).toBeVisible();
    await expect
      .poll(async () => overlaps(await boxOf(hint), await readStageBox(page)), `${size.width} px`)
      .toBe(false);
  }
});
