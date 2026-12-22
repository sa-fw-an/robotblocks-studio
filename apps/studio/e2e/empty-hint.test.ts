import { expect, test } from '@playwright/test';
import { openApp } from './app-page';
import { overlaps, readStageBox } from './stack-boxes';

for (const size of [
  { name: 'laptop', viewport: { width: 1280, height: 800 } },
  { name: 'tablet', viewport: { width: 1024, height: 768 } },
  { name: 'tablet held upright', viewport: { width: 768, height: 1024 } },
]) {
  test(`on a ${size.name} the empty workspace line is clear of the stage window`, async ({
    page,
  }) => {
    await page.setViewportSize(size.viewport);
    await openApp(page);
    const hint = page.getByText('Drag a block here, or open Examples.');
    await expect(hint).toBeVisible();

    const hintBox = await hint.boundingBox();
    const stage = await readStageBox(page);

    expect(hintBox !== null && overlaps(hintBox, stage)).toBe(false);
  });
}
