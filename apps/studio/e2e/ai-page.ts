import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openApp, pickPreset, turnOnPlugins } from './app-page';
import { showTool } from './tool-page';

/** The port our server listens on in these tests, apart from a server you may run yourself. */
const AI_SERVER_PORT = 8797;
// The server listens on 127.0.0.1 only, so the address names it, not localhost, which may mean ::1.
const AI_SERVER = `http://127.0.0.1:${String(AI_SERVER_PORT)}`;
const PREVIEW_PAGE = 'http://localhost:4173';

/** What the fake AI provider says, chosen by words in the tool's rules. */
export type FakeAnswers = { hint: string; tune: string; question: string; summary: string };

function answerFor(rules: string, answers: FakeAnswers): string {
  if (rules.includes('coding coach')) return answers.hint;
  if (rules.includes('ABC notation')) return answers.tune;
  if (rules.includes('sum up')) return answers.summary;
  return answers.question;
}

/** A fake AI provider in the OpenAI style, on a free port: it answers every call at once. */
export async function startFakeProvider(answers: FakeAnswers): Promise<Server> {
  const provider = createServer((request, response) => {
    let body = '';
    request.on('data', (chunk: Buffer) => (body += chunk.toString()));
    request.on('end', () => {
      // The whole call is searched, so the tool's rules are found wherever the style puts them.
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

/** Opens the app with the Studio preset, turns the AI tools on, sets the server address, and opens a tool. */
export async function openAiTool(page: Page, title: string, address = AI_SERVER): Promise<Locator> {
  await openApp(page);
  await pickPreset(page, 'Studio');
  await turnOnPlugins(page, ['AI tools']);
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  const settings = page.getByRole('dialog', { name: 'Settings' });
  await settings.getByRole('button', { name: 'General' }).click();
  await settings.getByRole('textbox', { name: 'Server address' }).fill(address);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  return showTool(page, title);
}
