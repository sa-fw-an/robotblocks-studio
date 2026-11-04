import { expect, test } from '@playwright/test';
import { playIntoLiveScore, zoomInThrough } from './live-score-page';

test('scrolled past bar 1, the staff names repeat the key after the clef, on both staves', async ({
  page,
}) => {
  // The default test project is in D major on a grand staff: two sharps on each staff.
  const tool = await playIntoLiveScore(page);
  await zoomInThrough(tool, ['125%', '156%', '195%']);
  const frame = tool.locator('.live-score-scroll');
  const sharpsInName = tool.locator('.live-score-name [data-key-in-force] [data-alter="1"]');

  // At the start the key shows once, on the timeline; Follow may have scrolled during the run.
  await frame.evaluate((found) => {
    found.scrollLeft = 0;
  });
  await expect(sharpsInName).toHaveCount(0);
  await frame.evaluate((found) => {
    found.scrollLeft = found.scrollWidth;
  });

  await expect(sharpsInName).toHaveCount(4);
});
