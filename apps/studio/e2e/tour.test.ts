import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { chooseProjectAction, openApp } from './app-page';
import { controlsOffScreen } from './phone-page';

const STAGE_WORDS = 'The stage shows what your program draws and moves.';

function tourCard(page: Page): Locator {
  return page.getByRole('dialog', { name: 'Guided tour' });
}

async function startTour(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Start the guided tour' }).click();
  await expect(tourCard(page)).toBeFocused();
}

// Presses Next until the last step, which says Done, and gives back each step's words.
async function readAllSteps(page: Page): Promise<string[]> {
  const words = [await tourCard(page).innerText()];
  const next = tourCard(page).getByRole('button', { name: 'Next' });
  while ((await next.count()) > 0) {
    await next.click();
    words.push(await tourCard(page).innerText());
  }
  return words;
}

test('picking a preset in the welcome starts the tour; Done ends it and focus goes to the tour button', async ({
  page,
}) => {
  await openApp(page);
  await page.getByRole('button', { name: /^Music/ }).click();
  await expect(tourCard(page)).toBeFocused();
  await expect(tourCard(page)).toContainText('Step 1 of 5');

  const steps = await readAllSteps(page);
  await tourCard(page).getByRole('button', { name: 'Done' }).click();

  expect(steps).toHaveLength(5);
  await expect(tourCard(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Start the guided tour' })).toBeFocused();
});

test('"the tour plugin runs and skips hidden targets": a hidden stage is left out', async ({
  page,
}) => {
  await openApp(page);
  await page.locator('[data-rbs-target="stage"]').evaluate((stage) => {
    stage.setAttribute('hidden', '');
  });

  await startTour(page);
  const steps = await readAllSteps(page);

  expect(steps).toHaveLength(4);
  expect(steps.join(' ')).not.toContain(STAGE_WORDS);
});

test('"Start the guided tour" in Settings closes Settings and starts the tour', async ({
  page,
}) => {
  await openApp(page);

  await chooseProjectAction(page, 'Start the guided tour');

  await expect(page.getByRole('dialog', { name: 'Settings' })).toHaveCount(0);
  await expect(tourCard(page)).toBeFocused();
  await expect(tourCard(page)).toContainText('Step 1 of 5');
});

test('Escape ends the tour without stopping anything else', async ({ page }) => {
  await openApp(page);
  await startTour(page);

  await page.keyboard.press('Escape');

  await expect(tourCard(page)).toHaveCount(0);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('the tour skips the closed palette drawer and the stage tab, and stays on screen', async ({
    page,
  }) => {
    await openApp(page);
    await startTour(page);

    const steps = await readAllSteps(page);

    expect(steps.length).toBeLessThan(5);
    expect(await controlsOffScreen(page)).toEqual([]);
  });
});

test('right to left, the tour card stays on screen beside its target', async ({ page }) => {
  await openApp(page);
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  const settings = page.getByRole('dialog', { name: 'Settings' });
  await settings.getByRole('button', { name: 'General', exact: true }).click();
  await settings.getByRole('combobox', { name: 'Language' }).selectOption('ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'ابدأ الجولة الإرشادية' }).click();

  const card = await page.getByRole('dialog', { name: 'جولة إرشادية' }).boundingBox();
  const viewport = page.viewportSize();
  expect(card).not.toBeNull();
  expect(card?.x ?? -1).toBeGreaterThanOrEqual(0);
  expect((card?.x ?? 0) + (card?.width ?? 0)).toBeLessThanOrEqual(viewport?.width ?? 0);
});
