import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp } from './app-page';
import { middleOf } from './pointer-page';
import { chooseFromProjectMenu } from './project-menu-page';
import { turnOnPlugins } from './settings-page';
import { openTestProject } from './stage-page';
import { workspaceBlocks } from './workspace-page';

// More presses than the dialog box and Stop have controls, so Tab goes all the way round.
const TAB_PRESSES = 12;

function dialogBox(page: Page) {
  return page.getByRole('dialog', { name: 'Make a save point' });
}

function runControls(page: Page) {
  return page.getByRole('group', { name: 'Run controls' });
}

// Naming a save point is a dialog box. It opens while a program runs that never ends by itself.
async function askWhileRunning(page: Page): Promise<void> {
  await openApp(page);
  await turnOnPlugins(page, ['Save points']);
  await openTestProject(page, 'forever.json');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(runControls(page)).not.toHaveAttribute('data-state', 'stopped');
  await chooseFromProjectMenu(page, 'Save points…');
  await page.getByRole('button', { name: 'Make a save point' }).click();
  await expect(dialogBox(page)).toBeVisible();
}

test('behind a dialog box nothing takes a press but Stop', async ({ page }) => {
  await askWhileRunning(page);
  const blocks = await workspaceBlocks(page).count();
  const behind = [
    page.getByRole('button', { name: 'Undo', exact: true }),
    page.getByRole('button', { name: 'Help', exact: true }),
    workspaceBlocks(page).first(),
  ];
  // A press may still put the focus on a whole part of the window, like the toolbar, which does nothing.
  const pressed = page.locator('.rbs-window-parts :is(button, [role="treeitem"]):focus');
  // Playwright's own click refuses a blocked button, so the mouse goes to each middle by hand.
  for (const spot of await Promise.all(behind.map(middleOf))) {
    await page.mouse.click(spot.x, spot.y);
    await expect(pressed).toHaveCount(0);
  }
  await expect(page.getByRole('menu')).toHaveCount(0);
  await expect(workspaceBlocks(page)).toHaveCount(blocks);
  await expect(runControls(page)).not.toHaveAttribute('data-state', 'stopped');

  const stop = await middleOf(page.getByRole('button', { name: 'Stop', exact: true }));
  await page.mouse.click(stop.x, stop.y);

  await expect(runControls(page)).toHaveAttribute('data-state', 'stopped');
  await expect(dialogBox(page)).toBeVisible();
});

test('Tab goes round the dialog box and Stop only, and Escape gives the window back', async ({
  page,
}) => {
  await askWhileRunning(page);
  const behind = page.locator('.rbs-window-parts :focus:not([data-works-behind-dialog])');

  for (let press = 0; press < TAB_PRESSES; press += 1) {
    await page.keyboard.press('Tab');
    await expect(behind).toHaveCount(0);
  }
  // A press on the dim takes the focus away, and Escape still answers.
  await page.mouse.click(5, 400);
  await page.keyboard.press('Escape');

  await expect(dialogBox(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Help', exact: true }).click();
  await expect(page.getByRole('menu')).toBeVisible();
});
