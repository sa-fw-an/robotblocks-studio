import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openApp } from './app-page';
import { workspace } from './workspace-page';
import { boxOf } from './pointer-page';
import { overlaps } from './stack-boxes';
import { openTestProject } from './stage-page';

const PHONE = { width: 360, height: 800 };

function statusBar(page: Page): Locator {
  return page.getByRole('contentinfo', { name: 'Status' });
}

function caseBlock(page: Page): Locator {
  return workspace(page).getByRole('treeitem', { name: /^case 1,/ });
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
  const block = await boxOf(caseBlock(page));
  const card = await boxOf(page.locator('.rbs-stage-card'));
  expect(overlaps(block, card)).toBe(false);
});

test.describe('on a phone', () => {
  test.use({ viewport: PHONE, hasTouch: true, isMobile: true });

  test('a block that fails after Play brings the blocks back with that block in view', async ({
    page,
  }) => {
    await openApp(page);
    await openTestProject(page, 'far-failure.json');

    await page.getByRole('button', { name: 'Play' }).tap();

    await expect(caseBlock(page)).toBeInViewport({ ratio: 1 });
    const blocksTab = page.getByRole('tab', { name: 'Blocks' });
    await expect(blocksTab).toHaveAttribute('aria-selected', 'true');
  });
});
