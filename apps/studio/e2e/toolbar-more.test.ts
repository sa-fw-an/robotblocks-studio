import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp, waitForStillPage } from './app-page';
import { openTour } from './help-page';
import { openExample } from './open-project-page';
import { fakeConnection } from './server-page';
import { turnOnPlugins } from './settings-page';

// So narrow that Ask, the one plugin button in the toolbar, moves into More. A 320 px phone still fits it.
const NARROW = { width: 250, height: 700 };
const WIDE = { width: 1440, height: 900 };

function toolbar(page: Page) {
  return page.getByRole('banner', { name: 'Toolbar' });
}

async function openWithAsk(page: Page, size: { width: number; height: number }): Promise<void> {
  // Ask shows only while a server offers it.
  await fakeConnection(page, ['ai']);
  await openApp(page);
  await turnOnPlugins(page, ['Ask']);
  await page.setViewportSize(size);
}

// No toolbar button may stick out past the toolbar's edges.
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
  await openWithAsk(page, WIDE);

  await expect(toolbar(page).getByRole('button', { name: 'Ask AI' })).toBeVisible();
  await expect(toolbar(page).getByRole('button', { name: 'More' })).toHaveCount(0);
});

test('the buttons at the end show their words while the toolbar has room, and only icons on a phone', async ({
  page,
}) => {
  await openWithAsk(page, WIDE);
  const settings = toolbar(page).getByRole('button', { name: 'Settings', exact: true });
  await expect(settings.getByText('Settings')).toBeVisible();
  await expect(toolbar(page).getByText('Ask AI')).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });

  await expect(settings).toBeVisible();
  await expect(settings.getByText('Settings')).toBeHidden();
  expect(await buttonsOutside(page)).toEqual([]);
});

test('Play shows its word on a wide window and on a phone, where the run buttons have their own row', async ({
  page,
}) => {
  await openApp(page);
  const play = toolbar(page).getByRole('button', { name: 'Play' });

  for (const size of [WIDE, { width: 390, height: 844 }]) {
    await page.setViewportSize(size);
    await expect(play.getByText('Play')).toBeVisible();
  }
});

// How far along each toolbar button is, in px.
function buttonPlaces(page: Page): Promise<number[]> {
  return toolbar(page).evaluate((bar) =>
    [...bar.querySelectorAll('button')]
      .filter((button) => button.offsetWidth > 0)
      .map((button) => Math.round(button.getBoundingClientRect().left)),
  );
}

for (const size of [WIDE, { width: 768, height: 1024 }, { width: 640, height: 360 }]) {
  test(`no toolbar button moves when a run starts, ${size.width} px wide`, async ({ page }) => {
    await openWithAsk(page, size);
    await openExample(page, 'Hot Cross Buns');
    await waitForStillPage(page);
    const before = await buttonPlaces(page);

    await toolbar(page).getByRole('button', { name: 'Play' }).click();

    await expect(toolbar(page).getByRole('button', { name: 'Stop' })).toBeEnabled();
    expect(await buttonPlaces(page)).toEqual(before);
  });
}

test('on a narrow window plugin pieces move into More, and every button stays inside the toolbar', async ({
  page,
}) => {
  await openWithAsk(page, NARROW);

  await expect(toolbar(page).getByRole('button', { name: 'More' })).toBeVisible();
  await expect(toolbar(page).getByRole('button', { name: 'Settings', exact: true })).toBeVisible();
  await expect(toolbar(page).getByRole('button', { name: 'Help' })).toBeVisible();
  expect(await buttonsOutside(page)).toEqual([]);
});

test('the Ask item in More opens Ask, as its own button does', async ({ page }) => {
  await openWithAsk(page, NARROW);

  await toolbar(page).getByRole('button', { name: 'More' }).click();
  await page.getByRole('menu', { name: 'More' }).getByRole('menuitem', { name: 'Ask AI' }).click();

  await expect(page.getByRole('dialog', { name: 'Ask', exact: true })).toBeVisible();
});

test('Take a tour in the Help menu opens the tour, even on a narrow window', async ({ page }) => {
  await page.setViewportSize(NARROW);
  await openApp(page);

  await openTour(page);

  await expect(page.getByRole('dialog', { name: 'Welcome tour' })).toBeVisible();
});
