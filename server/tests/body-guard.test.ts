import type { Server } from 'node:http';
import { connect } from 'node:net';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { afterEach, expect, test } from 'vitest';
import { guardBodies } from '../body-guard.ts';
import { jsonBody } from '../read-body.ts';
import type { ShareLimits } from '../shares.ts';

const running: Server[] = [];

afterEach(() => {
  for (const server of running.splice(0)) server.close();
});

async function startWith(limits: ShareLimits): Promise<number> {
  const app = express();
  // Express writes an error to the console, unless it runs in production.
  app.set('env', 'test');
  app.use(guardBodies(limits), jsonBody({ mostBytes: 1000 }), (_request, response) => {
    response.json('read');
  });
  const server = app.listen(0, '127.0.0.1');
  running.push(server);
  await new Promise((resolve) => server.once('listening', resolve));
  // A server listening on a port gives its address as an AddressInfo, never as a pipe name.
  return (server.address() as AddressInfo).port;
}

const post = async (port: number, letters: number) =>
  (await fetch(`http://127.0.0.1:${port}`, { method: 'POST', body: `"${'x'.repeat(letters)}"` }))
    .status;

// Says a body of 90 bytes comes, sends only this much of it, and stays.
async function startBody(port: number, method: string, sent: string) {
  const socket = connect(port, '127.0.0.1');
  socket.write(`${method} / HTTP/1.1\r\nHost: x\r\nContent-Length: 90\r\n\r\n${sent}`);
  await new Promise((resolve) => setTimeout(resolve, 50));
  return socket;
}

test.each([
  { perCaller: 100, total: 1000 },
  { perCaller: 1000, total: 100 },
])('bodies over the limits get 503 until the ones before them end: %o', async (limits) => {
  const port = await startWith(limits);
  const slow = await startBody(port, 'POST', 'x'.repeat(80));

  expect(await post(port, 30)).toBe(503);
  slow.destroy();

  await expect.poll(() => post(port, 30)).toBe(200);
});

test('a caller that only says it will send a body takes no memory from the others', async () => {
  const port = await startWith({ perCaller: 100, total: 100 });
  const idle = [await startBody(port, 'POST', ''), await startBody(port, 'GET', '')];

  expect(await post(port, 90)).toBe(200);

  for (const socket of idle) socket.destroy();
});
