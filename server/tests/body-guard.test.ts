import type { Server } from 'node:http';
import { connect } from 'node:net';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { afterEach, expect, test } from 'vitest';
import { guardBodies } from '../body-guard.ts';

const running: Server[] = [];

afterEach(() => {
  for (const server of running.splice(0)) server.close();
});

async function startWith(limits: { perCaller: number; total: number }): Promise<number> {
  const app = express();
  app.use(guardBodies(limits), express.text(), (_request, response) => {
    response.json('read');
  });
  const server = app.listen(0, '127.0.0.1');
  running.push(server);
  await new Promise((resolve) => server.once('listening', resolve));
  // A server listening on a port gives its address as an AddressInfo, never as a pipe name.
  return (server.address() as AddressInfo).port;
}

const post = (port: number, body: string) =>
  fetch(`http://127.0.0.1:${port}`, { method: 'POST', body });

// Says a body of 80 bytes comes, sends none of it, and stays.
async function startSlowBody(port: number) {
  const socket = connect(port, '127.0.0.1');
  socket.write(
    'POST / HTTP/1.1\r\nHost: x\r\nContent-Type: text/plain\r\nContent-Length: 80\r\n\r\n',
  );
  await new Promise((resolve) => setTimeout(resolve, 50));
  return socket;
}

test.each([
  { perCaller: 100, total: 1000 },
  { perCaller: 1000, total: 100 },
])('bodies over the limits get 503 until the ones before them end: %o', async (limits) => {
  const port = await startWith(limits);
  const slow = await startSlowBody(port);

  expect((await post(port, 'x'.repeat(30))).status).toBe(503);
  slow.destroy();

  await expect.poll(async () => (await post(port, 'x'.repeat(30))).status).toBe(200);
});
