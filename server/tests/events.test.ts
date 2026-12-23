import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, expect, test, vi } from 'vitest';
import { readConfig } from '../config.ts';
import type { Feature } from '../routes.ts';
import { MOST_OPEN_CONNECTIONS } from '../routes/events.ts';
import { makeServer } from '../start-server.ts';

const ECHO: Feature = {
  name: 'echo',
  makeRoutes: (environment) =>
    environment.ECHO_ON === 'yes'
      ? { 'GET /echo': () => Promise.resolve({ status: 200, body: {} }) }
      : null,
};
const running: Server[] = [];
const hangUps: AbortController[] = [];

afterEach(() => {
  for (const hangUp of hangUps.splice(0)) hangUp.abort();
  for (const server of running.splice(0)) {
    // An open connection would keep the server from closing.
    server.closeAllConnections();
    server.close();
  }
  vi.useRealTimers();
});

async function startOnFreePort(environment: Record<string, string>): Promise<string> {
  const server = makeServer(readConfig(environment), [ECHO]);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  running.push(server);
  // A server listening on a port gives its address as an AddressInfo, never as a pipe name.
  const { port } = server.address() as AddressInfo;
  return `http://127.0.0.1:${port}`;
}

// Opens the connection, as the app's EventSource does; the test hangs up when it ends.
async function openEvents(address: string, headers: Record<string, string> = {}) {
  const hangUp = new AbortController();
  hangUps.push(hangUp);
  return fetch(`${address}/events`, { headers, signal: hangUp.signal });
}

// Reads the stream until the text so far holds `wanted`.
async function readUntil(response: Response, wanted: string): Promise<string> {
  const reader: ReadableStreamDefaultReader<Uint8Array> | undefined = response.body?.getReader();
  if (reader === undefined) throw new Error('The answer has no body');
  const decoder = new TextDecoder();
  let text = '';
  while (!text.includes(wanted)) {
    const chunk = await reader.read();
    if (chunk.done) break;
    text += decoder.decode(chunk.value, { stream: true });
  }
  reader.releaseLock();
  return text;
}

test('GET /events opens an event stream that says hello with the features that are on', async () => {
  const address = await startOnFreePort({ ECHO_ON: 'yes' });

  const response = await openEvents(address);

  expect(response.headers.get('content-type')).toBe('text/event-stream');
  expect(await readUntil(response, '\n\n')).toBe('event: hello\ndata: {"features":["echo"]}\n\n');
});

test('the stream sends a ping every 25 seconds', async () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  const address = await startOnFreePort({});
  const response = await openEvents(address);
  await readUntil(response, 'hello');

  vi.advanceTimersByTime(25_000);

  expect(await readUntil(response, 'ping')).toBe('event: ping\ndata: {}\n\n');
});

test('an allowed app page may read the stream', async () => {
  const address = await startOnFreePort({ ALLOWED_ORIGINS: 'http://app.test' });

  const response = await openEvents(address, { origin: 'http://app.test' });

  expect(response.headers.get('access-control-allow-origin')).toBe('http://app.test');
});

test('a few classes behind one address can all keep a connection open', async () => {
  const address = await startOnFreePort({});

  const responses = await Promise.all(Array.from({ length: 100 }, () => openEvents(address)));

  expect(responses.filter((response) => response.status !== 200)).toEqual([]);
});

test('one caller may hold only so many connections open at once', async () => {
  const address = await startOnFreePort({});
  for (let count = 0; count < MOST_OPEN_CONNECTIONS; count += 1) {
    await readUntil(await openEvents(address), 'hello');
  }

  const response = await openEvents(address);

  expect(response.status).toBe(429);
  expect(await response.json()).toEqual({ error: 'too-many' });
});

test('a connection that closes makes room for a new one', async () => {
  const address = await startOnFreePort({});
  for (let count = 0; count < MOST_OPEN_CONNECTIONS; count += 1) {
    await readUntil(await openEvents(address), 'hello');
  }
  hangUps[0]?.abort();
  // The server hears the hang-up a moment later; asking again until then is what a real app does too.
  await vi.waitFor(async () => {
    const response = await openEvents(address);
    expect(response.status).toBe(200);
  });
});
