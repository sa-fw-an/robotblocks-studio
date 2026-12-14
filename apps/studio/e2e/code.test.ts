import { expect, test } from '@playwright/test';
import { openExample } from './app-page';
import { openTool } from './tool-page';

test('the Code tool shows an example as JavaScript, and a click on a line keeps the editor working', async ({
  page,
}) => {
  const tool = await openTool(page, 'Code');
  await openExample(page, 'Polygons');

  const code = tool.locator('pre');
  await expect(code).toContainText('async function stack1(mouse) {');
  await expect(code).toContainText('await mouse.forward(');
  await code
    .getByRole('button', { name: /await mouse\.forward\(/ })
    .first()
    .click();
  await expect(tool).toBeVisible();
});
