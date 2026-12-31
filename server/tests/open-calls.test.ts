import { createServer } from 'node:http';
import express from 'express';
import { expect, test } from 'vitest';
import { limitOpenCalls } from '../open-calls.ts';
import { listenOnFreePort } from './listen-on-free-port.ts';

test('one caller holds only so many calls open at once, and others still get in', async () => {
  const app = express();
  app.set('trust proxy', 1);
  app.use(limitOpenCalls({ perCaller: 2, total: Infinity }));
  // Answers its start, then stays open like an event stream.
  app.get('/stay', (_request, response) => {
    response.writeHead(200);
    response.write('hello');
  });
  const port = await listenOnFreePort(createServer(app));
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
