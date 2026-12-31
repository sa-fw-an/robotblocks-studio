import { afterEach, expect, onTestFinished, test, vi } from 'vitest';
import type { AiProvider } from '../ai/ai-config.ts';
import { askModel } from '../ai/ask-model.ts';
import { CALLER_STAYS, OPENAI, REQUEST } from './ask-model-parts.ts';

// The wait is kept instead of waited: fake timers don't reach this module.
const waitFake = vi.hoisted(() => vi.fn<(ms: number) => Promise<void>>(() => Promise.resolve()));
vi.mock('node:timers/promises', () => ({ setTimeout: waitFake }));

const ANTHROPIC: AiProvider = { ...OPENAI, style: 'anthropic' };

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Stands in for the provider: answers every call with this JSON and status, and keeps the calls. */
function providerAnswers(answer: unknown, status = 200) {
  const fetchFake = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(() =>
    Promise.resolve(Response.json(answer, { status })),
  );
  vi.stubGlobal('fetch', fetchFake);
  return fetchFake;
}

function sentCall(fetchFake: ReturnType<typeof providerAnswers>) {
  const [url, init] = fetchFake.mock.calls[0] ?? ['', {}];
  const body = typeof init.body === 'string' ? init.body : '';
  return { url, headers: init.headers, body: JSON.parse(body) as unknown };
}

test('the openai style sends a Chat Completions call with the rules as the system message', async () => {
  const fetchFake = providerAnswers({ choices: [{ message: { content: ' Hi! ' } }] });

  const answer = await askModel([OPENAI], REQUEST, CALLER_STAYS);

  expect(answer).toEqual({ text: 'Hi!' });
  const call = sentCall(fetchFake);
  expect(call.url).toBe('https://provider.test/v1/chat/completions');
  expect(call.headers).toMatchObject({ authorization: 'Bearer secret-key' });
  expect(call.body).toEqual({
    model: 'small',
    max_tokens: 100,
    messages: [
      { role: 'system', content: 'Be kind.' },
      { role: 'user', content: 'Hello' },
    ],
  });
});

test('the openai style can name the longest answer max_completion_tokens, for newer OpenAI models', async () => {
  const fetchFake = providerAnswers({ choices: [{ message: { content: 'Hi' } }] });

  await askModel([{ ...OPENAI, tokensField: 'max_completion_tokens' }], REQUEST, CALLER_STAYS);

  expect(sentCall(fetchFake).body).toMatchObject({ max_completion_tokens: 100 });
  expect(sentCall(fetchFake).body).not.toHaveProperty('max_tokens');
});

test('the openai style sends no key when none is set, as a local provider needs none', async () => {
  const fetchFake = providerAnswers({ choices: [{ message: { content: 'Hi' } }] });

  await askModel([{ ...OPENAI, apiKey: '' }], REQUEST, CALLER_STAYS);

  expect(sentCall(fetchFake).headers).not.toHaveProperty('authorization');
});

test('the anthropic style sends a Messages call with its version and key headers', async () => {
  const fetchFake = providerAnswers({ content: [{ type: 'text', text: 'Hi from the model' }] });

  const answer = await askModel([ANTHROPIC], REQUEST, CALLER_STAYS);

  expect(answer).toEqual({ text: 'Hi from the model' });
  const call = sentCall(fetchFake);
  expect(call.url).toBe('https://provider.test/v1/messages');
  expect(call.headers).toMatchObject({ 'x-api-key': 'secret-key' });
  expect(call.headers).toHaveProperty('anthropic-version');
  expect(call.body).toEqual({
    model: 'small',
    max_tokens: 100,
    system: 'Be kind.',
    messages: [{ role: 'user', content: 'Hello' }],
  });
});

