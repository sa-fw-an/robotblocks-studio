import { expect, test } from '@playwright/test';
import { openApp } from './app-page';
import { inWorkspace, workspace } from './workspace-page';
import { middleOf, mouseDrag } from './pointer-page';
import { openTestProject } from './stage-page';

test('a value pulled out of a slot leaves a hole, and Play turns its block red', async ({
  page,
}) => {
  await openApp(page);
  await openTestProject(page, 'print-negative.json');
  const filled = workspace(page).getByRole('button', { name: 'number: 5' });

  await mouseDrag(page, await middleOf(filled), await inWorkspace(page, { x: 400, y: 300 }));

  const hole = workspace(page).getByRole('button', { name: 'number: empty' });
  await expect(hole).toHaveClass(/is-empty/);
  await expect(hole).toHaveText('');
  await page.getByRole('button', { name: 'Play' }).click();
  const negative = workspace(page).getByRole('treeitem', { name: /^− empty,/ });
  await expect(negative).toHaveClass(/is-failed/);
  await expect(negative.locator('.rbs-failure')).toHaveText("This can't be empty.");
});
