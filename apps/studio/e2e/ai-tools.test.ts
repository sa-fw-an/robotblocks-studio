import type { ChildProcess } from 'node:child_process';
import type { Server } from 'node:http';
import { expect, test } from '@playwright/test';
import { workspaceBlocks } from './app-page';
import { openAiTool, startAiServer, startFakeProvider } from './ai-page';

// The built app lets its page call only its own address; these tests call the server on another port.
test.use({ bypassCSP: true });
// One server on one port for the whole file.
test.describe.configure({ mode: 'serial' });

let provider: Server;
let server: ChildProcess;

test.beforeAll(async () => {
  provider = await startFakeProvider({
    hint: 'Look at the **repeat** block.\n- How many times does it run?',
    tune: 'X:1\nT:Happy\nM:4/4\nL:1/4\nK:C\nC D E F | G2 G2 |',
    question: 'What did you make today?',
    summary: 'You made a happy tune.\n- You learned about repeat.',
  });
  server = await startAiServer(provider);
});

test.afterAll(() => {
  server.kill();
  provider.close();
});

test('the AI Debugger sends a question and shows the hint as text, with a list', async ({
  page,
}) => {
  const tool = await openAiTool(page, 'AI Debugger');

  await tool.getByRole('textbox', { name: 'What do you want to know?' }).fill('Why?');
  await tool.getByRole('button', { name: 'Ask for a hint' }).click();

  await expect(tool.getByRole('status')).toHaveText(
    'Here is a hint. Try it, then press Play again.',
  );
  await expect(tool.locator('strong')).toHaveText('repeat');
  await expect(tool.getByRole('listitem')).toHaveText('How many times does it run?');
});

test('the AI Debugger is off, and says why, when no server address is set', async ({ page }) => {
  const tool = await openAiTool(page, 'AI Debugger', '');

  await expect(tool.getByRole('status')).toHaveText(/No server is set/);
  await expect(tool.getByRole('button', { name: 'Ask for a hint' })).toBeDisabled();
});

test('the AI Tune Maker shows the tune in ABC notation and adds it as blocks', async ({ page }) => {
  const tool = await openAiTool(page, 'AI Tune Maker');
  const blocksBefore = await workspaceBlocks(page).count();

  await tool.getByRole('textbox', { name: 'What tune shall I make?' }).fill('a happy tune in C');
  await tool.getByRole('button', { name: 'Make a tune' }).click();
  await expect(tool.getByLabel('The tune in ABC notation')).toContainText('T:Happy');
  await tool.getByRole('button', { name: 'Add to project' }).click();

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
  await expect(tool.getByRole('listitem').last()).toHaveText('You learned about repeat.');
});
