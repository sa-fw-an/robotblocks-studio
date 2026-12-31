import { expect, test } from '@playwright/test';
import { openApp } from './app-page';

test('with reduced motion nothing in the window moves', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openApp(page);
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();

  const moving = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('body *')]
      .filter((element) => {
        const style = getComputedStyle(element);
        const hasTransition = style.transitionDuration
          .split(',')
          .some((time) => parseFloat(time) > 0);
        return hasTransition || style.animationName !== 'none';
      })
      .map((element) => element.className),
  );

  expect(moving).toEqual([]);
});
