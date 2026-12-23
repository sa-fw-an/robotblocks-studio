import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openApp } from './app-page';
import { chooseFromDropdown } from './dropdown-page';
import { openSettings, openSettingsSection } from './settings-page';
import { openTestProject } from './stage-page';
import { workspaceBlocks } from './workspace-page';

// Wide enough that the stage's buttons, the toolbar and the first blocks show beside Settings.
test.use({ viewport: { width: 1800, height: 900 } });

// More presses than Settings has controls, so Tab goes all the way round.
const TAB_PRESSES = 40;

type Point = { x: number; y: number };

// Playwright's own hover and click refuse a covered button, so the mouse goes to its middle by hand.
async function middleOf(part: Locator): Promise<Point> {
  const box = await part.boundingBox();
  if (box === null) throw new Error('This part is not on the page');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

function partsBehind(page: Page) {
  return [
    page.locator('.rbs-stage-card').getByRole('button', { name: 'Clear the stage' }),
    page.getByRole('button', { name: 'Help', exact: true }),
    page.getByRole('button', { name: 'Undo', exact: true }),
    workspaceBlocks(page).first(),
  ];
}

test('the stage, the toolbar and the blocks take no hover, click or drag from behind Settings', async ({
  page,
}) => {
  await openApp(page);
  await openTestProject(page, 'music-and-drawing.json');
  // The project has blocks this app doesn't know, and says so in a dialog.
  await page.getByRole('button', { name: 'OK, close' }).click();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  const spots = await Promise.all(partsBehind(page).map(middleOf));
  const block = workspaceBlocks(page).first();
  const blockPlace = await block.boundingBox();
  await openSettings(page);

  for (const spot of spots) {
    await page.mouse.move(spot.x, spot.y);
    await expect(page.locator('.rbs-window-parts :hover')).toHaveCount(0);
    await page.mouse.down();
    await page.mouse.move(spot.x + 30, spot.y + 30, { steps: 5 });
    await page.mouse.up();
    await page.mouse.click(spot.x, spot.y);
    await expect(page.locator('.rbs-window-parts :focus')).toHaveCount(0);
  }

  await expect(page.getByRole('dialog')).toHaveCount(1);
  await expect(page.locator('[role="menu"], [role="alertdialog"]')).toHaveCount(0);
  // The last press was on the page behind, and Escape still closes Settings.
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await block.boundingBox()).toEqual(blockPlace);
});

test('Tab stays out of what is behind Settings, and closing it gives the focus back', async ({
  page,
}) => {
  await openApp(page);
  const settings = await openSettings(page);
  await expect(settings.getByRole('searchbox')).toBeFocused();

  for (let press = 0; press < TAB_PRESSES; press += 1) {
    await page.keyboard.press('Tab');
    await expect(page.locator('.rbs-window-parts :focus')).toHaveCount(0);
  }

  await settings.getByRole('button', { name: 'Close settings' }).click();
  await expect(page.getByRole('button', { name: 'Settings', exact: true })).toBeFocused();
});

test('a dropdown and a dialog opened from Settings work over it', async ({ page }) => {
  await openApp(page);
  const settings = await openSettingsSection(page, 'General');
  await chooseFromDropdown(settings, 'Language', 'Español');
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await chooseFromDropdown(page.getByRole('dialog'), 'Idioma', 'English');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');

  await settings.getByRole('button', { name: 'Blocks and tools', exact: true }).click();
  await settings.getByRole('button', { name: 'Save as preset…' }).click();
  await expect(page.getByRole('dialog', { name: 'Save as preset' })).toBeVisible();
  await page.keyboard.press('Escape');

  await expect(settings.getByRole('button', { name: 'Save as preset…' })).toBeFocused();
});
