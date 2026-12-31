import { expect, test } from '@playwright/test';
import { openApp } from './app-page';
import { chooseFromProjectMenu } from './project-menu-page';

test.use({ viewport: { width: 1280, height: 800 } });

test('the tips of a dialog’s close button and of a workspace corner button are not cut off', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openApp(page);
  const zoomIn = page.getByRole('button', { name: 'Zoom in' });
  await zoomIn.hover();
  const tip = await zoomIn.evaluate((button) => {
    const own = button.getBoundingClientRect();
    const style = getComputedStyle(button, '::after');
    const right = own.left + parseFloat(style.left) + parseFloat(style.width);
    const bottom = own.top + parseFloat(style.top) + parseFloat(style.height);
    return { shown: style.visibility, isAbove: bottom <= own.top, right };
  });
  expect(tip).toMatchObject({ shown: 'visible', isAbove: true });
  expect(tip.right).toBeLessThanOrEqual(1280);

  await chooseFromProjectMenu(page, 'Examples…');
  const close = page.getByRole('button', { name: 'Close Examples' });
  await close.hover();
  const isInside = await close.evaluate((button) => {
    const dialog = button.closest('[role="dialog"]')?.getBoundingClientRect();
    const own = button.getBoundingClientRect();
    const tip = getComputedStyle(button, '::after');
    const left = own.left + parseFloat(tip.left);
    const right = left + parseFloat(tip.width);
    return dialog !== undefined && left >= dialog.left && right <= own.right + 0.5;
  });
  expect(isInside).toBe(true);
});
