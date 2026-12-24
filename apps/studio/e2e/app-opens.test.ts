import { expect, test } from '@playwright/test';
import { answerPicker, home, intro, openAppAtPicker, presetPicker } from './app-page';
import { readStore, waitForStoredSettings } from './stored-settings-page';

test('the app opens with no errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/');

  await expect(page.locator('main')).toBeAttached();
  expect(errors).toEqual([]);
});

test('a first visit shows the intro, then the picker, then the blocks', async ({ page }) => {
  await page.goto('/');
  await expect(intro(page)).toBeVisible();
  await expect(intro(page).getByText('Make music and drawings with blocks')).toBeVisible();

  await intro(page).getByRole('button', { name: 'Skip' }).click();
  await expect(presetPicker(page)).toBeVisible();
  await presetPicker(page).getByRole('button', { name: 'Skip' }).click();

  await expect(presetPicker(page)).toHaveCount(0);
  await expect(home(page)).toHaveCount(0);
});

test('a reload while the picker shows opens the picker again, not Home under it', async ({
  page,
}) => {
  await openAppAtPicker(page);
  await waitForStoredSettings(page);

  await page.reload();

  await expect(presetPicker(page)).toBeVisible();
  await expect(home(page)).toHaveCount(0);
});

test('a later visit opens at Home; Continue goes to the blocks, and the app icon opens Home again', async ({
  page,
}) => {
  await openAppAtPicker(page);
  await answerPicker(page, 'Skip');
  // A named project, so Home has something to continue: a blank one has no Continue.
  await page.getByRole('button', { name: 'Untitled project, project menu' }).click();
  await page.getByLabel('Project name').fill('Waves');
  await page.getByLabel('Project name').press('Enter');
  await expect.poll(() => readStore(page, 'projects')).toContain('Waves');
  await waitForStoredSettings(page);
  await page.goto('/');
  await expect(intro(page)).toHaveCount(0);

  await home(page)
    .getByRole('button', { name: /Waves.*Continue/ })
    .click();
  await expect(home(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Home', exact: true }).click();

  await expect(home(page)).toBeVisible();
});

test('a later visit with only the first blocks shows no Continue, and New project has the focus', async ({
  page,
}) => {
  await openAppAtPicker(page);
  await answerPicker(page, 'Skip');
  await waitForStoredSettings(page);
  await page.goto('/');

  await expect(home(page).getByRole('button', { name: /New project/ })).toBeFocused();
  await expect(home(page).getByRole('button', { name: /Continue/ })).toHaveCount(0);
});
