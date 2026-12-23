import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach } from 'vitest';
import { readConfig } from '../../config.ts';
import { planet } from '../../routes/planet.ts';
import { makeServer } from '../../start-server.ts';

const running: Server[] = [];

afterEach(() => {
  for (const server of running.splice(0)) server.close();
});

/** Starts the server with Planet on, on a free port, and gives back its address. Each start has new rate limits. */
export async function startPlanet(environment: Record<string, string> = {}): Promise<string> {
  const server = makeServer(readConfig({ GIT_PLANET: 'on', ...environment }), [planet]);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  running.push(server);
  // A server listening on a port gives its address as an AddressInfo, never as a pipe name.
  const { port } = server.address() as AddressInfo;
  return `http://127.0.0.1:${port}/api/github`;
}

/** Calls one Planet route, sending `body` as JSON, and gives back the status and the JSON answer. */
export async function send(address: string, method: string, path: string, body?: unknown) {
  const response = await fetch(`${address}${path}`, {
    method,
    headers: body === undefined ? {} : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const answer: unknown = await response.json();
  return { status: response.status, body: answer };
}
