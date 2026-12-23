import { expect, test } from '@playwright/test';
import { openApp } from './app-page';
import { choosePalette, cornerOf, dragBlock } from './palette-page';
import { waitForRunToEnd } from './stage-page';
import { START_MOUTH, workspaceBlocks } from './workspace-page';

const RUN_TIMEOUT = 10_000;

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
  const runControls = page.getByRole('group', { name: 'Run controls' });
  await expect(runControls.getByText('Play needs a Start block.')).toHaveCount(0);

  // A second of waiting inside it, long enough to see the program run.
  await choosePalette(page, 'Extras');
  const corner = await cornerOf(workspaceBlocks(page).first());
  await dragBlock(page, 'wait 1', { x: corner.x + START_MOUTH.x, y: corner.y + START_MOUTH.y });
  await play.click();
  await waitForRunToEnd(page, RUN_TIMEOUT);
});
