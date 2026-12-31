import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openApp, pickPreset, waitForStillPage } from './app-page';
import { openTour } from './help-page';
import {
  bottomBar,
  controlsOffScreen,
  dialogsThatDontFit,
  openPalettes,
  overlappingToolbarParts,
  roundedBox,
  showView,
  sidewaysOverflow,
  smallControls,
  smallTextBoxes,
} from './phone-page';
import { touchSwipe } from './pointer-page';
import { chooseFromProjectMenu, projectMenuButton } from './project-menu-page';
import { chooseSettingsSection, openPluginsPage, openSettings } from './settings-page';

// The narrower of the two phones the app is checked at, and a phone held sideways.
const UPRIGHT = { width: 360, height: 800 };
const SIDEWAYS = { width: 844, height: 390 };
// A picked Settings page's heading sits under the header, the search box and the sections' dropdown.
const PAGE_TOP_MOST_PX = 240;
// Sideways, the bottom bar is one 44 px touch target and its top line.
const SHORT_BAR_MOST_PX = 46;
// The side padding of a dialog that fills a phone's screen.
const DIALOG_GUTTER_PX = 16;
// The tails of letters may reach a pixel under the last line; a cut line hides far more.
const LEAST_CUT_PX = 5;

// The Studio preset has every plugin, so every toolbar button and Settings section shows.
async function openStudio(page: Page): Promise<void> {
  await openApp(page);
  await pickPreset(page, 'Studio');
}

async function expectFits(page: Page, where: string): Promise<void> {
  await waitForStillPage(page);
  expect(await sidewaysOverflow(page), where).toBe(0);
  expect(await dialogsThatDontFit(page), where).toEqual([]);
  expect(await smallControls(page), where).toEqual([]);
  expect(await controlsOffScreen(page), where).toEqual([]);
  expect(await smallTextBoxes(page), where).toEqual([]);
}

async function openFullScreenDialog(page: Page, action: string, title: string): Promise<Locator> {
  await chooseFromProjectMenu(page, action);
  const dialog = page.getByRole('dialog', { name: title, exact: true });
  await expect(dialog).toBeVisible();
  // It rises into place first, so the check waits for the rise to end.
  await expect.poll(() => roundedBox(dialog)).toEqual({ x: 0, y: 0, ...page.viewportSize() });
  return dialog;
}

async function checkViews(page: Page): Promise<void> {
  await openStudio(page);
  expect(await overlappingToolbarParts(page)).toEqual([]);
  for (const view of ['Blocks', 'Stage', 'Tools'] as const) {
    await showView(page, view);
    await expectFits(page, view);
  }
  await openPalettes(page);
  await expectFits(page, 'Palettes');
  await showView(page, 'Blocks');
  await projectMenuButton(page).tap();
  await expect(page.getByRole('textbox', { name: 'Project name' })).toBeFocused();
  await expectFits(page, 'Project menu');
}

async function checkSettings(page: Page): Promise<void> {
  await openStudio(page);
  const settings = await openSettings(page);
  await expect(settings).toBeVisible();
  const names = await page.locator('.rbs-settings-sections button').allTextContents();
  expect(names).toContain('Look and size');
  for (const name of names) {
    await chooseSettingsSection(settings, name);
    const heading = settings.getByRole('heading', { name, level: 3 });
    // The page slides up into place first, so the check waits for it to settle.
    await expect
      .poll(async () => (await roundedBox(heading)).y, name)
      .toBeLessThan(PAGE_TOP_MOST_PX);
    await expectFits(page, name);
  }
}

async function checkDialogs(page: Page, width: number): Promise<void> {
  await openStudio(page);
  await openTour(page);
  await expect(page.getByRole('dialog', { name: 'Welcome tour' })).toBeVisible();
  await expectFits(page, 'Tour');
  await page.getByRole('button', { name: 'Close the tour' }).click();
  const myProjects = await openFullScreenDialog(page, 'Open…', 'My Projects');
  await expectFits(page, 'My Projects');
  await myProjects.press('Escape');
  const examples = await openFullScreenDialog(page, 'Examples…', 'Examples');
  await expectFits(page, 'Examples');
  const cards = await roundedBox(examples.getByRole('list').first());
  expect(cards.x).toBeGreaterThanOrEqual(DIALOG_GUTTER_PX);
  expect(width - cards.x - cards.width).toBe(cards.x);
  await examples.getByRole('button', { name: 'Frere Jacques', exact: true }).click();
  const words = page.locator('.rbs-title-words');
  await expect(words).toHaveText('Frere Jacques');
  const hidden = await words.evaluate((title) => title.scrollHeight - title.clientHeight);
  expect(hidden).toBeLessThan(LEAST_CUT_PX);
}

for (const viewport of [UPRIGHT, SIDEWAYS]) {
  test.describe(`phone, ${viewport.width} × ${viewport.height}`, () => {
    test.use({ viewport, hasTouch: true, isMobile: true });

    test('every view, the palettes and the project menu fit, with full touch targets', ({ page }) =>
      checkViews(page));

    test('every Settings section fits and opens at its top', ({ page }) => checkSettings(page));

    test('My Projects, Examples and the tour fill the screen, and an opened title shows whole', ({
      page,
    }) => checkDialogs(page, viewport.width));
  });
}

test.describe('phone, moving the page', () => {
  test.use({ viewport: UPRIGHT, hasTouch: true, isMobile: true });

  test('Settings › Blocks and tools never slides sideways, and scrolls to its last switch', async ({
    page,
  }) => {
    await openStudio(page);
    const settings = await openPluginsPage(page);
    await expect(settings).toHaveCSS('opacity', '1');
    const search = settings.getByRole('searchbox', { name: 'Find a plugin' });
    const box = await roundedBox(search);
    const y = box.y + box.height / 2;
    const touches = await page.context().newCDPSession(page);
    await touchSwipe(touches, { x: UPRIGHT.width - 40, y }, { x: 40, y });
    expect((await roundedBox(search)).x).toBeGreaterThanOrEqual(DIALOG_GUTTER_PX);
    const lastSwitch = settings.getByRole('switch').last();
    await lastSwitch.scrollIntoViewIfNeeded();
    await expect(lastSwitch).toBeInViewport();
  });
});

test.describe('phone held sideways', () => {
  test.use({ viewport: SIDEWAYS, hasTouch: true, isMobile: true });

  test('the run controls share the toolbar row, and the bottom bar is one touch target high', async ({
    page,
  }) => {
    await openStudio(page);
    const play = await roundedBox(page.getByRole('button', { name: 'Play', exact: true }));
    const settings = await roundedBox(page.getByRole('button', { name: 'Settings', exact: true }));
    expect(play.y).toBe(settings.y);
    expect((await roundedBox(bottomBar(page))).height).toBeLessThanOrEqual(SHORT_BAR_MOST_PX);
  });
});
