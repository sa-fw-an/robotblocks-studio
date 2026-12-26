import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openApp } from './app-page';
import { inWorkspace, workspace, workspaceBlocks } from './workspace-page';
import { choosePalette, paletteBlock } from './palette-page';
import { bodyOf, middleOf, touchDrag } from './pointer-page';
import {
  PHONES,
  bottomBar,
  controlsOffScreen,
  openPalettes,
  roundedBox,
  showView,
  sidewaysOverflow,
  smallControls,
  smallTextBoxes,
  tap,
} from './phone-page';
import { tapFromProjectMenu } from './project-menu-page';
import { chooseSettingsSection } from './settings-page';

const DONE_WHEN = 'Phone layout passes its 390 px tests.';
const THEMES = ['Light', 'Dark', 'High contrast'];
// Where a block dropped under a start block's top lands in its mouth.
const INTO_MOUTH = { x: 24, y: 44 };
// How far the forward block's top is panned past the workspace's top edge.
const PAST_TOP_EDGE = 4;

async function chooseTheme(page: Page, theme: string): Promise<void> {
  await page.getByRole('button', { name: 'Settings', exact: true }).tap();
  await chooseSettingsSection(page.getByRole('dialog', { name: 'Settings' }), 'Look and size');
  await page.getByText(theme, { exact: true }).tap();
  await page.getByRole('button', { name: 'Close settings' }).tap();
}

// Builds "start, forward 100" by touch: each block is dragged out of the drawer, which slides away.
async function buildProgram(page: Page): Promise<void> {
  const touches = await page.context().newCDPSession(page);
  await openPalettes(page);
  await choosePalette(page, 'Action');
  await touchDrag(
    touches,
    await middleOf(paletteBlock(page, 'start')),
    await inWorkspace(page, { x: 120, y: 200 }),
  );
  await expect(page.getByRole('navigation', { name: 'Palettes', exact: true })).toBeHidden();
  await expect(workspaceBlocks(page)).toHaveCount(1);

  await openPalettes(page);
  await choosePalette(page, 'Graphics');
  const start = await bodyOf(workspaceBlocks(page).first());
  // Held at the drawn block, not its indented row, so the block's corner lands where the start block's is.
  const grab = await bodyOf(paletteBlock(page, 'forward 100').locator('.rbs-palette-frame'));
  await touchDrag(touches, grab, { x: start.x + INTO_MOUTH.x, y: start.y + INTO_MOUTH.y });
  await expect(workspaceBlocks(page)).toHaveCount(2);
  await expect(forwardBlock(page)).toHaveAttribute('aria-level', '2');
}

// On a phone a picker opens as a sheet at the bottom.
async function editStepsInSheet(page: Page): Promise<void> {
  await tap(page, workspace(page).getByRole('button', { name: 'steps: 100' }));
  const sheet = page.getByRole('dialog');
  await expect(sheet).toHaveClass(/is-sheet/);
  expect(await smallTextBoxes(page)).toEqual([]);
  await sheet.getByRole('textbox').fill('200');
  await sheet.getByRole('button', { name: 'OK' }).tap();
  await expect(workspace(page).getByRole('button', { name: 'steps: 200' })).toBeVisible();
}

function forwardBlock(page: Page): Locator {
  return workspace(page).getByRole('treeitem', { name: /^forward/ });
}

// One finger pans the view up, from empty space at the left, until the forward block's top is past the top edge.
async function panForwardPastTopEdge(page: Page): Promise<void> {
  const touches = await page.context().newCDPSession(page);
  const area = await workspace(page).boundingBox();
  const forward = await forwardBlock(page).boundingBox();
  if (area === null || forward === null) throw new Error('The workspace is not on the page');
  const from = { x: area.x + 20, y: area.y + area.height * 0.75 };
  const upBy = forward.y - area.y + PAST_TOP_EDGE;
  await touchDrag(touches, from, { x: from.x, y: from.y - upBy });
  const panned = await forwardBlock(page).boundingBox();
  expect(panned?.y).toBeLessThan(area.y);
}

// Where the box is once it has stopped moving: a pan shows on the next screen frame, and a tap
// at a place, unlike a tap on a locator, doesn't wait for that.
async function settledBox(page: Page, target: Locator) {
  let before = await target.boundingBox();
  for (;;) {
    await page.evaluate(() => new Promise(requestAnimationFrame));
    const now = await target.boundingBox();
    if (now !== null && now.x === before?.x && now.y === before.y) return now;
    before = now;
  }
}

// The lower half of the value box is on screen, so a finger taps there.
async function tapLowerHalf(page: Page, target: Locator): Promise<void> {
  const box = await settledBox(page, target);
  await page.touchscreen.tap(box.x + box.width / 2, box.y + (box.height * 3) / 4);
}

