import { expect, test, type Locator } from '@playwright/test';
import { openExample } from './open-project-page';
import { workspaceBlocks } from './workspace-page';
import { openTool } from './tool-page';

const SQUARE = `async function stack1(mouse) {
  await mouse.start('', async () => {
    for (let i = 0; i < 4; i++) {
      await mouse.forward(50);
      await mouse.right(90);
    }
  });
}`;

async function typeCode(tool: Locator, code: string) {
  await tool.getByRole('button', { name: 'Edit code' }).click();
  await tool.getByRole('textbox', { name: 'Code to make into blocks' }).fill(code);
}

test('the Code tool shows the blocks as code, makes edited code into blocks, and one undo brings the old blocks back', async ({
  page,
}) => {
  const tool = await openTool(page, 'Code');
  await openExample(page, 'Turtle Graphics forward');
  const code = tool.getByRole('listbox', { name: 'Code, one line per block' });
  await expect(code).toContainText("await mouse.start('', async () => {");
  await code.getByRole('option', { name: /await mouse\.forward\(100\);/ }).click();
  await expect(workspaceBlocks(page)).toHaveCount(2);

  await typeCode(tool, SQUARE);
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

  await typeCode(tool, 'async function stack1(mouse) {\n  alert(1);\n}');
  await tool.getByRole('button', { name: 'Make blocks', exact: true }).click();

  await expect(tool.getByRole('alert')).toHaveText('Line 2: the code view expected “mouse” here.');
  await expect(workspaceBlocks(page)).toHaveCount(2);
});

test('Play in the Code tool runs the blocks, and Load an example puts a scale in the editor', async ({
  page,
}) => {
  const tool = await openTool(page, 'Code');
  await openExample(page, 'Turtle Graphics forward');

  await tool.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(tool.getByRole('log')).toContainText('Playing');

  await tool.getByRole('button', { name: 'More actions' }).click();
  await tool.getByRole('menuitem', { name: 'Load an example' }).click();
  await expect(tool.getByRole('textbox', { name: 'Code to make into blocks' })).toHaveValue(
    /mouse\.stepPitch\(1\)/,
  );
});

test('edited code plays without changing the blocks, and a breakpoint pauses at its line', async ({
  page,
}) => {
  const tool = await openTool(page, 'Code');
  await openExample(page, 'Turtle Graphics forward');
  await typeCode(
    tool,
    [
      'async function stack1(mouse) {',
      "  await mouse.start('', async () => {",
      '    await mouse.forward(10);',
      '    await mouse.right(90);',
      '  });',
      '}',
    ].join('\n'),
  );

  await tool.getByRole('button', { name: 'Breakpoint on line 4' }).click();
  await tool.getByRole('button', { name: 'Play', exact: true }).click();

  await expect(tool.getByRole('status')).toContainText('Paused at line 4');
  await expect(tool.getByRole('button', { name: 'Breakpoint on line 4' })).toHaveAttribute(
    'data-paused',
    'true',
  );
  await tool.getByRole('button', { name: 'Continue' }).click();
  await expect(tool.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
  await expect(workspaceBlocks(page)).toHaveCount(2);
});

test('each line number of a long program is as tall as its line of code', async ({ page }) => {
  const tool = await openTool(page, 'Code');
  await openExample(page, 'Turtle Graphics forward');
  await typeCode(tool, '// a line\n'.repeat(200));

  const [numberHeight, lineHeight] = await tool.evaluate((element) => {
    const number = element.querySelector('.code-line-numbers button');
    const text = element.querySelector('textarea');
    if (number === null || text === null) throw new Error('The editor is not open');
    return [number.getBoundingClientRect().height, parseFloat(getComputedStyle(text).lineHeight)];
  });

  expect(numberHeight).toBeCloseTo(lineHeight, 0);
});
