import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import {
  bodyOf,
  inWorkspace,
  middleOf,
  openApp,
  touchDrag,
  workspace,
  workspaceBlocks,
} from './app-page';
import {
  PHONES,
  bottomBar,
  controlsOffScreen,
  openPalettes,
  paletteBlock,
  showView,
  sidewaysOverflow,
  smallControls,
  tap,
} from './phone-page';

const DONE_WHEN = 'Phone layout passes its 390 px tests.';
const THEMES = ['Light', 'Dark', 'High contrast'];
// Where a block dropped under a start block's top lands in its mouth.
const INTO_MOUTH = { x: 24, y: 44 };

async function chooseTheme(page: Page, theme: string): Promise<void> {
  await page.getByRole('button', { name: 'Settings', exact: true }).tap();
  await page.getByRole('button', { name: 'Look and size' }).tap();
  await page.getByText(theme, { exact: true }).tap();
  await page.getByRole('button', { name: 'Close settings' }).tap();
}

async function choosePalette(page: Page, name: string): Promise<void> {
  await page
    .getByRole('navigation', { name: 'Palettes', exact: true })
    .getByRole('button', { name, exact: true })
    .tap();
}

// Builds "start, forward 100" by touch: each block is dragged out of the drawer, which slides away (08 §13.2).
async function buildProgram(page: Page): Promise<void> {
  const touches = await page.context().newCDPSession(page);
  await openPalettes(page);
  await choosePalette(page, 'Action');
  await touchDrag(
    touches,
    await middleOf(paletteBlock(page, 'start')),
    await inWorkspace(page, { x: 120, y: 80 }),
  );
  await expect(page.getByRole('navigation', { name: 'Palettes', exact: true })).toBeHidden();
  await expect(workspaceBlocks(page)).toHaveCount(1);

  await openPalettes(page);
  await choosePalette(page, 'Graphics');
  const start = await bodyOf(workspaceBlocks(page).first());
  const forward = paletteBlock(page, 'forward 100');
  const grab = await bodyOf(forward);
  await touchDrag(touches, grab, { x: start.x + INTO_MOUTH.x, y: start.y + INTO_MOUTH.y });
  await expect(workspaceBlocks(page)).toHaveCount(2);
}

// "Pickers open as bottom sheets" (08 §13.2).
async function editStepsInSheet(page: Page): Promise<void> {
  await tap(page, workspace(page).getByRole('button', { name: 'steps: 100' }));
  const sheet = page.getByRole('dialog');
  await expect(sheet).toHaveClass(/is-sheet/);
  await sheet.getByRole('textbox').fill('200');
  await sheet.getByRole('button', { name: 'OK' }).tap();
  await expect(workspace(page).getByRole('button', { name: 'steps: 200' })).toBeVisible();
}

async function checkEveryView(page: Page): Promise<void> {
  for (const view of ['Blocks', 'Stage', 'Panels'] as const) {
    await showView(page, view);
    expect(await sidewaysOverflow(page)).toBe(0);
    expect(await smallControls(page)).toEqual([]);
    expect(await controlsOffScreen(page)).toEqual([]);
  }
  await openPalettes(page);
  expect(await smallControls(page)).toEqual([]);
}

async function openMyProjectsAndSettings(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Menu' }).tap();
  await page.getByRole('menuitem', { name: 'My projects…' }).tap();
  const myProjects = page.getByRole('dialog', { name: 'My projects' });
  await expect(myProjects).toBeVisible();
  expect(await sidewaysOverflow(page)).toBe(0);
  await myProjects.getByRole('button', { name: 'Close' }).tap();

  await page.getByRole('button', { name: 'Settings', exact: true }).tap();
  expect(await sidewaysOverflow(page)).toBe(0);
  expect(await smallControls(page)).toEqual([]);
  await page.getByRole('button', { name: 'Close settings' }).tap();
  await expect(bottomBar(page)).toBeVisible();
}

for (const phone of PHONES) {
  test.describe(`${phone.name} phone, ${phone.width} × ${phone.height}`, () => {
    test.use({
      viewport: { width: phone.width, height: phone.height },
      hasTouch: true,
      isMobile: true,
    });

    test(`${DONE_WHEN} Build a program by touch, edit a value in a bottom sheet, run it and see the stage`, async ({
      page,
    }) => {
      await openApp(page);
      await buildProgram(page);

      await editStepsInSheet(page);

      await page.getByRole('button', { name: 'Play', exact: true }).tap();
      await showView(page, 'Stage');
      await expect(page.getByRole('region', { name: 'Stage' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible();
      expect(await sidewaysOverflow(page)).toBe(0);
    });

    for (const theme of THEMES) {
      test(`${DONE_WHEN} ${theme}: nothing sticks out sideways, and every control is on screen and at least 44 px`, async ({
        page,
      }) => {
        await openApp(page);
        await page.getByRole('button', { name: 'Skip' }).tap();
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
}

test.describe('phone held sideways, 844 × 390', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

  test(`${DONE_WHEN} Sideways, the phone layout still fits, with the run controls and bottom bar on screen`, async ({
    page,
  }) => {
    await openApp(page);
    await page.getByRole('button', { name: 'Skip' }).tap();

    await expect(bottomBar(page)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeInViewport();
    expect(await sidewaysOverflow(page)).toBe(0);
    expect(await controlsOffScreen(page)).toEqual([]);
  });
});
