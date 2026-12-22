import { expect, test } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { showView } from './phone-page';
import { openToolsList, toolTitles } from './tool-page';

test('with no tool on, the tools list says so, and Turn on tools opens Settings at the Tools plugins', async ({
  page,
}) => {
  await openApp(page);
  await pickPreset(page, 'Starter');
  const list = await openToolsList(page);
  await expect(list.getByText('No tools are turned on yet.')).toBeVisible();

  await list.getByRole('button', { name: 'Turn on tools' }).click();

  const settings = page.getByRole('dialog', { name: 'Settings' });
  await expect(settings.getByRole('heading', { name: 'Blocks and tools', level: 3 })).toBeVisible();
  await expect(settings.getByRole('region', { name: 'Tools', exact: true })).toBeInViewport();
});

test('the Music preset comes with the core tools', async ({ page }) => {
  await openApp(page);

  const list = await openToolsList(page);

  expect(await toolTitles(list)).toEqual([
    'Lessons',
    'Music keyboard',
    'Phrase maker',
    'Rhythm maker',
    'Tempo',
    'Save points',
  ]);
});

test('no tool shows over the search box as the list scrolls under it', async ({ page }) => {
  await openApp(page);
  await pickPreset(page, 'Studio');
  const rail = page.getByRole('navigation', { name: 'Palettes and tools' });
  await rail.getByRole('button', { name: 'Tools', exact: true }).click();
  const list = page.locator('.rbs-side-panel-list');

  await list.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  const [listTop, barTop] = await Promise.all(
    [list, list.locator('.rbs-list-search-bar')].map(async (part) => (await part.boundingBox())?.y),
  );

  expect(barTop).toBe(listTop);
});

const PHONE = { width: 390, height: 844 };

test.describe('on a phone', () => {
  test.use({ viewport: PHONE, hasTouch: true, isMobile: true });

  test('the Tools tab lists the tools under the status items, and tapping one opens it', async ({
    page,
  }) => {
    await openApp(page);
    await pickPreset(page, 'Studio');

    await showView(page, 'Tools');

    const tab = page.getByRole('complementary', { name: 'Tools', exact: true });
    await expect(tab.getByRole('searchbox', { name: 'Find a tool' })).toBeVisible();
    expect(await toolTitles(tab)).toContain('Tempo');
    await tab.getByRole('button', { name: /^Tempo\b/ }).tap();
    await expect(page.getByRole('dialog', { name: 'Tempo' })).toBeVisible();
  });
});
