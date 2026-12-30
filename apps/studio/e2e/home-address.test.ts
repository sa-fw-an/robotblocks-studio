import { expect, test } from '@playwright/test';
import { addressHash, answerPicker, home, openApp, openAppAtPicker } from './app-page';
import { openSettings } from './settings-page';
import { workspace } from './workspace-page';

test('Continue from Home opens the project at its own address, and Back returns to Home', async ({
  page,
}) => {
  await openApp(page);
  await expect(workspace(page)).toBeVisible();
  expect(addressHash(page)).toMatch(/^#project\/.+/);

  await page.goBack();
  await expect(home(page)).toBeVisible();
  expect(addressHash(page)).toBe('#home');

  await page.goForward();
  await expect(home(page)).toHaveCount(0);
  await expect(workspace(page)).toBeVisible();
});

test('Back with Settings open goes to Home, and Settings is closed on the way back', async ({
  page,
}) => {
  await openApp(page);
  await openSettings(page);

  await page.goBack();
  await expect(home(page)).toBeVisible();
  await page.goForward();

  await expect(home(page)).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'Settings' })).toHaveCount(0);
});

test('on a first visit too, Back from the first project goes to Home', async ({ page }) => {
  await openAppAtPicker(page);
  await answerPicker(page, 'Music');

  await page.goBack();

  await expect(home(page)).toBeVisible();
});

test('a reload stays where it was: in the project, or at Home', async ({ page }) => {
  await openApp(page);
  const project = addressHash(page);

  await page.reload();
  await expect(workspace(page)).toBeVisible();
  await expect(home(page)).toHaveCount(0);
  expect(addressHash(page)).toBe(project);

  await page.getByRole('button', { name: 'Home', exact: true }).click();
  await page.reload();
  await expect(home(page)).toBeVisible();
});

test('Back from an example goes to Examples, then to Home', async ({ page }) => {
  await openApp(page);
  await page.goBack();
  await home(page)
    .getByRole('button', { name: /^Examples/ })
    .click();
  const examples = page.getByRole('dialog', { name: 'Examples' });
  await examples.getByRole('button', { name: 'Frere Jacques', exact: true }).click();
  await expect(home(page)).toHaveCount(0);

  await page.goBack();
  await expect(examples).toBeVisible();

  await page.goBack();
  await expect(examples).toHaveCount(0);
  await expect(home(page)).toBeVisible();
});
