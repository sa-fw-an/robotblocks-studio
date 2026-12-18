import { expect, test } from '@playwright/test';
import { openApp } from './app-page';
import { openFile } from './open-project-page';

// One block from a plugin this app doesn't have, and one link to a block that isn't there.
const PROJECT_WITH_PROBLEMS = {
  format: 1,
  id: 'p_problems',
  title: 'Problems',
  created: '2026-10-22T00:00:00Z',
  modified: '2026-10-22T00:00:00Z',
  app: '0.1.0',
  plugins: [{ name: 'logic', version: 1 }],
  settings: {},
  pluginData: {},
  assets: [],
  stacks: [{ top: 's1', x: 20, y: 20 }],
  blocks: {
    s1: { name: 'logic.start', slots: { name: 'go' }, inside: { do: 'b1' } },
    b1: { name: 'paint.brush', next: 'gone' },
  },
};

const NOT_IN_APP_LINE =
  "1 block isn't available in this app, so it shows as a grey block and a stack stops when it gets to it.";

test('a project opened with problems says so kindly in a dialog, once, and closes by keyboard', async ({
  page,
}) => {
  await openApp(page);
  await openFile(page, {
    name: 'problems.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(PROJECT_WITH_PROBLEMS)),
  });
  const report = page.getByRole('alertdialog', { name: 'What we changed when opening' });

  await expect(report).toContainText('We fixed 1 problem in this project.');
  await expect(report).toContainText(NOT_IN_APP_LINE);
  await expect(page.getByRole('status').first()).toContainText(NOT_IN_APP_LINE);
  // The dialog takes the focus on its one button, so Enter closes it.
  await expect(report.getByRole('button', { name: 'OK, close' })).toBeFocused();
  await page.keyboard.press('Enter');

  await expect(report).toHaveCount(0);
});
