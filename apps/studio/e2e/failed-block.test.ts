import { expect, test } from '@playwright/test';
import { openApp } from './app-page';
import { boxOf } from './pointer-page';
import { openTestProject } from './stage-page';
import { workspace } from './workspace-page';

// "This only works inside a switch." on one line is about 190 px; one word to a line is about 40 px.
const READABLE_BUBBLE_WIDTH = 120;

test('a failed block shows its words in a bubble wide enough to read, beside its slots, not over them', async ({
  page,
}) => {
  // "Show me" glides the view to the block; without motion every box is read where it rests.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openApp(page);
  // A case outside a switch fails at Play.
  await openTestProject(page, 'far-failure.json');
  await page.getByRole('button', { name: 'Play' }).click();
  await page
    .getByRole('contentinfo', { name: 'Status' })
    .getByRole('button', { name: 'Show me' })
    .click();
  const failed = workspace(page).getByRole('treeitem', { name: /^case 1,/ });

  const bubble = await boxOf(failed.locator('.rbs-failure'));
  const slot = await boxOf(failed.getByRole('button', { name: 'value: 1' }));

  expect(bubble.width).toBeGreaterThan(READABLE_BUBBLE_WIDTH);
  expect(bubble.x).toBeGreaterThanOrEqual(slot.x + slot.width);
});
