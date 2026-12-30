import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { answerPicker, home, openApp, openAppAtPicker } from './app-page';
import { notification } from './notification-page';
import { openSettings } from './settings-page';
import { workspace } from './workspace-page';

function hash(page: Page): string {
  return new URL(page.url()).hash;
}

test('Continue from Home opens the project at its own address, and Back returns to Home', async ({
  page,
}) => {
  await openApp(page);
  await expect(workspace(page)).toBeVisible();
  expect(hash(page)).toMatch(/^#project\/.+/);

  await page.goBack();
  await expect(home(page)).toBeVisible();
  expect(hash(page)).toBe('#home');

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
  const project = hash(page);

  await page.reload();
  await expect(workspace(page)).toBeVisible();
  await expect(home(page)).toHaveCount(0);
  expect(hash(page)).toBe(project);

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

test('a bookmark of a project that is not in this browser opens Home and says so', async ({
  page,
}) => {
  await openApp(page);
  await page.goto('about:blank');

  await page.goto('/#project/not-here');

  await expect(home(page)).toBeVisible();
  await expect(
    notification(
      page,
      "That project isn't in this browser. Projects stay in the browser they were made in.",
    ),
  ).toBeVisible();
});