async function checkEveryView(page: Page): Promise<void> {
  for (const view of ['Blocks', 'Stage', 'Tools'] as const) {
    await showView(page, view);
    expect(await sidewaysOverflow(page)).toBe(0);
    expect(await smallControls(page)).toEqual([]);
    expect(await controlsOffScreen(page)).toEqual([]);
  }
  await openPalettes(page);
  expect(await smallControls(page)).toEqual([]);
  expect(await smallTextBoxes(page)).toEqual([]);
}

// One heading, file pickers drawn as the dialog's buttons, and a list with no bullets.
async function expectMyProjectsStyled(myProjects: Locator): Promise<void> {
  await expect(myProjects.getByRole('heading')).toHaveCount(1);
  for (const picker of ['Open a file…', 'Import backup…']) {
    // Chrome opens project files with its own picker, from a plain button.
    const button = myProjects.locator('label, button', { hasText: picker });
    await expect(button).toHaveCSS('border-radius', '8px');
    expect((await roundedBox(button)).height).toBeGreaterThanOrEqual(44);
  }
  await expect(myProjects.getByRole('list')).toHaveCSS('list-style-type', 'none');
}

async function openMyProjectsAndSettings(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Settings', exact: true }).tap();
  expect(await sidewaysOverflow(page)).toBe(0);
  expect(await smallControls(page)).toEqual([]);

  await page.getByRole('button', { name: 'Close settings' }).tap();

  await tapFromProjectMenu(page, 'Open…');
  const myProjects = page.getByRole('dialog', { name: 'My projects' });
  await expect(myProjects).toBeVisible();
  // It rises into place first, so the check waits for the rise to end.
  await expect.poll(() => roundedBox(myProjects)).toEqual({ x: 0, y: 0, ...page.viewportSize() });
  await expectMyProjectsStyled(myProjects);
  expect(await sidewaysOverflow(page)).toBe(0);
  expect(await smallControls(page)).toEqual([]);
  await myProjects.getByRole('button', { name: 'Close' }).tap();
  await expect(bottomBar(page)).toBeVisible();
}

for (const phone of PHONES) {
  test.describe(`${phone.name} phone, ${phone.width} × ${phone.height}`, () => {
    test.use({ viewport: phone, hasTouch: true, isMobile: true });

    test(`${DONE_WHEN} Build a program by touch, edit a value in a bottom sheet, run it and see the stage`, async ({
      page,
    }) => {
      await openApp(page);
      await buildProgram(page);

      await editStepsInSheet(page);

      await page.getByRole('button', { name: 'Play', exact: true }).tap();
      await expect(bottomBar(page).getByRole('tab', { selected: true })).toHaveText('Stage');
      await expect(page.getByRole('region', { name: 'Stage' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible();
      expect(await sidewaysOverflow(page)).toBe(0);
    });

    test('With the palette drawer open, only Palettes looks open in the bottom bar', async ({
      page,
    }) => {
      await openApp(page);
      const blocksIcon = bottomBar(page).getByRole('tab', { name: 'Blocks' }).locator('svg');
      const stageIcon = bottomBar(page).getByRole('tab', { name: 'Stage' }).locator('svg');

      await openPalettes(page);

      const plain = await stageIcon.evaluate((icon) => getComputedStyle(icon).color);
      await expect(blocksIcon).toHaveCSS('color', plain);
    });

    for (const theme of THEMES) {
      test(`${DONE_WHEN} ${theme}: nothing sticks out sideways, and every control is on screen and at least 44 px`, async ({
        page,
      }) => {
        await openApp(page);
        await chooseTheme(page, theme);

        await checkEveryView(page);
      });
    }

    test(`${DONE_WHEN} My Projects and Settings open full screen and close again`, async ({
      page,
    }) => {
      await openApp(page);
      await openMyProjectsAndSettings(page);
    });
  });

  test.describe(`${phone.name} phone, a value box near the top edge`, () => {
    test.use({ viewport: phone, hasTouch: true, isMobile: true });

    test('Tapping a value box near the top edge opens its picker', async ({ page }) => {
      await openApp(page);
      await buildProgram(page);
      await panForwardPastTopEdge(page);

      await tapLowerHalf(page, workspace(page).getByRole('button', { name: 'steps: 100' }));

      await expect(page.getByRole('dialog')).toBeVisible();
    });
  });
}

test.describe('phone held sideways, 844 × 390', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

  test(`${DONE_WHEN} Sideways, the phone layout still fits, with the run controls and bottom bar on screen`, async ({
    page,
  }) => {
    await openApp(page);

    await expect(bottomBar(page)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeInViewport();
    expect(await sidewaysOverflow(page)).toBe(0);
    expect(await controlsOffScreen(page)).toEqual([]);
  });
});
