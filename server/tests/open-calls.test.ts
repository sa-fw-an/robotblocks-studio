import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { afterEach, expect, test } from 'vitest';
import { limitOpenCalls } from '../open-calls.ts';

let running: Server | undefined;

afterEach(() => {
  running?.closeAllConnections();
  running?.close();
});

test('one caller holds only so many calls open at once, and others still get in', async () => {
  const app = express();
  app.set('trust proxy', 1);
  app.use(limitOpenCalls({ perCaller: 2, total: Infinity }));
  // Answers its start, then stays open like an event stream.
  app.get('/stay', (_request, response) => {
    response.writeHead(200);
    response.write('hello');
  });
  const server = app.listen(0, '127.0.0.1');
  running = server;
  await new Promise((resolve) => server.once('listening', resolve));
  // A server listening on a port gives its address as an AddressInfo, never as a pipe name.
  const { port } = server.address() as AddressInfo;
  const hangUp = new AbortController();
  const statusFor = async (caller: string) =>
    (
      await fetch(`http://127.0.0.1:${port}/stay`, {
        headers: { 'x-forwarded-for': caller },
        signal: hangUp.signal,
      })
    ).status;

  expect([await statusFor('10.0.0.1'), await statusFor('10.0.0.1')]).toEqual([200, 200]);
  expect(await statusFor('10.0.0.1')).toBe(429);
  expect(await statusFor('10.0.0.2')).toBe(200);
  hangUp.abort();

  await expect
    .poll(
      async () =>
        (
          await fetch(`http://127.0.0.1:${port}/gone`, {
            headers: { 'x-forwarded-for': '10.0.0.1' },
          })
        ).status,
    )
    .toBe(404);
});
