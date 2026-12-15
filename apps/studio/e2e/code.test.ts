import { expect, test } from '@playwright/test';
import { openExample, workspaceBlocks } from './app-page';
import { openTool } from './tool-page';

const SQUARE = `async function stack1(mouse) {
  await mouse.start('', async () => {
    for (let i = 0; i < 4; i++) {
      await mouse.forward(50);
      await mouse.right(90);
    }
  });
}`;

test('the Code tool shows the blocks as code, makes edited code into blocks, and one undo brings the old blocks back', async ({
  page,
}) => {
  const tool = await openTool(page, 'Code');
  await openExample(page, 'Turtle Graphics forward');
  const code = tool.getByRole('listbox', { name: 'Code, one line per block' });
  await expect(code).toContainText("await mouse.start('', async () => {");
  await code.getByRole('option', { name: /await mouse\.forward\(100\);/ }).click();
  await expect(workspaceBlocks(page)).toHaveCount(2);

  await tool.getByRole('button', { name: 'Edit code' }).click();
  await tool.getByRole('textbox', { name: 'Code to make into blocks' }).fill(SQUARE);
  await tool.getByRole('button', { name: 'Make blocks', exact: true }).click();
  await expect(workspaceBlocks(page)).toHaveCount(4);
  await expect(tool.getByRole('listbox', { name: 'Code, one line per block' })).toContainText(
    'for (let i = 0; i < 4; i++) {',
  );

  await tool.getByRole('button', { name: 'Edit code' }).press('ControlOrMeta+z');
  await expect(workspaceBlocks(page)).toHaveCount(2);
});

test('code outside what the Code tool reads shows the line of the problem and changes no blocks', async ({
  page,
}) => {
  const tool = await openTool(page, 'Code');
  await openExample(page, 'Turtle Graphics forward');

  await tool.getByRole('button', { name: 'Edit code' }).click();
  await tool
    .getByRole('textbox', { name: 'Code to make into blocks' })
    .fill('async function stack1(mouse) {\n  alert(1);\n}');
  await tool.getByRole('button', { name: 'Make blocks', exact: true }).click();

  await expect(tool.getByRole('alert')).toHaveText('Line 2: the code view expected “mouse” here.');
  await expect(workspaceBlocks(page)).toHaveCount(2);
});
