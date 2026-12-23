import type { Server } from 'node:http';
import { request as sendRequest } from 'node:http';
import { connect } from 'node:net';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { afterEach, expect, test } from 'vitest';
import { readConfig } from '../config.ts';
import { jsonBody } from '../read-body.ts';
import type { Feature, RouterFeature } from '../routes.ts';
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

// Says who the server thinks is calling.
const WHO: Feature = {
  name: 'who',
  makeRoutes: () => ({
    'GET /who': (request) => Promise.resolve({ status: 200, body: request.callerAddress }),
  }),
};
const JSON_TYPE = { 'content-type': 'application/json' };
const running: Server[] = [];

afterEach(() => {
  for (const server of running.splice(0)) server.close();
});

// Port 0 asks the system for any free port, so tests never clash.
async function startOnFreePort(
  environment: Record<string, string>,
  features: (Feature | RouterFeature)[],
) {
  const server = makeServer(readConfig(environment), features);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  running.push(server);
  // A server listening on a port gives its address as an AddressInfo, never as a pipe name.
  const { port } = server.address() as AddressInfo;
  return { address: `http://127.0.0.1:${port}`, port };
}

// Sends the start of a body, then hangs up before the rest.
function hangUpMidBody(port: number): Promise<void> {
  return new Promise((resolve) => {
    const socket = connect(port, '127.0.0.1', () => {
      socket.write(
        'POST /echo HTTP/1.1\r\nHost: x\r\nContent-Type: application/json\r\nContent-Length: 100\r\n\r\n{"hi"',
      );
      socket.destroy();
      resolve();
    });
  });
}

test('an address that is only slashes is not found, like any other wrong one', async () => {
  const { port } = await startOnFreePort({}, []);

  // fetch would tidy the address up first.
  const status = await new Promise((resolve, reject) => {
    sendRequest({ port, host: '127.0.0.1', path: '//' }, (response) => {
      response.resume();
      resolve(response.statusCode);
    })
      .on('error', reject)
      .end();
  });

  expect(status).toBe(404);
});

test('GET /health says the server is up, with no features when none is on', async () => {
  const { address } = await startOnFreePort({}, [ECHO]);

  const response = await fetch(`${address}/health`);

  expect(await response.json()).toEqual({ ok: true, features: [] });
});

test('GET /health lists a feature once its variables are filled in', async () => {
  const { address } = await startOnFreePort({ ECHO_ON: 'yes' }, [ECHO]);

  const response = await fetch(`${address}/health`);

  expect(await response.json()).toEqual({ ok: true, features: ['echo'] });
});

test("a feature's route gets the body read as JSON", async () => {
  const { address } = await startOnFreePort({ ECHO_ON: 'yes' }, [ECHO]);

  const response = await fetch(`${address}/echo`, {
    method: 'POST',
    headers: JSON_TYPE,
    body: '{"hi":1}',
  });

  expect(await response.json()).toEqual({ got: { hi: 1 } });
});

test('a body that is not JSON gets 400', async () => {
  const { address } = await startOnFreePort({ ECHO_ON: 'yes' }, [ECHO]);

  const response = await fetch(`${address}/echo`, {
    method: 'POST',
    headers: JSON_TYPE,
    body: '{hi',
  });

  expect(response.status).toBe(400);
});

test('a feature that is off has no routes: they answer 404', async () => {
  const { address } = await startOnFreePort({}, [ECHO]);

  const response = await fetch(`${address}/echo`, {
    method: 'POST',
    headers: JSON_TYPE,
    body: '{}',
  });

  expect(response.status).toBe(404);
});

test('a route that fails answers 500', async () => {
  const { address } = await startOnFreePort({}, [BROKEN]);

  const response = await fetch(`${address}/broken`);

  expect(response.status).toBe(500);
});

test("a route gets the caller's IP address", async () => {
  const { address } = await startOnFreePort({}, [WHO]);

  const response = await fetch(`${address}/who`);

  expect(await response.text()).toMatch(/127\.0\.0\.1|::1/);
});

test("the browser's first ask from an allowed page gets the CORS headers", async () => {
  const { address } = await startOnFreePort({ ALLOWED_ORIGINS: 'http://app.test' }, []);

  const response = await fetch(`${address}/health`, {
    method: 'OPTIONS',
    headers: { origin: 'http://app.test' },
  });

  expect(response.status).toBe(204);
  expect(response.headers.get('access-control-allow-origin')).toBe('http://app.test');
});

test('a caller that hangs up mid-body never stops the server', async () => {
  const { address, port } = await startOnFreePort({ ECHO_ON: 'yes' }, [ECHO]);
  const unhandled: unknown[] = [];
  const hear = (error: unknown) => unhandled.push(error);
  process.on('unhandledRejection', hear);

  await hangUpMidBody(port);
  await new Promise((resolve) => setTimeout(resolve, 100));
  process.off('unhandledRejection', hear);

  expect(unhandled).toEqual([]);
  expect((await fetch(`${address}/health`)).status).toBe(200);
});