test('a wrong key, a missing model and a busy provider each get their own safe word', async () => {
  providerAnswers({ error: { message: 'Incorrect API key secret-key' } }, 401);
  expect(await askModel([OPENAI], REQUEST, CALLER_STAYS)).toEqual({
    problem: 'bad-key',
    detail: 'HTTP 401',
  });

  providerAnswers({ error: { message: 'no such model' } }, 404);
  expect(await askModel([ANTHROPIC], REQUEST, CALLER_STAYS)).toMatchObject({
    problem: 'model-not-found',
  });

  providerAnswers({ error: { type: 'rate_limit_error', message: 'Rate limited' } }, 429);
  expect(await askModel([OPENAI], REQUEST, CALLER_STAYS)).toMatchObject({
    problem: 'provider-busy',
  });

  providerAnswers({}, 503);
  expect(await askModel([OPENAI], REQUEST, CALLER_STAYS)).toMatchObject({
    problem: 'provider-busy',
  });
});

test('a provider that does not answer is down, and the key is never in the problem', async () => {
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('fetch failed')));

  const answer = await askModel([OPENAI], REQUEST, CALLER_STAYS);

  expect(answer).toMatchObject({ problem: 'provider-down' });
  expect(JSON.stringify(answer)).not.toContain('secret-key');
});

test('an answer of another shape, or with no words, is a bad answer', async () => {
  providerAnswers({ something: 'else' });
  expect(await askModel([OPENAI], REQUEST, CALLER_STAYS)).toMatchObject({ problem: 'bad-answer' });

  providerAnswers({ content: [{ type: 'text', text: '  ' }] });
  expect(await askModel([ANTHROPIC], REQUEST, CALLER_STAYS)).toMatchObject({
    problem: 'bad-answer',
  });
});

test.each([
  ['before the answer', '<think>\nA draft: {"a": 1}\n</think>\n\nHi', 'Hi'],
  ['in two parts', '<think>One</think>\n<think></think>Hi', 'Hi'],
])('thinking %s is left out', async (_where, content, text) => {
  providerAnswers({ choices: [{ message: { content } }] });
  expect(await askModel([OPENAI], REQUEST, CALLER_STAYS)).toEqual({ text });

  providerAnswers({ content: [{ type: 'text', text: content }] });
  expect(await askModel([ANTHROPIC], REQUEST, CALLER_STAYS)).toEqual({ text });
});

test('an answer that is only thinking has no words', async () => {
  providerAnswers({ choices: [{ message: { content: '<think>Hmm</think>' } }] });

  expect(await askModel([OPENAI], REQUEST, CALLER_STAYS)).toMatchObject({ problem: 'bad-answer' });
});

test.each([
  ["in a program's own text", "mouse.print('<think>Hmm</think>');"],
  ['with no end', '<think>Use a repeat block.'],
])('a thinking tag %s stays', async (_where, content) => {
  providerAnswers({ choices: [{ message: { content } }] });

  expect(await askModel([OPENAI], REQUEST, CALLER_STAYS)).toEqual({ text: content });
});

test('an answer cut short by the token limit is too-long, not half a sentence', async () => {
  providerAnswers({
    choices: [
      {
        message: { content: 'Your turtle is drawing four sides, but it is not' },
        finish_reason: 'length',
      },
    ],
  });
  expect(await askModel([OPENAI], REQUEST, CALLER_STAYS)).toMatchObject({ problem: 'too-long' });

  providerAnswers({ content: [], stop_reason: 'max_tokens' });
  expect(await askModel([ANTHROPIC], REQUEST, CALLER_STAYS)).toMatchObject({ problem: 'too-long' });
});

test('the openai style sends reasoning_effort only when it is set', async () => {
  const fetchFake = providerAnswers({ choices: [{ message: { content: 'Hi' } }] });

  await askModel([OPENAI], REQUEST, CALLER_STAYS);
  await askModel([{ ...OPENAI, reasoningEffort: 'none' }], REQUEST, CALLER_STAYS);

  expect(sentCall(fetchFake).body).not.toHaveProperty('reasoning_effort');
  const [, init] = fetchFake.mock.calls[1] ?? ['', {}];
  expect(JSON.parse(typeof init.body === 'string' ? init.body : '{}')).toMatchObject({
    reasoning_effort: 'none',
  });
});

