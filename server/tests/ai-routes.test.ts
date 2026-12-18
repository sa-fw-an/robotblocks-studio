import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, expect, test, vi } from 'vitest';
import { readConfig } from '../config.ts';
import { ai } from '../routes/ai.ts';
import { makeServer } from '../start-server.ts';

const PROVIDER = 'http://provider.test/v1';
const realFetch = fetch;
const running: Server[] = [];

afterEach(() => {
  for (const server of running.splice(0)) server.close();
  vi.unstubAllGlobals();
});

// The real server with the real ai feature; only the AI provider is a stand-in.
async function startAiServer(): Promise<string> {
  vi.stubGlobal('fetch', (url: string, init?: RequestInit) =>
    url.startsWith(PROVIDER)
      ? Promise.resolve(
          Response.json({ choices: [{ message: { content: '- You made a tune.' } }] }),
        )
      : realFetch(url, init),
  );
  const environment = { AI_BASE_URL: PROVIDER, AI_MODEL: 'small' };
  const server = makeServer(readConfig(environment), [ai]);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  running.push(server);
  // A server listening on a port gives its address as an AddressInfo, never as a pipe name.
  const { port } = server.address() as AddressInfo;
  return `http://localhost:${String(port)}`;
}

function postJson(url: string, body: unknown) {
  return fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

test('Sum up now, after one answer, is summed up by the real reflect route', async () => {
  const address = await startAiServer();

  // As the ai plugin sends it: the mentor's unanswered question is left out.
  const response = await postJson(`${address}/ai/reflect`, {
    outline: 'logic.start',
    mentor: 'guide',
    messages: [
      { role: 'mentor', text: 'What did you make?' },
      { role: 'learner', text: 'A tune' },
    ],
    isEnding: true,
  });

  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ answer: '- You made a tune.' });
});

test('a talk that ends with an unanswered question is refused', async () => {
  const address = await startAiServer();

  const response = await postJson(`${address}/ai/reflect`, {
    outline: '',
    mentor: 'guide',
    messages: [{ role: 'mentor', text: 'What did you make?' }],
    isEnding: true,
  });

  expect(response.status).toBe(400);
});
