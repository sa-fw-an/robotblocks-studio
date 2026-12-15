import type { ChildProcess } from 'node:child_process';
import type { Server } from 'node:http';
import { expect, test } from '@playwright/test';
import { workspaceBlocks } from './app-page';
import { openAiTool, startAiServer, startFakeProvider } from './ai-page';

// One server on one port for the whole file.
test.describe.configure({ mode: 'serial' });

let provider: Server;
let server: ChildProcess;

const SQUARE = [
  'async function stack1(mouse) {',
  "  await mouse.start('', async () => {",
  '    for (let i = 0; i < 4; i++) {',
  '      await mouse.forward(100);',
  '      await mouse.right(90);',
  '    }',
  '  });',
  '}',
].join('\n');

test.beforeAll(async () => {
  provider = await startFakeProvider({
    hint: 'Look at the **repeat** block.\n- How many times does it run?',
    program: `Here is a square.\n\n\`\`\`js\n${SQUARE}\n\`\`\``,
    tune: 'A happy one.\nX:1\nT:Happy\nM:4/4\nL:1/4\nK:C\nC D E F | G2 G2 |',
    question: 'What did you make today?',
    summary: 'You made a happy tune.\n- You learned about repeat.',
  });
  server = await startAiServer(provider);
});

test.afterAll(() => {
  server.kill();
  provider.close();
});

const DEBUG_BOX = 'Ask a question, or say what to make or change';

test('the AI Debugger answers a question in the chat, as text with a list', async ({ page }) => {
  const tool = await openAiTool(page, 'AI Debugger');

  await tool.getByRole('textbox', { name: DEBUG_BOX }).fill('Why?');
  await tool.getByRole('textbox', { name: DEBUG_BOX }).press('Enter');

  const chat = tool.getByRole('log', { name: 'Your chat with the AI Debugger' });
  await expect(chat.locator('strong')).toHaveText('repeat');
  await expect(chat.getByRole('listitem').last()).toHaveText('How many times does it run?');
});

test('the AI Debugger makes a program and puts it in the project in place of the blocks', async ({
  page,
}) => {
  const tool = await openAiTool(page, 'AI Debugger');

  await tool.getByRole('textbox', { name: DEBUG_BOX }).fill('Make a square');
  await tool.getByRole('button', { name: 'Send' }).click();
  await tool.getByRole('button', { name: 'Put it in my project' }).click();
  const question = page.getByRole('dialog', { name: 'Put the program in your project?' });
  if ((await question.count()) > 0) {
    await question.getByRole('button', { name: 'Replace my blocks' }).click();
  }

  await expect(tool.getByRole('status')).toHaveText(
    'The program is in your project and playing. One undo takes it back.',
  );
  await expect(workspaceBlocks(page)).toHaveCount(4);
});

test('the AI Debugger is off, and says why, when no server address is set', async ({ page }) => {
  const tool = await openAiTool(page, 'AI Debugger', '');

  await expect(tool.getByRole('status')).toHaveText(/No server is set/);
  await tool.getByRole('textbox', { name: DEBUG_BOX }).fill('Why?');
  await expect(tool.getByRole('button', { name: 'Send' })).toBeDisabled();
});

test('the AI Tune Maker makes a tune in the chat and adds it as blocks', async ({ page }) => {
  const tool = await openAiTool(page, 'AI Tune Maker');
  const blocksBefore = await workspaceBlocks(page).count();

  await tool.getByRole('textbox', { name: 'What tune shall I make?' }).fill('a happy tune in C');
  await tool.getByRole('button', { name: 'Send' }).click();
  await tool.getByRole('button', { name: 'Show the ABC' }).click();
  await expect(tool.getByLabel('The tune in ABC notation')).toContainText('T:Happy');
  await tool.getByRole('button', { name: 'Put it in my project' }).click();

  await expect(tool.getByRole('status')).toHaveText(
    'The tune is added as Start stacks. One undo takes it back.',
  );
  await expect(workspaceBlocks(page)).not.toHaveCount(blocksBefore);
});

test('AI Reflection asks a question, takes an answer, and sums up', async ({ page }) => {
  const tool = await openAiTool(page, 'AI Reflection');

  await tool.getByRole('button', { name: 'Start talking' }).click();
  const talk = tool.getByRole('log', { name: 'Your talk with the mentor' });
  await expect(talk).toContainText('What did you make today?');
  await tool.getByRole('textbox', { name: 'Your answer' }).fill('A happy tune');
  await tool.getByRole('textbox', { name: 'Your answer' }).press('Enter');
  await expect(talk).toContainText('A happy tune');
  await tool.getByRole('button', { name: 'Sum up now' }).click();

  await expect(tool.getByRole('heading', { name: 'Summary' })).toBeVisible();
  await expect(talk.getByRole('listitem').last()).toHaveText('You learned about repeat.');
});
