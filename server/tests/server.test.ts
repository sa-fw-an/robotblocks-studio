import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, expect, test } from 'vitest';
import { readConfig } from '../config.ts';
import type { Feature } from '../routes.ts';
import { makeServer } from '../start-server.ts';

const ECHO: Feature = {
  name: 'echo',
  makeRoutes: (environment) =>
    environment.ECHO_ON === 'yes'
      ? {
          'POST /echo': (request) =>
            Promise.resolve({ status: 200, body: { got: request.body ?? null } }),
        }
      : null,
};
const BROKEN: Feature = {
  name: 'broken',
  makeRoutes: () => ({ 'GET /broken': () => Promise.reject(new Error('broken on purpose')) }),
};

const WHO: Feature = {
  name: 'who',
  makeRoutes: () => ({
    'GET /who': (request) => Promise.resolve({ status: 200, body: { ip: request.ip } }),
  }),
};

const running: Server[] = [];

afterEach(() => {
  for (const server of running.splice(0)) server.close();
});

// Port 0 asks the system for any free port, so tests never clash.
async function startOnFreePort(environment: Record<string, string>, features: Feature[]) {
  const server = makeServer(readConfig(environment), features);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  running.push(server);
  // A server listening on a port gives its address as an AddressInfo, never as a pipe name.
  const { port } = server.address() as AddressInfo;
  return `http://localhost:${port}`;
}

test('GET /health says the server is up, with no features when none is on', async () => {
  const address = await startOnFreePort({}, [ECHO]);

  const response = await fetch(`${address}/health`);

  expect(await response.json()).toEqual({ ok: true, features: [] });
});

test('GET /health lists a feature once its variables are filled in', async () => {
  const address = await startOnFreePort({ ECHO_ON: 'yes' }, [ECHO]);

  const response = await fetch(`${address}/health`);

  expect(await response.json()).toEqual({ ok: true, features: ['echo'] });
});

test("a feature's route gets the body read as JSON", async () => {
  const address = await startOnFreePort({ ECHO_ON: 'yes' }, [ECHO]);

  const response = await fetch(`${address}/echo`, { method: 'POST', body: '{"hi":1}' });

  expect(await response.json()).toEqual({ got: { hi: 1 } });
});

test('a body that is not JSON gets 400', async () => {
  const address = await startOnFreePort({ ECHO_ON: 'yes' }, [ECHO]);

  const response = await fetch(`${address}/echo`, { method: 'POST', body: '{hi' });

  expect(response.status).toBe(400);
});

test('a feature that is off has no routes: they answer 404', async () => {
  const address = await startOnFreePort({}, [ECHO]);

  const response = await fetch(`${address}/echo`, { method: 'POST', body: '{}' });

  expect(response.status).toBe(404);
});

test('a route that fails answers 500', async () => {
  const address = await startOnFreePort({}, [BROKEN]);

  const response = await fetch(`${address}/broken`);

  expect(response.status).toBe(500);
});

test("a route gets the caller's IP address", async () => {
  const address = await startOnFreePort({}, [WHO]);

  const response = await fetch(`${address}/who`);

  expect(await response.text()).toMatch(/127\.0\.0\.1|::1/);
});

test("the browser's first ask from an allowed page gets the CORS headers", async () => {
  const address = await startOnFreePort({ ALLOWED_ORIGINS: 'http://app.test' }, []);

  const response = await fetch(`${address}/health`, {
    method: 'OPTIONS',
    headers: { origin: 'http://app.test' },
  });

  expect(response.status).toBe(204);
  expect(response.headers.get('access-control-allow-origin')).toBe('http://app.test');
});
