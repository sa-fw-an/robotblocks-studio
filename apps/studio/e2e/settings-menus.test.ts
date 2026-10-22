import { expect, test } from '@playwright/test';
import { chooseProjectAction, inWorkspace, openApp } from './app-page';

// Each button in My Projects that opens a project, and what it does.
const OPENING_BUTTONS = [
  { name: 'Open Untitled', does: 'opening a project' },
  { name: 'New project', does: 'starting a new project' },
];

const SIZES = [
  { name: 'phone', width: 390, height: 844, hasTouch: true },
  { name: 'laptop', width: 1280, height: 800, hasTouch: false },
];

for (const size of SIZES) {
  test.describe(`${size.name}, ${size.width} × ${size.height}`, () => {
    test.use({ viewport: { width: size.width, height: size.height }, hasTouch: size.hasTouch });

    test('there is no separate app menu: Settings holds New project, My projects, Save to a file and Plugins', async ({
      page,
    }) => {
      await openApp(page);

      await expect(page.getByRole('button', { name: 'Menu' })).toHaveCount(0);
      await page.getByRole('button', { name: 'Settings', exact: true }).click();
      const settings = page.getByRole('dialog', { name: 'Settings' });
      for (const action of [
        'New project',
        'My projects…',
        'Save to a file',
        'Plugins and presets…',
      ]) {
        await expect(settings.getByRole('button', { name: action })).toBeVisible();
      }
    });

    test('a menu closes when you press outside it', async ({ page }) => {
      await openApp(page);
      const at = await inWorkspace(page, { x: 120, y: 100 });
      await page.mouse.click(at.x, at.y, { button: 'right' });
      await expect(page.getByRole('menu', { name: 'Workspace menu' })).toBeVisible();

      await page.getByText('Untitled project').click();

      await expect(page.getByRole('menu')).toHaveCount(0);
    });
  });
}

for (const size of SIZES) {
  test.describe(`${size.name}, My Projects inside Settings`, () => {
    test.use({ viewport: { width: size.width, height: size.height }, hasTouch: size.hasTouch });

    for (const button of OPENING_BUTTONS) {
      test(`${button.does} closes My Projects and Settings, and focus goes back to the Settings button`, async ({
        page,
      }) => {
        await openApp(page);
        await chooseProjectAction(page, 'My projects…');
        const myProjects = page.getByRole('dialog', { name: 'My projects' });

        await myProjects.getByRole('button', { name: button.name }).click();

        await expect(myProjects).toHaveCount(0);
        await expect(page.getByRole('dialog', { name: 'Settings' })).toHaveCount(0);
        await expect(page.getByRole('button', { name: 'Settings', exact: true })).toBeFocused();
      });
    }
  });
}
