import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp, paletteTree } from './app-page';

const SIZES = [
  { name: 'phone', width: 390, height: 844, hasTouch: true },
  { name: 'laptop', width: 1280, height: 800, hasTouch: false },
];

// On a phone the palettes are a drawer from the bottom bar (08 §13.2).
async function showPalettes(page: Page, isPhone: boolean): Promise<void> {
  if (!isPhone) return;
  await page
    .getByRole('navigation', { name: 'Views' })
    .getByRole('button', { name: 'Palettes' })
    .click();
}

for (const size of SIZES) {
  test.describe(`${size.name}, ${size.width} × ${size.height}`, () => {
    test.use({ viewport: { width: size.width, height: size.height }, hasTouch: size.hasTouch });

    test('a palette row opens and closes with a tap', async ({ page }) => {
      await openApp(page);
      await showPalettes(page, size.hasTouch);
      const boxes = paletteTree(page).getByRole('treeitem', { name: 'Boxes', exact: true });

      await boxes.click();
      await expect(boxes).toHaveAttribute('aria-expanded', 'true');
      await expect(paletteTree(page).getByRole('treeitem', { name: /^set box/ })).toBeVisible();

      await boxes.click();
      await expect(boxes).toHaveAttribute('aria-expanded', 'false');
    });

    test('a plugin row opens and closes with the arrow keys', async ({ page }) => {
      await openApp(page);
      await showPalettes(page, size.hasTouch);
      const logic = paletteTree(page).getByRole('treeitem', { name: 'Logic', exact: true });
      await logic.focus();

      await page.keyboard.press('ArrowLeft');
      await expect(logic).toHaveAttribute('aria-expanded', 'false');
      await expect(paletteTree(page).getByRole('treeitem', { name: 'Flow' })).toHaveCount(0);

      await page.keyboard.press('ArrowRight');
      await expect(logic).toHaveAttribute('aria-expanded', 'true');
      await page.keyboard.press('ArrowDown');
      await expect(paletteTree(page).getByRole('treeitem', { name: 'Flow' })).toBeFocused();
    });
  });
}

test.describe('laptop, 1280 × 800', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('the palette button folds the whole palette bar to a strip and back', async ({ page }) => {
    await openApp(page);
    const bar = page.getByRole('region', { name: 'Palettes' });
    const fold = bar.getByRole('button', { name: 'Palettes' });
    const openWidth = (await bar.boundingBox())?.width ?? 0;

    await fold.click();
    await expect(paletteTree(page)).toBeHidden();
    expect((await bar.boundingBox())?.width ?? 0).toBeLessThan(openWidth / 2);

    await fold.click();
    await expect(paletteTree(page)).toBeVisible();
  });
});

test.describe('phone, 390 × 844', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('the bottom bar opens the palette drawer and closes it again', async ({ page }) => {
    await openApp(page);
    const button = page.getByRole('navigation', { name: 'Views' }).getByRole('button', {
      name: 'Palettes',
    });

    await button.tap();
    await expect(paletteTree(page)).toBeVisible();
    await button.tap();
    await expect(paletteTree(page)).toBeHidden();
  });
});
