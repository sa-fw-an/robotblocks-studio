import type { ChildProcess } from 'node:child_process';
import type { Server } from 'node:http';
import { expect, test } from '@playwright/test';
import { workspaceBlocks } from './workspace-page';
import { openAsk, startAiServer, startFakeProvider } from './ai-page';
import { fakeConnection, loseServer, SILENT_SERVER } from './server-page';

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
    builder: `Here is a square.\n\n\`\`\`js\n${SQUARE}\n\`\`\`\n[[do: nothing]]`,
    tune: 'A happy one.\nX:1\nT:Happy\nM:4/4\nL:1/4\nK:C\nC D E F | G2 G2 |',
    // Reflection's model answers each turn as one JSON object: the question and its reads of the learner.
    question: JSON.stringify({
      text: 'What did you make today?',
      isOpen: true,
      asksAboutPeople: false,
      engagement: 'engaged',
      childWantsStop: false,
      childWantsMore: false,
      flagOwnTurn: false,
    }),
    summary: 'You made a happy tune.\n- You learned about repeat.',
  });
  server = await startAiServer(provider);
});

test.afterAll(() => {
  server.kill();
  provider.close();
});

const DEBUG_BOX = 'Ask a question, or say what to make or change';

test('Ask opens docked from its toolbar button, as the Helper, with ideas for a blank project', async ({
  page,
}) => {
  const ask = await openAsk(page);

  await expect(
    page.getByRole('complementary', { name: 'Docked tools' }).getByRole('dialog', { name: 'Ask' }),
  ).toBeVisible();
  const starters = ask.getByRole('group', { name: 'Quick starts' }).getByRole('button');
  await expect(starters.first()).toHaveText('Make a short tune to start with');
});

test('the Helper answers a question as text with a list', async ({ page }) => {
  const ask = await openAsk(page);

  const chat = ask.getByRole('log', { name: 'Your chat with the Helper' });
  await expect(chat.getByRole('listitem')).toHaveCount(0);
  await ask.getByRole('textbox', { name: DEBUG_BOX }).fill('Why?');
  await ask.getByRole('button', { name: 'Send' }).click();

  await expect(chat.locator('strong')).toHaveCount(1);
  await expect(chat.locator('strong')).toHaveText('repeat');
  await expect(chat.getByRole('listitem').last()).toHaveText('How many times does it run?');
});

test('Stop ends a slow answer and keeps the message, to edit', async ({ page }) => {
  const ask = await openAsk(page);
  const box = ask.getByRole('textbox', { name: DEBUG_BOX });
  await box.fill('Take your time');
  await ask.getByRole('button', { name: 'Send' }).click();

  await ask.getByRole('button', { name: 'Stop the answer' }).click();

  await expect(ask.getByText('You stopped this answer.')).toBeVisible();
  await ask.getByRole('button', { name: 'Edit the message' }).click();
  await expect(box).toHaveValue('Take your time');
  await expect(box).toBeFocused();
});

test('the Helper makes a program and puts it in the project, asking where when there are blocks', async ({
  page,
}) => {
  const ask = await openAsk(page);

  await ask.getByRole('textbox', { name: DEBUG_BOX }).fill('Make a square');
  await ask.getByRole('button', { name: 'Send' }).click();
  await ask.getByRole('button', { name: 'Put it in my project' }).click();
  const where = ask.getByRole('group', { name: 'Where should it go?' });
  if ((await where.count()) > 0)
    await where.getByRole('button', { name: 'Replace my stack' }).click();

  await expect(ask.getByRole('status')).toHaveText(
    'The program is in your project and playing. One undo takes it back.',
  );
  await expect(ask.getByText('In your project. Undo takes it back.')).toBeVisible();
  await expect(workspaceBlocks(page)).toHaveCount(4);
});

test('the app keeps one connection to the server', async ({ page }) => {
  const connections: string[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('/events')) connections.push(request.url());
  });
  await openAsk(page);

  expect(connections).toHaveLength(1);
});

test('Ask is off, and says why, when the server goes away', async ({ page }) => {
  await fakeConnection(page, ['ai']);
  const ask = await openAsk(page, 'Helper', SILENT_SERVER);

  await loseServer(page);

  await expect(ask.getByRole('status')).toHaveText(/The server does not answer/);
  await ask.getByRole('textbox', { name: DEBUG_BOX }).fill('Why?');
  await expect(ask.getByRole('button', { name: 'Send' })).toBeDisabled();
  await expect(ask.getByRole('button', { name: 'What can I make here?' })).toBeDisabled();
});

test('the Tune maker makes a tune in the chat and adds it as blocks', async ({ page }) => {
  const ask = await openAsk(page, 'Tune maker');
  const blocksBefore = await workspaceBlocks(page).count();

  await ask.getByRole('textbox', { name: 'What tune shall I make?' }).fill('a happy tune in C');
  await ask.getByRole('button', { name: 'Send' }).click();
  await ask.getByRole('button', { name: 'Show the ABC' }).click();
  await expect(ask.getByLabel('The tune in ABC notation')).toContainText('T:Happy');
  await ask.getByRole('button', { name: 'Put it in my project' }).click();

  await expect(ask.getByRole('status')).toHaveText(
    'The tune is added as Start stacks. One undo takes it back.',
  );
  await expect(workspaceBlocks(page)).not.toHaveCount(blocksBefore);
});

test('Reflection asks a question, takes an answer, and sums up', async ({ page }) => {
  const ask = await openAsk(page, 'Reflection');

  await ask.getByRole('button', { name: 'Start talking' }).click();
  const talk = ask.getByRole('log', { name: 'Your talk with the mentor' });
  await expect(talk).toContainText('What did you make today?');
  await ask.getByRole('textbox', { name: 'Your answer' }).fill('A happy tune');
  await ask.getByRole('textbox', { name: 'Your answer' }).press('Enter');
  await expect(talk).toContainText('A happy tune');
  await ask.getByRole('button', { name: 'Sum up now' }).click();

  await expect(ask.getByRole('heading', { name: 'Summary' })).toBeVisible();
  await expect(talk.getByRole('listitem').last()).toHaveText('You learned about repeat.');

  // The project keeps the summary, so it shows before the next talk.
  await ask.getByRole('button', { name: 'New chat' }).click();
  await expect(ask.getByRole('region', { name: 'Summary of your last talk' })).toContainText(
    'You learned about repeat.',
  );
});

test('the Builder puts what it makes in the project and plays it, and Undo takes it back', async ({
  page,
}) => {
  const ask = await openAsk(page, 'Builder');

  await ask.getByRole('textbox').fill('Make a square');
  await ask.getByRole('button', { name: 'Send' }).click();

  await expect(ask.getByText('Made the blocks')).toBeVisible();
  await expect(workspaceBlocks(page).filter({ hasText: 'forward' })).toHaveCount(1);
  await expect(workspaceBlocks(page).filter({ hasText: 'pitch' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(workspaceBlocks(page).filter({ hasText: 'pitch' })).toHaveCount(2);
});