test('a model that thinks gets a bigger answer limit, so thinking cannot use it up, but never none', async () => {
  const fetchFake = providerAnswers({ choices: [{ message: { content: 'Hi' } }] });

  await askModel([{ ...OPENAI, reasoningEffort: 'medium' }], REQUEST, CALLER_STAYS);

  expect(sentCall(fetchFake).body).toMatchObject({ max_tokens: 3000 });
});

test('an account with no credit left is no-credit, not busy, whatever the provider', async () => {
  const openAi = {
    error: { message: 'You have no credits remaining', code: 'credit_balance_exhausted' },
  };
  providerAnswers(openAi, 429);
  expect(await askModel([OPENAI], REQUEST, CALLER_STAYS)).toEqual({
    problem: 'no-credit',
    detail: 'HTTP 429',
  });

  providerAnswers({ error: { type: 'insufficient_quota', code: 'insufficient_quota' } }, 429);
  expect(await askModel([OPENAI], REQUEST, CALLER_STAYS)).toMatchObject({ problem: 'no-credit' });

  providerAnswers(
    { type: 'error', error: { type: 'billing_error', message: 'Billing error' } },
    400,
  );
  expect(await askModel([ANTHROPIC], REQUEST, CALLER_STAYS)).toMatchObject({
    problem: 'no-credit',
  });

  providerAnswers({ error: { code: 402, message: 'Insufficient credits' } }, 402);
  expect(await askModel([OPENAI], REQUEST, CALLER_STAYS)).toMatchObject({ problem: 'no-credit' });
});

/** A provider that is busy once, with these headers, and answers `Hi` after that. */
function busyOnce(headers: Record<string, string>) {
  const fetchFake = vi
    .fn<(url: string, init: RequestInit) => Promise<Response>>()
    .mockResolvedValueOnce(Response.json({}, { status: 429, headers }))
    .mockResolvedValue(Response.json({ choices: [{ message: { content: 'Hi' } }] }));
  vi.stubGlobal('fetch', fetchFake);
  return fetchFake;
}

test.each([
  ['seconds', { 'retry-after': '2' }],
  ['a date', { 'retry-after': 'Thu, 31 Dec 2026 12:00:02 GMT' }],
  ['exact milliseconds, before the seconds', { 'retry-after-ms': '2000', 'retry-after': '3' }],
  ['seconds, when the milliseconds make no sense', { 'retry-after-ms': 'x', 'retry-after': '2' }],
])(
  'a busy provider that says to wait a short while, in %s, is asked once more then',
  async (_form, headers) => {
    vi.useFakeTimers({ now: new Date('2026-12-31T12:00:00Z') });
    onTestFinished(() => {
      vi.useRealTimers();
    });
    const fetchFake = busyOnce(headers);

    const answer = await askModel([OPENAI], REQUEST, CALLER_STAYS);

    expect(waitFake.mock.lastCall?.[0]).toBe(2_000);
    expect(answer).toEqual({ text: 'Hi' });
    expect(fetchFake).toHaveBeenCalledTimes(2);
  },
);

test.each([
  ['long', { 'retry-after': '600' }],
  ['long, in milliseconds', { 'retry-after-ms': '40001' }],
  ['until a date long after', { 'retry-after': 'Fri, 31 Dec 2100 12:00:00 GMT' }],
  ['until a date gone by', { 'retry-after': 'Thu, 31 Dec 2020 12:00:00 GMT' }],
  ['in words nobody can read', { 'retry-after': 'soon' }],
])('a busy provider that says to wait %s is not asked again', async (_wait, headers) => {
  const fetchFake = busyOnce(headers);

  expect(await askModel([OPENAI], REQUEST, CALLER_STAYS)).toEqual({
    problem: 'provider-busy',
    detail: 'HTTP 429',
  });
  expect(fetchFake).toHaveBeenCalledTimes(1);
});
