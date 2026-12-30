import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { home, openApp } from './app-page';
import { openExample } from './open-project-page';
import { chooseFromProjectMenu } from './project-menu-page';

const EXAMPLE = 'Turtle Graphics forward';

// An example kept in My projects, then a new project open, then Home with the example as a card.
async function openHomeWithExample(page: Page) {
  await openApp(page);
  await openExample(page, EXAMPLE);
  await chooseFromProjectMenu(page, 'New');
  await page.getByRole('button', { name: 'Home', exact: true }).click();
  await expect(home(page).getByRole('button', { name: new RegExp(`^${EXAMPLE}`) })).toBeVisible();
}

function moreButton(page: Page, title: string) {
  return home(page).getByRole('button', { name: `More for ${title}` });
}

test("a project card shows a picture of the project's blocks", async ({ page }) => {
  await openHomeWithExample(page);

  const card = home(page).getByRole('button', { name: new RegExp(`^${EXAMPLE}`) });

  await expect(card.locator('img')).toBeVisible();
});

test('a card far below the view gets its picture on scrolling to it, and keeps its size', async ({
  page,
}) => {
  await page.setViewportSize({ width: 400, height: 300 });
  await openHomeWithExample(page);
  const card = home(page).getByRole('button', { name: new RegExp(`^${EXAMPLE}`) });
  await expect(card.locator('img')).toHaveCount(0);
  const sizeBefore = await card.evaluate((element) => element.getBoundingClientRect().height);

  await card.scrollIntoViewIfNeeded();

  await expect(card.locator('img')).toBeVisible();
  expect(await card.evaluate((element) => element.getBoundingClientRect().height)).toBe(sizeBefore);
});

test("a card's More menu opens by keyboard and Escape closes it, giving the focus back", async ({
  page,
}) => {
  await openHomeWithExample(page);
  await moreButton(page, EXAMPLE).focus();

  await page.keyboard.press('Enter');
  const menu = page.getByRole('menu', { name: `More for ${EXAMPLE}` });
  await expect(menu.getByRole('menuitem').first()).toBeFocused();
  await page.keyboard.press('Escape');

  await expect(menu).toHaveCount(0);
  await expect(moreButton(page, EXAMPLE)).toBeFocused();
  await expect(home(page)).toBeVisible();
});

test('on a desktop the Home tiles share one row', async ({ page }) => {
  await openHomeWithExample(page);

  const tops = await home(page)
    .locator('.rbs-home-tile')
    .evaluateAll((tiles) => tiles.map((tile) => tile.getBoundingClientRect().top));

  expect(tops.length).toBeGreaterThan(1);
  expect(new Set(tops).size).toBe(1);
});
