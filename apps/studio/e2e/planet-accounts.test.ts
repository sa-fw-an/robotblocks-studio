import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import {
  explorePlanet,
  fakePlanet,
  openWithPlanet,
  sendAsAna,
  signInWhenAsked,
} from './planet-page';

async function openSignIn(page: Page, planet: Locator): Promise<Locator> {
  await planet.getByRole('button', { name: 'Sign in' }).click();
  return page.getByRole('dialog', { name: 'Sign in to Planet' });
}

test('a new account shows its recovery code once, to copy or save as a file', async ({ page }) => {
  await fakePlanet(page, {
    '/account/signUp': { username: 'ana', token: 'token-1', recoveryCode: 'ABCD-EFGH' },
  });
  await openWithPlanet(page);
  const planet = await explorePlanet(page);
  const dialog = await openSignIn(page, planet);

  await dialog.getByRole('group').getByRole('button', { name: 'Create account' }).click();
  await sendAsAna(dialog);

  const code = page.getByRole('dialog', { name: 'Keep your recovery code' });
  await expect(code.getByRole('textbox', { name: 'Recovery code' })).toHaveValue('ABCD-EFGH');
  const download = page.waitForEvent('download');
  await code.getByRole('button', { name: 'Save as a file' }).click();
  expect((await download).suggestedFilename()).toBe('planet-ana.txt');
  await code.getByRole('button', { name: 'I saved it' }).click();
  await expect(planet.getByRole('button', { name: 'Your account' })).toHaveText('ana');
});

test('signing in lasts over a reload, and signing out ends it', async ({ page }) => {
  await fakePlanet(page, { '/account/signOut': { success: true } });
  await openWithPlanet(page);
  const planet = await explorePlanet(page);
  await openSignIn(page, planet);
  await signInWhenAsked(page);

  await page.reload();
  await planet.getByRole('button', { name: 'Your account' }).click();
  const account = page.getByRole('dialog', { name: 'Your account' });
  await expect(account.getByText('Signed in as ana')).toBeVisible();
  await account.getByRole('button', { name: 'Delete account' }).click();
  await page.keyboard.press('Escape');
  await expect(planet.getByRole('button', { name: 'Your account' })).toBeFocused();
  await planet.getByRole('button', { name: 'Your account' }).click();
  await account.getByRole('button', { name: 'Sign out' }).click();

  await expect(planet.getByText('You are signed out.')).toBeVisible();
  await expect(planet.getByRole('button', { name: 'Sign in' })).toBeVisible();
});
