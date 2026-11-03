import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp, pickPreset } from './app-page';

// Narrower than any phone the app is checked at, so the Studio preset's toolbar pieces can't all fit.
const NARROW = { width: 320, height: 700 };
// So narrow that both of the Studio preset's movable pieces, the tour and add-file, move into More.
const NARROWEST = { width: 250, height: 700 };
const WIDE = { width: 1440, height: 900 };

function toolbar(page: Page) {
  return page.getByRole('banner', { name: 'Toolbar' });
}

// No toolbar button may stick out past the toolbar's edges (09 §3.2).
async function buttonsOutside(page: Page): Promise<string[]> {
  return toolbar(page).evaluate((bar) => {
    const edges = bar.getBoundingClientRect();
    const buttons = [...bar.querySelectorAll('button')].filter((button) => button.offsetWidth > 0);
    return buttons
      .filter((button) => {
        const box = button.getBoundingClientRect();
        return box.left < edges.left || box.right > edges.right;
      })
      .map((button) => button.getAttribute('aria-label') ?? button.textContent);
  });
}

test('on a wide window every toolbar piece fits, so there is no More button', async ({ page }) => {
  await page.setViewportSize(WIDE);
  await openApp(page);
  await pickPreset(page, 'Studio');

  await expect(toolbar(page).getByRole('button', { name: 'Take a tour' })).toBeVisible();
  await expect(toolbar(page).getByRole('button', { name: 'More' })).toHaveCount(0);
});

test('on a narrow window plugin pieces move into More, and every button stays inside the toolbar', async ({
  page,
}) => {
  await page.setViewportSize(NARROW);
  await openApp(page);
  await pickPreset(page, 'Studio');

  await expect(toolbar(page).getByRole('button', { name: 'More' })).toBeVisible();
  await expect(toolbar(page).getByRole('button', { name: 'Settings', exact: true })).toBeVisible();
  await expect(toolbar(page).getByRole('button', { name: 'Help' })).toBeVisible();
  expect(await buttonsOutside(page)).toEqual([]);
});

test('the add-file item in More opens the browser’s file picker, as its own button does', async ({
  page,
}) => {
  await page.setViewportSize(NARROWEST);
  await openApp(page);
  await pickPreset(page, 'Studio');

  await toolbar(page).getByRole('button', { name: 'More' }).click();
  const fileChooser = page.waitForEvent('filechooser');
  await page
    .getByRole('menu', { name: 'More' })
    .getByRole('menuitem', { name: 'Add a picture, sound or data file…' })
    .click();

  expect((await fileChooser).isMultiple()).toBe(false);
});

test('Take a tour in the More menu opens the tour, as its own button does', async ({ page }) => {
  await page.setViewportSize(NARROW);
  await openApp(page);
  await pickPreset(page, 'Studio');
  // A moved piece's button is not drawn at all; its More item calls the same act.
  await expect(toolbar(page).getByRole('button', { name: 'Take a tour' })).toHaveCount(0);

  await toolbar(page).getByRole('button', { name: 'More' }).click();
  await page
    .getByRole('menu', { name: 'More' })
    .getByRole('menuitem', { name: 'Take a tour' })
    .click();

  await expect(page.getByRole('dialog', { name: 'Welcome tour' })).toBeVisible();
});
