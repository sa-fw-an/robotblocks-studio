import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { waitForStillPage } from './app-page';
import { roundedBox } from './phone-page';
import { TABLET, fingerTap, fingerTapAt, openAppByTouch, openToolByTouch } from './touch-page';
import { tapFromProjectMenu } from './project-menu-page';

// How far into a window's body a finger taps, clear of its edges.
const BODY_INSET = 8;

// The window with the higher layer lies in front.
async function isInFront(tool: Locator, other: Locator): Promise<boolean> {
  const layerOf = (window: Locator) =>
    window.evaluate((element) => Number(getComputedStyle(element).zIndex));
  return (await layerOf(tool)) > (await layerOf(other));
}

// Taps near the top of a window's body, which the window in front does not cover.
async function tapTopOfBody(page: Page, tool: Locator): Promise<void> {
  const body = await roundedBox(tool.locator('.rbs-tool-body'));
  await fingerTapAt(page, { x: body.x + BODY_INSET, y: body.y + BODY_INSET });
}

test.describe('on a tablet, where tool windows float', () => {
  test.use({ viewport: TABLET });

  test('a finger brings a tool window to the front, and works each of its buttons', async ({
    page,
  }) => {
    await openAppByTouch(page, 'Studio');
    const tempo = await openToolByTouch(page, 'Tempo');
    const status = await openToolByTouch(page, 'Status');
    // Measured once both windows have finished opening.
    await waitForStillPage(page);
    const before = await roundedBox(tempo);
    await tapTopOfBody(page, tempo);
    await expect.poll(() => isInFront(tempo, status)).toBe(true);
    expect(await roundedBox(tempo)).toEqual(before);
    await fingerTap(page, status.getByRole('button', { name: 'Close', exact: true }));
    await expect(status).toHaveCount(0);
    await fingerTap(page, tempo.getByRole('button', { name: 'Maximize' }));
    await expect(tempo).toHaveAttribute('data-maximized', 'true');
    await fingerTap(page, tempo.getByRole('button', { name: 'Restore' }));
    await expect(tempo).not.toHaveAttribute('data-maximized');
    await fingerTap(page, tempo.getByRole('button', { name: 'Dock beside the side panels' }));
    await expect(tempo).toHaveAttribute('data-mode', 'docked');
    await fingerTap(page, tempo.getByRole('button', { name: 'Float over the window' }));
    await expect(tempo).toHaveAttribute('data-mode', 'floating');
    await fingerTap(page, tempo.getByRole('button', { name: 'Minimize' }));
    await expect(tempo).toBeHidden();
    await fingerTap(page, page.getByRole('button', { name: 'Bring back Tempo' }));
    await expect(tempo).toBeVisible();
  });
});

test('on a phone a tap closes a tool, Examples and Settings, which fill the screen', async ({
  page,
}) => {
  await openAppByTouch(page, 'Studio');
  const tempo = await openToolByTouch(page, 'Tempo');
  await fingerTap(page, tempo.getByRole('button', { name: 'Close', exact: true }));
  await expect(tempo).toHaveCount(0);
  await tapFromProjectMenu(page, 'Examples…');
  const examples = page.getByRole('dialog', { name: 'Examples' });
  await fingerTap(page, examples.getByRole('button', { name: 'Close Examples' }));
  await expect(examples).toHaveCount(0);
  await page.getByRole('button', { name: 'Settings', exact: true }).tap();
  const settings = page.getByRole('dialog', { name: 'Settings' });
  await fingerTap(page, page.getByRole('button', { name: 'Close settings' }));
  await expect(settings).toHaveCount(0);
});
