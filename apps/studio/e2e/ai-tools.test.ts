import type { ChildProcess } from 'node:child_process';
import type { Server } from 'node:http';
import { expect, test } from '@playwright/test';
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
