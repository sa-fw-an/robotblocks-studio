import { afterEach, expect, test, vi } from 'vitest';
import { serverAnswers, sentBody } from './fake-server';
import { makeBaseStandIns } from '@rbs/kernel';
import { askAi } from '../ask-ai';
import { SERVER, startAi } from './stand-ins';
import type { FeatureCheck } from '../../server-check/services';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function aiApi(check?: FeatureCheck) {
  const base = makeBaseStandIns();
  base.findText = (key) => `words for ${key}`;
  const kernel = await startAi({ check, base });
  return kernel.apiFor('ai');
}

test("askAi posts the body to the server's route and gives its answer", async () => {
  const fetchFake = serverAnswers({ answer: 'Look at the repeat block.' });
  const api = await aiApi();

  const result = await askAi(api, '/ai/debug', { question: 'Why?' });

  expect(result).toEqual({ isAnswered: true, answer: { answer: 'Look at the repeat block.' } });
  expect(fetchFake.mock.calls[0]?.[0]).toBe(`${SERVER}/ai/debug`);
  expect(sentBody(fetchFake)).toEqual({ question: 'Why?' });
});

test('when the server has no ai feature, askAi says why and asks nothing', async () => {
  const fetchFake = serverAnswers({});
  const api = await aiApi({ isOn: false, reason: 'featureOff' });

  const result = await askAi(api, '/ai/debug', {});

  expect(result).toEqual({ isAnswered: false, words: 'off because featureOff' });
  expect(fetchFake).not.toHaveBeenCalled();
});

test("the server's safe word for a problem becomes this plugin's words", async () => {
  serverAnswers({ error: 'bad-key' }, 502);
  const api = await aiApi();

  expect(await askAi(api, '/ai/debug', {})).toEqual({
    isAnswered: false,
    words: 'words for ai.problems.badKey',
  });
});

test('a server that does not answer gives the no-answer words', async () => {
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')));
  const api = await aiApi();

  expect(await askAi(api, '/ai/debug', {})).toEqual({
    isAnswered: false,
    words: 'words for ai.problems.noAnswer',
  });
});

test('an answer cut short by the token limit gets its own words', async () => {
  serverAnswers({ error: 'too-long' }, 502);
  const api = await aiApi();

  expect(await askAi(api, '/ai/debug', {})).toEqual({
    isAnswered: false,
    words: 'words for ai.problems.tooLong',
  });
});

test('an AI account with no credit left gets its own words, not busy', async () => {
  serverAnswers({ error: 'no-credit' }, 502);
  const api = await aiApi();

  expect(await askAi(api, '/ai/debug', {})).toEqual({
    isAnswered: false,
    words: 'words for ai.problems.noCredit',
  });
});

test('askAi waits longer than the server can take: two model asks of 180 seconds each', async () => {
  const SERVER_WORST_CASE_MS = 2 * 180_000;
  const timeout = vi.spyOn(AbortSignal, 'timeout');
  serverAnswers({ answer: 'Hi' });
  const api = await aiApi();

  await askAi(api, '/ai/debug', {});

  expect(timeout.mock.calls[0]?.[0]).toBeGreaterThan(SERVER_WORST_CASE_MS);
});
