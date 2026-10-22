import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { chooseProjectAction, openApp, paletteBlock, workspace } from './app-page';

const SERIOUS = ['serious', 'critical'];

// Lists each serious failure with the elements it was found on, so a failing test says what to fix.
async function seriousFailures(page: Page): Promise<string[]> {
  // A panel that is still fading in has faded colours, so wait until nothing moves.
  await page.waitForFunction(() =>
    document.getAnimations().every((animation) => animation.playState !== 'running'),
  );
  const results = await new AxeBuilder({ page }).analyze();
  return results.violations
    .filter((violation) => SERIOUS.includes(violation.impact ?? ''))
    .map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.html).join(' | ')}`);
}

const DONE_WHEN = 'Zero serious accessibility failures in automated checks.';

async function chooseTheme(page: Page, theme: string): Promise<void> {
  await page.getByRole('button', { name: 'Settings' }).click();
  const settings = page.getByRole('dialog', { name: 'Settings' });
  await settings.getByText('Look and size', { exact: true }).click();
  // The new theme comes in with a reveal, so the choice is ticked a frame after the click.
  const choice = settings.getByRole('radio', { name: theme, exact: true });
  await choice.click({ force: true });
  await expect(choice).toBeChecked();
  await page.keyboard.press('Escape');
}

for (const theme of ['Light', 'Dark', 'High contrast']) {
  test(`${DONE_WHEN} (main screen with blocks, ${theme})`, async ({ page }) => {
    await openApp(page);
    await chooseTheme(page, theme);
    await paletteBlock(page, 'repeat 4').click();
    await expect(workspace(page).getByRole('treeitem')).toHaveCount(1);

    expect(await seriousFailures(page)).toEqual([]);
  });
}

test(`${DONE_WHEN} (settings)`, async ({ page }) => {
  await openApp(page);
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();

  expect(await seriousFailures(page)).toEqual([]);
});

test(`${DONE_WHEN} (My Projects)`, async ({ page }) => {
  await openApp(page);
  await chooseProjectAction(page, 'My projects…');
  await expect(page.getByRole('dialog', { name: 'My Projects' })).toBeVisible();

  expect(await seriousFailures(page)).toEqual([]);
});

test(`${DONE_WHEN} (plugins screen with a question)`, async ({ page }) => {
  await openApp(page);
  await chooseProjectAction(page, 'Plugins and presets…');
  await page.getByRole('switch', { name: 'Sound' }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();

  expect(await seriousFailures(page)).toEqual([]);
});

test(`${DONE_WHEN} (an open picker)`, async ({ page }) => {
  await openApp(page);
  await paletteBlock(page, 'repeat 4').click();
  await workspace(page).getByRole('button', { name: 'times: 4' }).click();
  await expect(page.getByRole('dialog', { name: 'times' })).toBeVisible();

  expect(await seriousFailures(page)).toEqual([]);
});
