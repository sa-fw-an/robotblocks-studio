import type { Page } from '@playwright/test';

/** Opens the Help menu from the toolbar and picks one of its items, like "Take a tour". */
export async function chooseFromHelpMenu(page: Page, name: string): Promise<void> {
  await page
    .getByRole('banner', { name: 'Toolbar' })
    .getByRole('button', { name: 'Help', exact: true })
    .click();
  await page.getByRole('menu', { name: 'Help' }).getByRole('menuitem', { name }).click();
}

/** Opens the welcome tour from the Help menu. */
export async function openTour(page: Page): Promise<void> {
  await chooseFromHelpMenu(page, 'Take a tour');
}
