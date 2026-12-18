import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openApp } from './app-page';
import { workspace } from './workspace-page';
import { PHONES, showView } from './phone-page';
import { openTestProject } from './stage-page';

// The failing stack sits this far down the world; scrolling stops this far short, so it shows near the top.
const FAR_FAILURE_Y = 2400;
const SCROLL_SHORT_BY = 100;

function statusBar(page: Page): Locator {
  return page.getByRole('contentinfo', { name: 'Status' });
}

function caseBlock(page: Page): Locator {
  return workspace(page).getByRole('treeitem', { name: /^case 1,/ });
}

// True when one box overlaps the other.
function isOverlapping(
  first: { x: number; y: number; width: number; height: number },
  second: { x: number; y: number; width: number; height: number },
): boolean {
  return (
    first.x < second.x + second.width &&
    second.x < first.x + first.width &&
    first.y < second.y + second.height &&
    second.y < first.y + first.height
  );
}

test('a failure far off screen: "Show me" expands it, brings it clear of the stage card and focuses it', async ({
  page,
}) => {
  await openApp(page);
  await openTestProject(page, 'far-failure-collapsed.json');
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(statusBar(page)).toContainText('Problem in case');

  await statusBar(page).getByRole('button', { name: 'Show me' }).click();

  await expect(caseBlock(page)).toBeFocused();
  await expect(caseBlock(page)).toBeInViewport({ ratio: 1 });
  await expect(statusBar(page).getByRole('button', { name: 'Show me' })).toHaveCount(0);
  const block = await caseBlock(page).boundingBox();
  const card = await page.locator('.rbs-stage-card').boundingBox();
  expect(block !== null && card !== null && isOverlapping(block, card)).toBe(false);
});

test('scrolling the failed block into view clears the notice', async ({ page }) => {
  await openApp(page);
  await openTestProject(page, 'far-failure.json');
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(statusBar(page)).toContainText('Problem in case');

  await page.locator('#rbs-workspace').hover({ position: { x: 200, y: 200 } });
  await page.mouse.wheel(0, FAR_FAILURE_Y - SCROLL_SHORT_BY);

  await expect(statusBar(page).getByRole('button', { name: 'Show me' })).toHaveCount(0);
});

for (const phone of PHONES.slice(0, 1)) {
  test.describe(`${phone.name} phone`, () => {
    test.use({ viewport: phone, hasTouch: true, isMobile: true });

    test('"Show me" in the Tools tab switches to the blocks and focuses the failed block', async ({
      page,
    }) => {
      await openApp(page);
      await openTestProject(page, 'far-failure.json');
      await page.getByRole('button', { name: 'Play' }).tap();
      await showView(page, 'Tools');
      // On a phone the status items sit in the Tools tab, above the tools list.
      const panels = page.getByRole('complementary', { name: 'Tools', exact: true });
      await expect(panels).toContainText('Problem in case');

      await panels.getByRole('button', { name: 'Show me' }).tap();

      await expect(page.getByRole('tab', { name: 'Blocks' })).toHaveAttribute(
        'aria-selected',
        'true',
      );
      await expect(caseBlock(page)).toBeFocused();
      await expect(caseBlock(page)).toBeInViewport({ ratio: 1 });
    });
  });
}
