import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp, waitForStillPage } from './app-page';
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

// How far along each toolbar button is, in px.
function buttonPlaces(page: Page): Promise<number[]> {
  return toolbar(page).evaluate((bar) =>
    [...bar.querySelectorAll('button')]
      .filter((button) => button.offsetWidth > 0)
      .map((button) => Math.round(button.getBoundingClientRect().left)),
  );
}

test('no toolbar button moves when a run starts', async ({ page }) => {
  await openWithAsk(page, WIDE);
  await openExample(page, 'Hot Cross Buns');
  for (const size of [WIDE, { width: 768, height: 1024 }, { width: 640, height: 360 }]) {
    await page.setViewportSize(size);
    await waitForStillPage(page);
    const before = await buttonPlaces(page);
    await toolbar(page).getByRole('button', { name: 'Play' }).click();
    const stop = toolbar(page).getByRole('button', { name: 'Stop' });
    await expect(stop).toBeEnabled();
    expect(await buttonPlaces(page), `${size.width} px wide`).toEqual(before);
    await stop.click();
    await expect(toolbar(page).getByRole('button', { name: 'Play' })).toBeEnabled();
  }
});

test('on a narrow window Ask moves into More and still opens, and every button stays inside the toolbar', async ({
  page,
}) => {
  await openWithAsk(page, WIDE);
  const more = toolbar(page).getByRole('button', { name: 'More' });
  await expect(toolbar(page).getByRole('button', { name: 'Ask AI' })).toBeVisible();
  await expect(more).toHaveCount(0);

  await page.setViewportSize(NARROW);
  await expect(more).toBeVisible();
  await expect(toolbar(page).getByRole('button', { name: 'Settings', exact: true })).toBeVisible();
  await expect(toolbar(page).getByRole('button', { name: 'Help' })).toBeVisible();
  expect(await buttonsOutside(page)).toEqual([]);
  await more.click();
  await page.getByRole('menu', { name: 'More' }).getByRole('menuitem', { name: 'Ask AI' }).click();
  await expect(page.getByRole('dialog', { name: 'Ask', exact: true })).toBeVisible();
});
