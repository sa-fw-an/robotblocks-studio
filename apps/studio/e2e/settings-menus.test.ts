import { expect, test } from '@playwright/test';
import { openApp } from './app-page';
import { chooseFromProjectMenu, projectMenu, projectMenuButton } from './project-menu-page';
import { openSettings, openSettingsSection } from './settings-page';
import { inWorkspace } from './workspace-page';

// Each button in My Projects that opens a project, and what it does.
const OPENING_BUTTONS = [
  { name: 'Open Untitled project', does: 'opening a project' },
  { name: 'New project', does: 'starting a new project' },
];

const SIZES = [
  { name: 'phone', width: 390, height: 844, hasTouch: true },
  { name: 'laptop', width: 1280, height: 800, hasTouch: false },
];

for (const size of SIZES) {
  test.describe(`${size.name}, ${size.width} × ${size.height}`, () => {
    test.use({ viewport: { width: size.width, height: size.height }, hasTouch: size.hasTouch });

    test('there is no separate app menu: the project menu holds New, Open… and Download a file, and Settings holds Blocks and tools', async ({
      page,
    }) => {
      await openApp(page);

      await expect(page.getByRole('button', { name: 'Menu', exact: true })).toHaveCount(0);
      await projectMenuButton(page).click();
      for (const action of ['New', 'Open…', 'Download a file']) {
        await expect(
          projectMenu(page)
            .getByRole('button', { name: new RegExp(`^${action}`) })
            .first(),
        ).toBeVisible();
      }
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: 'Settings', exact: true }).click();
      const settings = page.getByRole('dialog', { name: 'Settings' });
      await expect(
        settings.getByRole('button', { name: 'Blocks and tools', exact: true }),
      ).toBeVisible();
    });

    test('Settings no longer repeats the project menu', async ({ page }) => {
      await openApp(page);

      const settings = await openSettings(page);

      for (const action of ['New project', 'My projects…', 'Download a file', 'Export…']) {
        await expect(settings.getByRole('button', { name: action, exact: true })).toHaveCount(0);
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

test('Settings lists General, Look and size, Online and Blocks and tools, with no Project, and the open one is current', async ({
  page,
}) => {
  await openApp(page);
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  const sections = page.getByRole('dialog', { name: 'Settings' }).getByRole('navigation');

  await sections.getByRole('button', { name: 'Blocks and tools', exact: true }).click();

  for (const name of ['General', 'Look and size', 'Online']) {
    await expect(sections.getByRole('button', { name, exact: true })).toBeVisible();
  }
  await expect(sections.getByRole('button', { name: 'Project', exact: true })).toHaveCount(0);
  await expect(
    sections.getByRole('button', { name: 'Blocks and tools', exact: true }),
  ).toHaveAttribute('aria-current', 'true');
});

test('the server address shows its connection live, in a polite line', async ({ page }) => {
  await openApp(page);
  const settings = await openSettingsSection(page, 'Online');
  const address = settings.getByRole('textbox', { name: 'Server address' });
  const status = settings.getByRole('status');

  await expect(status).toHaveText('Working on your own.');
  await expect(settings.getByRole('button', { name: 'Check' })).toHaveCount(0);
  await address.fill('localhost');
  await expect(status).toHaveText("That isn't a web address. It starts with http:// or https://.");
  await address.fill('http://127.0.0.1:9');
  await expect(status).toHaveText(/Lost connection, trying again/);
  await expect(settings.getByRole('button', { name: /^Turn on/ })).toHaveCount(0);
});

for (const size of SIZES) {
  test.describe(`${size.name}, My Projects from the project menu`, () => {
    test.use({ viewport: { width: size.width, height: size.height }, hasTouch: size.hasTouch });

    for (const button of OPENING_BUTTONS) {
      test(`${button.does} closes My Projects, and focus goes back to the project title`, async ({
        page,
      }) => {
        await openApp(page);
        await chooseFromProjectMenu(page, 'Open…');
        const myProjects = page.getByRole('dialog', { name: 'My projects' });

        await myProjects.getByRole('button', { name: button.name }).click();

        await expect(myProjects).toHaveCount(0);
        await expect(projectMenu(page)).toHaveCount(0);
        await expect(projectMenuButton(page)).toBeFocused();
      });
    }
  });
}
