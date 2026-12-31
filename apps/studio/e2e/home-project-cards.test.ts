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
