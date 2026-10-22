import { expect, test } from '@playwright/test';
import { inWorkspace, openApp } from './app-page';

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
