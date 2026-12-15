import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import { afterEach, expect, test, vi } from 'vitest';
import contents from '../main';
import info from '../plugin';
import type { ServerCheckService } from '../services';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

async function startServerCheck(address: string | null): Promise<ServerCheckService> {
  const kernel = await startPlugins({
    catalog: [{ info, load: () => Promise.resolve(contents) }],
    chosen: [info.name],
    base: {
      ...makeBaseStandIns(),
      server: { address: () => address },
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

test('a feature the server lists is on, with the address to call', async () => {
  serverAnswers({ ok: true, features: ['ai'] });
  const check = await startServerCheck('http://localhost:8787');

  expect(await check.checkFeature('ai')).toEqual({ isOn: true, address: 'http://localhost:8787' });
});

test('with no server address set, a feature is off and the server is never asked', async () => {
  const fetchFake = serverAnswers({ ok: true, features: ['ai'] });
  const check = await startServerCheck(null);

  expect(await check.checkFeature('ai')).toEqual({ isOn: false, reason: 'noAddress' });
  expect(fetchFake).not.toHaveBeenCalled();
});

test('a server that does not answer turns the feature off', async () => {
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')));
  const check = await startServerCheck('http://localhost:8787');

  expect(await check.checkFeature('ai')).toEqual({ isOn: false, reason: 'noAnswer' });
});

test('an answer that is not a health answer counts as no answer', async () => {
  serverAnswers({ hello: 'there' });
  const check = await startServerCheck('http://localhost:8787');

  expect(await check.checkFeature('ai')).toEqual({ isOn: false, reason: 'noAnswer' });
});

test('a feature the server does not list is off', async () => {
  serverAnswers({ ok: true, features: [] });
  const check = await startServerCheck('http://localhost:8787');

  expect(await check.checkFeature('ai')).toEqual({ isOn: false, reason: 'featureOff' });
});

test('a good answer is kept, so the server is not asked again at once', async () => {
  const fetchFake = serverAnswers({ ok: true, features: ['ai'] });
  const check = await startServerCheck('http://localhost:8787');

  await check.checkFeature('ai');
  await check.checkFeature('planet');

  expect(fetchFake).toHaveBeenCalledOnce();
});

test('whyOff gives the words for the reason, from this plugin', async () => {
  const check = await startServerCheck(null);

  expect(check.whyOff('noAnswer')).toBe('words for server-check.whyOff.noAnswer');
});

test('a kept answer goes stale after a minute, so the server is asked again', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  const fetchFake = serverAnswers({ ok: true, features: ['ai'] });
  const check = await startServerCheck('http://localhost:8787');

  await check.checkFeature('ai');
  vi.setSystemTime(Date.now() + 61_000);
  await check.checkFeature('ai');

  expect(fetchFake).toHaveBeenCalledTimes(2);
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
