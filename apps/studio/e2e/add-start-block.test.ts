import { expect, test } from '@playwright/test';
import { openApp } from './app-page';
import { workspaceBlocks } from './workspace-page';

test('Play in an empty project offers a Start block, and the next Play runs it', async ({
  page,
}) => {
  await openApp(page);
  const play = page.getByRole('button', { name: 'Play', exact: true });
  await play.click();

  await page.getByRole('button', { name: 'Add a Start block' }).click();

  await expect(workspaceBlocks(page)).toHaveCount(1);
  await expect(workspaceBlocks(page).first()).toBeInViewport();
  await expect(play).toBeFocused();
  await play.click();
  const runControls = page.getByRole('group', { name: 'Run controls' });
  await expect(runControls.getByText('Play needs a Start block.')).toHaveCount(0);
});
