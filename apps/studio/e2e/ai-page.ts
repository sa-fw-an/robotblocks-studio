import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openApp, pickPreset, waitForStillPage } from './app-page';
import { setServerAddress } from './server-page';
import { turnOnPlugins } from './settings-page';

/** The port our server listens on in these tests, apart from a server you may run yourself. */
const AI_SERVER_PORT = 8797;
// The server listens on 127.0.0.1 only, so the address names it, not localhost, which may mean ::1.
const AI_SERVER = `http://127.0.0.1:${String(AI_SERVER_PORT)}`;
const PREVIEW_PAGE = 'http://localhost:4173';

/** What the fake AI provider says, chosen by words in the mode's rules, or a program when the
 * learner asks to make a square. */
export type FakeAnswers = {
  hint: string;
  program: string;
  builder: string;
  tune: string;
  question: string;
  summary: string;
};

function answerFor(rules: string, answers: FakeAnswers): string {
  if (rules.includes('You are the Builder')) return answers.builder;
  if (rules.includes('coding coach')) {
    return rules.includes('Make a square') ? answers.program : answers.hint;
  }
  if (rules.includes('ABC notation')) return answers.tune;
  if (rules.includes('short note for a learner')) return answers.summary;
  return answers.question;
}

/** A fake AI provider in the OpenAI style, on a free port: it answers every call at once. */
export async function startFakeProvider(answers: FakeAnswers): Promise<Server> {
  const provider = createServer((request, response) => {
    let body = '';
    request.on('data', (chunk: Buffer) => (body += chunk.toString()));
    request.on('end', () => {
      // The whole call is searched, so the tool's rules are found wherever the style puts them.
      // Left with no answer, so a test can press Stop.
      if (body.includes('Take your time')) return;
      const content = answerFor(body, answers);
      response.writeHead(200, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ choices: [{ message: { role: 'assistant', content } }] }));
    });
  });
  await new Promise<void>((resolve) => provider.listen(0, resolve));
  return provider;
}

/** Starts our server with its ai feature calling the fake provider, and waits until it answers. */
export async function startAiServer(provider: Server): Promise<ChildProcess> {
  // A listening server gives its address as an AddressInfo, never as a pipe name.
  const { port } = provider.address() as AddressInfo;
  const server = spawn('node', ['server/main.ts'], {
    env: {
      ...process.env,
      PORT: String(AI_SERVER_PORT),
      ALLOWED_ORIGINS: PREVIEW_PAGE,
      AI_BASE_URL: `http://localhost:${String(port)}/v1`,
      AI_MODEL: 'fake-model',
      // Every Ask test calls from this computer, so the one-learner limits would stop the later tests.
      AI_PER_MINUTE: '1000',
      AI_PER_CALLER_DAILY: '1000',
      AI_DAILY_TOTAL: '1000',
    },
    stdio: 'ignore',
  });
  await expect
    .poll(() =>
      fetch(`${AI_SERVER}/health`).then(
        (answer) => answer.ok,
        () => false,
      ),
    )
    .toBe(true);
  return server;
}

/** Opens the app with the Studio preset, with its calls sent to the server at `address`, turns Ask on, and opens Ask from
 * its toolbar button, then picks a mode if one is given. */
export async function openAsk(page: Page, mode = 'Helper', address = AI_SERVER): Promise<Locator> {
  await setServerAddress(page, address);
  await openApp(page);
  await pickPreset(page, 'Studio');
  await turnOnPlugins(page, ['Ask']);
  await page.getByRole('button', { name: 'Ask AI' }).click();
  // The first time Ask opens, a notice comes up over it.
  await page
    .getByRole('dialog', { name: 'Before you ask' })
    .getByRole('button', { name: 'Close' })
    .click();
  const ask = page.getByRole('dialog', { name: 'Ask', exact: true });
  await expect(ask).toBeVisible();
  // The mode list closes when its button moves, so it opens once Ask has slid into place.
  await waitForStillPage(page);
  await ask.getByRole('button', { name: /^What Ask does/ }).click();
  await page.getByRole('option', { name: new RegExp(`^${mode}`) }).click();
  return ask;
}
