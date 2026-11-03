import { expect, test } from '@playwright/test';
import { roundedBox } from './phone-page';
import {
  TABLET,
  fingerTap,
  fingerTapAt,
  openAppByTouch,
  openToolByTouch,
  tapProjectAction,
} from './touch-page';

// How far into a window's body a finger taps, clear of its edges.
const BODY_INSET = 8;

test.beforeEach(async ({ page }) => {
  await openAppByTouch(page, 'Studio');
});

test.describe('on a tablet, where tool windows float', () => {
  test.use({ viewport: TABLET });

  test('tapping a window behind another brings it to the front without moving it', async ({
    page,
  }) => {
    const tempo = await openToolByTouch(page, 'Tempo');
    await openToolByTouch(page, 'Status');
    const before = await roundedBox(tempo);

    // Near the top of its body, which the window in front does not cover.
    const body = await roundedBox(tempo.locator('.rbs-tool-body'));
    await fingerTapAt(page, { x: body.x + BODY_INSET, y: body.y + BODY_INSET });

    await expect.poll(() => roundedBox(tempo)).toEqual(before);
  });

  test('tapping the close button of a window behind another closes it', async ({ page }) => {
    const tempo = await openToolByTouch(page, 'Tempo');
    const status = await openToolByTouch(page, 'Status');

    await fingerTap(page, tempo.getByRole('button', { name: 'Close', exact: true }));

    await expect(tempo).toHaveCount(0);
    await expect(status).toBeVisible();
  });

  // A touch screen keeps a tapped button "hovered" until the next tap, so a tip shown on hover would stay.
  test('a tapped icon button leaves no tip showing', async ({ page }) => {
    const tempo = await openToolByTouch(page, 'Tempo');
    const rollUp = tempo.getByRole('button', { name: 'Roll up' });

    await fingerTap(page, rollUp);

    const rollDown = tempo.getByRole('button', { name: 'Roll down' });
    const tip = await rollDown.evaluate((button) => getComputedStyle(button, '::after').visibility);
    expect(tip).toBe('hidden');
  });

  test('maximize, restore, dock and float answer a tap', async ({ page }) => {
    const tempo = await openToolByTouch(page, 'Tempo');

    await fingerTap(page, tempo.getByRole('button', { name: 'Maximize' }));
    await expect(tempo).toHaveAttribute('data-maximized', 'true');
    await fingerTap(page, tempo.getByRole('button', { name: 'Restore' }));
    await expect(tempo).not.toHaveAttribute('data-maximized');
    await fingerTap(page, tempo.getByRole('button', { name: 'Dock beside the side panels' }));
    await expect(tempo).toHaveAttribute('data-mode', 'docked');
    await fingerTap(page, tempo.getByRole('button', { name: 'Float over the window' }));
    await expect(tempo).toHaveAttribute('data-mode', 'floating');
  });
});

test.describe('on a phone, where tools and dialogs fill the screen', () => {
  test("tapping a tool sheet's close button closes it", async ({ page }) => {
    const tempo = await openToolByTouch(page, 'Tempo');

    await fingerTap(page, tempo.getByRole('button', { name: 'Close', exact: true }));

    await expect(tempo).toHaveCount(0);
  });

  test("tapping a dialog's close button, then Settings' close button, closes each", async ({
    page,
  }) => {
    await tapProjectAction(page, 'Tools…');
    const tools = page.getByRole('dialog', { name: 'Tools' });

    await fingerTap(page, tools.getByRole('button', { name: 'Close Tools' }));
    await expect(tools).toHaveCount(0);

    const settings = page.getByRole('dialog', { name: 'Settings' });
    await fingerTap(page, page.getByRole('button', { name: 'Close settings' }));
    await expect(settings).toHaveCount(0);
  });
});
