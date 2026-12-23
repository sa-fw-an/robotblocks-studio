import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import type { ServerConnection } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import contents from '../main';
import info from '../plugin';
import type { ServerCheckService } from '../services';

afterEach(() => {
  vi.unstubAllGlobals();
});

// A stand-in for the app's connection to the server: a test sets it with `change`.
function makeConnection(first: ServerConnection) {
  let connection = first;
  const listeners = new Set<() => void>();
  return {
    connection: () => connection,
    watchConnection(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    change(next: ServerConnection) {
      connection = next;
      for (const listener of listeners) listener();
    },
  };
}

async function startServerCheck(
  address: string | null,
  connection = makeConnection({ kind: 'connecting' }),
): Promise<ServerCheckService> {
  const kernel = await startPlugins({
    catalog: [{ info, load: () => Promise.resolve(contents) }],
    chosen: [info.name],
    base: {
      ...makeBaseStandIns(),
      server: { address: () => address, ...connection },
      findText: (key) => `words for ${key}`,
    },
    reportError: (error) => {
      throw error;
    },
  });
  return kernel.apiFor(info.name).services.get<ServerCheckService>('server-check');
}

function serverAnswers(answer: unknown) {
  const fetchFake = vi.fn(() => Promise.resolve(Response.json(answer)));
  vi.stubGlobal('fetch', fetchFake);
  return fetchFake;
}

test('while connected, a feature the server offers is on at once, and nothing is asked', async () => {
  const fetchFake = serverAnswers({});
  const connected = makeConnection({ kind: 'connected', features: ['ai'] });
  const check = await startServerCheck('http://localhost:8787', connected);

  expect(await check.checkFeature('ai')).toEqual({ isOn: true, address: 'http://localhost:8787' });
  expect(fetchFake).not.toHaveBeenCalled();
});

test('while connected, a feature the server does not offer is off', async () => {
  const connected = makeConnection({ kind: 'connected', features: [] });
  const check = await startServerCheck('http://localhost:8787', connected);

  expect(await check.checkFeature('ai')).toEqual({ isOn: false, reason: 'featureOff' });
});

test('with no server address set, a feature is off and the server is never asked', async () => {
  const fetchFake = serverAnswers({ ok: true, features: ['ai'] });
  const check = await startServerCheck(null);

  expect(await check.checkFeature('ai')).toEqual({ isOn: false, reason: 'noAddress' });
  expect(fetchFake).not.toHaveBeenCalled();
});

test('while the connection is still opening, the server is asked once at /health', async () => {
  const fetchFake = serverAnswers({ ok: true, features: ['ai'] });
  const check = await startServerCheck('http://localhost:8787');

  expect(await check.checkFeature('ai')).toEqual({ isOn: true, address: 'http://localhost:8787' });
  expect(fetchFake).toHaveBeenCalledExactlyOnceWith(
    'http://localhost:8787/health',
    expect.anything(),
  );
});

test('a server that does not answer turns the feature off', async () => {
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')));
  const check = await startServerCheck(
    'http://localhost:8787',
    makeConnection({ kind: 'lost', features: [] }),
  );

  expect(await check.checkFeature('ai')).toEqual({ isOn: false, reason: 'noAnswer' });
});

test('an answer that is not a health answer counts as no answer', async () => {
  serverAnswers({ hello: 'there' });
  const check = await startServerCheck('http://localhost:8787');

  expect(await check.checkFeature('ai')).toEqual({ isOn: false, reason: 'noAnswer' });
});

test('watchFeature shows each change of the connection, and asks the server nothing', async () => {
  const fetchFake = serverAnswers({});
  const connection = makeConnection({ kind: 'connecting' });
  const check = await startServerCheck('http://localhost:8787', connection);
  const shown: unknown[] = [];
  check.watchFeature('ai', (found) => shown.push(found));

  connection.change({ kind: 'connected', features: ['ai'] });
  connection.change({ kind: 'lost', features: [] });

  expect(shown).toEqual([
    { isOn: true, address: 'http://localhost:8787' },
    { isOn: false, reason: 'noAnswer' },
  ]);
  expect(fetchFake).not.toHaveBeenCalled();
});

test('watchFeature stops showing once stopped', async () => {
  const connection = makeConnection({ kind: 'connecting' });
  const check = await startServerCheck('http://localhost:8787', connection);
  const shown: unknown[] = [];
  const stop = check.watchFeature('ai', (found) => shown.push(found));

  stop();
  connection.change({ kind: 'connected', features: ['ai'] });

  expect(shown).toEqual([]);
});

test('whyOff gives the words for the reason, from this plugin', async () => {
  const check = await startServerCheck(null);

  expect(check.whyOff('noAnswer')).toBe('words for server-check.whyOff.noAnswer');
});

test('call posts a JSON body to the route and gives back the answer', async () => {
  const fetchFake = serverAnswers({ projects: [] });
  const check = await startServerCheck('http://localhost:8787');

  const answer = await check.call('/planet/publish', { body: { title: 'Hi' }, waitMs: 1000 });

  expect(answer).toEqual({ isOk: true, value: { projects: [] } });
  expect(fetchFake).toHaveBeenCalledWith(
    'http://localhost:8787/planet/publish',
    expect.objectContaining({ method: 'POST', body: '{"title":"Hi"}' }),
  );
});

test("call gives the server's error code when the server says no", async () => {
  vi.stubGlobal('fetch', () =>
    Promise.resolve(Response.json({ error: 'too-many' }, { status: 429 })),
  );
  const check = await startServerCheck('http://localhost:8787');

  expect(await check.call('/ai/debug', { waitMs: 1000 })).toEqual({
    isOk: false,
    error: 'too-many',
  });
});

test('call gives no-answer when the server does not answer', async () => {
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')));
  const check = await startServerCheck('http://localhost:8787');

  expect(await check.call('/ai/debug', { waitMs: 1000 })).toEqual({
    isOk: false,
    error: 'no-answer',
  });
});

test('call gives no-answer when no server address is set', async () => {
  const fetchFake = serverAnswers({});
  const check = await startServerCheck(null);

  expect(await check.call('/ai/debug', { waitMs: 1000 })).toEqual({
    isOk: false,
    error: 'no-answer',
  });
  expect(fetchFake).not.toHaveBeenCalled();
});

test('call ends with no-answer, and closes its connection, when its stop signal aborts', async () => {
  const signals: (AbortSignal | null | undefined)[] = [];
  vi.stubGlobal('fetch', (_url: string, { signal }: RequestInit) => {
    signals.push(signal);
    return new Promise((_resolve, reject) => {
      signal?.addEventListener('abort', () => {
        reject(new Error('stopped'));
      });
    });
  });
  const check = await startServerCheck('http://localhost:8787');
  const stop = new AbortController();

  const answer = check.call('/ai/debug', { waitMs: 1000, stop: stop.signal });
  stop.abort();

  expect(await answer).toEqual({ isOk: false, error: 'no-answer' });
  expect(signals[0]?.aborted).toBe(true);
});
