import type { AddressInfo } from 'node:net';
import { onTestFinished, vi } from 'vitest';
import { readConfig } from '../../config.ts';
import { planet } from '../../routes/planet.ts';
import { makeServer } from '../../start-server.ts';
import { signedInAs } from './test-accounts.ts';

/** Starts the server with Planet on, on a free port, and gives back its address. Each start has new rate limits. */
export async function startPlanet(environment: Record<string, string> = {}): Promise<string> {
  const server = makeServer(readConfig({ GIT_PLANET: 'on', ...environment }), [planet]);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  onTestFinished(() => {
    server.close();
  });
  // A server listening on a port gives its address as an AddressInfo, never as a pipe name.
  const { port } = server.address() as AddressInfo;
  return `http://127.0.0.1:${port}/api/github`;
}

/** Gives a way to call Planet's routes with `username` signed in, or nobody for null. It sends `body` as JSON, and gives
 * back the status and the JSON answer. */
export function sendAs(username: string | null) {
  return async (address: string, method: string, path: string, body?: unknown) => {
    const response = await fetch(`${address}${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        ...(username === null ? {} : signedInAs(username)),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const answer: unknown = await response.json();
    return { status: response.status, body: answer };
  };
}

/** Calls one Planet route with Ana signed in, whose the projects are in most tests. */
export const send = sendAs('ana');

let time = Date.now();

/** Moves the clock on until the test ends, past the few seconds for which Planet keeps its counted tags. */
export function moveTimeOn(): void {
  time += 6000;
  vi.useFakeTimers({ toFake: ['Date'], now: time });
  onTestFinished(() => {
    vi.useRealTimers();
  });
}
