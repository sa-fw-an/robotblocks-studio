import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { chooseFromProjectMenu } from './project-menu-page';

// How often to look while waiting, for tests that open many projects.
export const QUICK_LOOKS = { intervals: [50] };

/** Answers Replace when opening over a project with blocks asks "Replace or merge?". The question shows at once, or the dialog it was opened from closes, or another question shows. */
export async function replaceIfAsked(page: Page, openedFrom: Locator): Promise<void> {
  const question = page.getByRole('alertdialog', { name: 'Replace or merge?' });
  const anyQuestion = page.getByRole('alertdialog');
  await expect
    .poll(
      async () => (await anyQuestion.count()) > 0 || !(await openedFrom.isVisible()),
      QUICK_LOOKS,
    )
    .toBe(true);
  if ((await question.count()) === 0) return;
  await question.getByRole('button', { name: 'Replace', exact: true }).click();
}

/** Picks an example from the project menu and waits until it is open in place of the project. */
export async function openExample(page: Page, title: string): Promise<void> {
  await chooseFromProjectMenu(page, 'Examples…');
  const examples = page.getByRole('dialog', { name: 'Examples' });
  await examples.getByRole('button', { name: title, exact: true }).click();
  await replaceIfAsked(page, examples);
  // Examples closes only when the example opened; the title alone may already say its name.
  await expect(examples).toHaveCount(0);
  await expect(page.locator('.rbs-title-name')).toHaveText(title);
}

/** Takes Chrome's file pickers away, which Playwright can't answer, so files go up and down as in Safari and Firefox. */
export async function withoutFilePickers(page: Page): Promise<void> {
  await page.evaluate(() => {
    Object.assign(window, { showOpenFilePicker: undefined, showSaveFilePicker: undefined });
  });
}

/** Opens a project file through My Projects, as a user picking it from their computer would. */
export async function openFile(
  page: Page,
  file: { name: string; mimeType: string; buffer: Buffer },
): Promise<void> {
  await withoutFilePickers(page);
  await chooseFromProjectMenu(page, 'Open…');
  await page.getByLabel('Open a file…').setInputFiles(file);
  await replaceIfAsked(page, page.getByRole('dialog', { name: 'My Projects' }));
}