const OVER_THE_LIMIT = 'x'.repeat(5_000_001);

// Starts a POST, sends this much of its body and never finishes it, then gives the status of the answer.
function statusForUnfinishedBody(port: number, headers: Record<string, string>, piece: string) {
  return new Promise<number | undefined>((resolve) => {
    const options = { port, host: '127.0.0.1', method: 'POST', path: '/echo', headers };
    const call = sendRequest(options, (answer) => {
      resolve(answer.statusCode);
    });
    call.on('error', () => undefined);
    call.write(piece);
  });
}

test('a body that says it is over 5 MB gets 413 before it is read', async () => {
  const { port } = await startOnFreePort({ ECHO_ON: 'yes' }, [ECHO]);

  expect(
    await statusForUnfinishedBody(port, { ...JSON_TYPE, 'content-length': '6000000' }, '{'),
  ).toBe(413);
});

test('a body with no length gets 413 as soon as it passes 5 MB, without waiting for its end', async () => {
  const { port } = await startOnFreePort({ ECHO_ON: 'yes' }, [ECHO]);

  expect(await statusForUnfinishedBody(port, JSON_TYPE, OVER_THE_LIMIT)).toBe(413);
});

test('a body too big for the limit of a router feature gets 413', async () => {
  const small: RouterFeature = {
    name: 'small',
    path: '/small',
    makeRouter: () => express.Router().use(jsonBody({ mostBytes: 10 })),
  };
  const { address } = await startOnFreePort({}, [small]);

  const response = await fetch(`${address}/small`, {
    method: 'POST',
    headers: JSON_TYPE,
    body: '{"text":"long"}',
  });

  expect(response.status).toBe(413);
  expect(await response.json()).toEqual({ error: 'too-big' });
});

test('a POST that is not JSON gets 403, so a form on another site cannot send it', async () => {
  const { address } = await startOnFreePort({ ECHO_ON: 'yes' }, [ECHO]);

  const response = await fetch(`${address}/echo`, { method: 'POST', body: '{}' });

  expect(response.status).toBe(403);
});

test('a POST from a page that is not allowed gets 403', async () => {
  const { address } = await startOnFreePort({ ECHO_ON: 'yes' }, [ECHO]);

  const response = await fetch(`${address}/echo`, {
    method: 'POST',
    headers: { ...JSON_TYPE, origin: 'http://other.test' },
    body: '{}',
  });

  expect(response.status).toBe(403);
});

test('a JSON POST from an allowed page runs', async () => {
  const { address } = await startOnFreePort(
    { ECHO_ON: 'yes', ALLOWED_ORIGINS: 'http://app.test' },
    [ECHO],
  );

  const response = await fetch(`${address}/echo`, {
    method: 'POST',
    headers: { ...JSON_TYPE, origin: 'http://app.test' },
    body: '{}',
  });

  expect(response.status).toBe(200);
});

test("the last X-Forwarded-For address is the caller's only when the server trusts a proxy", async () => {
  const forwarded = { 'x-forwarded-for': '203.0.113.7' };
  const { address: trusting } = await startOnFreePort({ TRUST_PROXY: 'yes' }, [WHO]);
  const { address: plain } = await startOnFreePort({}, [WHO]);

  const viaProxy = await fetch(`${trusting}/who`, { headers: forwarded });
  const direct = await fetch(`${plain}/who`, { headers: forwarded });

  expect(await viaProxy.json()).toBe('203.0.113.7');
  expect(await direct.json()).not.toBe('203.0.113.7');
});

test('a caller cannot fake its address by writing its own X-Forwarded-For before the proxy', async () => {
  const { address } = await startOnFreePort({ TRUST_PROXY: 'yes' }, [WHO]);

  const response = await fetch(`${address}/who`, {
    headers: { 'x-forwarded-for': '198.51.100.1, 203.0.113.7' },
  });

  expect(await response.json()).toBe('203.0.113.7');
});

test('every answer tells the browser to take it as data, never as a page', async () => {
  const { address } = await startOnFreePort({}, []);

  const { headers } = await fetch(`${address}/no-such-route`);

  expect(headers.get('x-content-type-options')).toBe('nosniff');
  expect(headers.get('content-security-policy')).toContain("default-src 'none'");
});

test('a caller that sends slowly, and too many callers at once, are cut off', () => {
  const server = makeServer(readConfig({}), []);

  expect(server.headersTimeout).toBe(20_000);
  expect(server.requestTimeout).toBe(120_000);
  expect(server.maxConnections).toBe(3_000);
});
