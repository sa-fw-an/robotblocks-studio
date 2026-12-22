import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openApp } from './app-page';
import { chooseTheme, openPluginsPage } from './settings-page';
import { openTestProject } from './stage-page';
import { openTool } from './tool-page';
import { workspace } from './workspace-page';
import { contrastRatio } from '../../../base/app/src/themes/contrast';

test.use({ viewport: { width: 1280, height: 800 } });

// "This only works inside a switch." on one line is about 190 px; one word to a line was 40 px.
const READABLE_BUBBLE_WIDTH = 120;

// A computed colour as "#0E0F15", without its see-through part. Chrome gives "rgb(14, 15, 21)" for a plain
// colour and "color(srgb 0.05 0.06 0.08)", with 0 to 1 channels, for a mixed one.
function toHex(color: string): string {
  const numbers = (color.match(/\d*\.?\d+/g) ?? []).slice(0, 3).map(Number);
  const channels = color.startsWith('color(') ? numbers.map((share) => share * 255) : numbers;
  const hex = channels.map((channel) => Math.round(channel).toString(16).padStart(2, '0'));
  return `#${hex.join('').toUpperCase()}`;
}

function contrastBetween(first: string, second: string): number {
  return contrastRatio(toHex(first), toHex(second));
}

function readStyle(element: Locator, property: string, pseudo?: string): Promise<string> {
  return element.evaluate(
    (found, [name, part]) => getComputedStyle(found, part).getPropertyValue(name),
    [property, pseudo] as const,
  );
}

// A theme colour as the page sets it, like "#9F392A".
function themeColor(page: Page, variable: string): Promise<string> {
  return page.evaluate(
    (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim(),
    variable,
  );
}

// A case outside a switch fails at Play, and also carries the "doesn't belong here" badge.
async function playFailingCase(page: Page): Promise<Locator> {
  // "Show me" glides the view to the block; without motion every box is read where it rests.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openApp(page);
  await openTestProject(page, 'far-failure.json');
  await page.getByRole('button', { name: 'Play' }).click();
  await page
    .getByRole('contentinfo', { name: 'Status' })
    .getByRole('button', { name: 'Show me' })
    .click();
  return workspace(page).getByRole('treeitem', { name: /^case 1,/ });
}

test('a failed block shows its words in a bubble wide enough to read, beside its slots, not over them', async ({
  page,
}) => {
  const failed = await playFailingCase(page);

  const bubble = await failed.locator('.rbs-failure').boundingBox();
  const slot = await failed.getByRole('button', { name: 'value: 1' }).boundingBox();

  expect(bubble?.width ?? 0).toBeGreaterThan(READABLE_BUBBLE_WIDTH);
  expect(bubble?.x ?? 0).toBeGreaterThanOrEqual((slot?.x ?? 0) + (slot?.width ?? 0));
});

test('a failed block’s outline is drawn in the error colour', async ({ page }) => {
  const failed = await playFailingCase(page);
  const errorColor = await themeColor(page, '--ui-error');

  const stroke = await readStyle(failed.locator('.rbs-outline path'), 'stroke');

  expect(toHex(stroke)).toBe(errorColor);
});

test('the warning badge’s "!" reads clearly on its badge in Light', async ({ page }) => {
  const failed = await playFailingCase(page);
  const badge = failed.locator('.rbs-warning-badge');

  const ratio = contrastBetween(
    await readStyle(badge, 'color'),
    await readStyle(badge, 'background-color'),
  );

  expect(ratio).toBeGreaterThanOrEqual(4.5);
});

test('in Dark a block’s shadow is dark, not a light glow', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openApp(page);
  await chooseTheme(page, 'Dark');
  await openTestProject(page, 'print-negative.json');
  const outline = page.locator('#rbs-workspace .rbs-outline').first();

  const filter = await readStyle(outline, 'filter');

  const shadowColor = filter.match(/(rgba?|color)\([^)]*\)/)?.[0] ?? '';
  // Drawn on the workspace's own dark colour, the shadow must not show up lighter than it.
  expect(contrastRatio(toHex(shadowColor), await themeColor(page, '--ui-bg'))).toBeLessThan(1.5);
});

test('in Dark the Music keyboard’s black keys stand out from its white keys', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openApp(page);
  await chooseTheme(page, 'Dark');
  const tool = await openTool(page, 'Music keyboard');
  const whiteKey = tool.locator('.music-keyboard-piano .music-keyboard-key:not([data-black])');
  const blackKey = tool.locator('.music-keyboard-piano .music-keyboard-key[data-black]');

  const ratio = contrastBetween(
    await readStyle(whiteKey.first(), 'background-color'),
    await readStyle(blackKey.first(), 'background-color'),
  );

  expect(ratio).toBeGreaterThanOrEqual(2);
});

for (const theme of ['Light', 'Dark']) {
  test(`in ${theme} an off switch's knob stands out from its track`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openApp(page);
    await chooseTheme(page, theme);
    const offSwitch = (await openPluginsPage(page))
      .locator('input[role="switch"]:not(:checked):not(:disabled)')
      .first();

    const ratio = contrastBetween(
      await readStyle(offSwitch, 'background-color', '::before'),
      await readStyle(offSwitch, 'background-color'),
    );

    expect(ratio).toBeGreaterThanOrEqual(3);
  });
}

test('Settings dims the window behind it as a question does, and Stop still takes a press', async ({
  page,
}) => {
  await openApp(page);
  await page.getByRole('button', { name: 'Settings', exact: true }).click();

  const shadow = await readStyle(page.getByRole('dialog', { name: 'Settings' }), 'box-shadow');

  // The dim is a shadow spread by the window's longer side, 1280 px.
  expect(shadow).toContain('0px 0px 0px 1280px');
  await page.getByRole('button', { name: 'Stop', exact: true }).click({ trial: true });
});
