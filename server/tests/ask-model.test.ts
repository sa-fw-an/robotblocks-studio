import { afterEach, expect, test, vi } from 'vitest';
import type { AiConfig } from '../ai/ai-config.ts';
import { askModel } from '../ai/ask-model.ts';
import type { ModelRequest } from '../ai/model-types.ts';

const OPENAI: AiConfig = {
  baseUrl: 'https://provider.test/v1',
  apiKey: 'secret-key',
  model: 'small',
  style: 'openai',
  tokensField: 'max_tokens',
  reasoningEffort: undefined,
  backup: undefined,
};
// Made new for each test, since a first model that fails rests for a while.
function withBackup(): AiConfig {
  const place = { baseUrl: 'https://spare.test/v1', apiKey: 'spare-key' };
  return { ...OPENAI, backup: { ...OPENAI, ...place, model: 'spare' } };
}
const ANTHROPIC: AiConfig = { ...OPENAI, style: 'anthropic' };
const REQUEST: ModelRequest = {
  system: 'Be kind.',
  messages: [{ role: 'user', text: 'Hello' }],
  maxTokens: 100,
};
// The caller waits for the answer, and nothing is used up yet.
const CALLER_STAYS = { hungUp: new AbortController().signal, takeCall: () => true };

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

  const answer = await askModel(OPENAI, REQUEST, CALLER_STAYS);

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

  await askModel({ ...OPENAI, tokensField: 'max_completion_tokens' }, REQUEST, CALLER_STAYS);

  expect(sentCall(fetchFake).body).toMatchObject({ max_completion_tokens: 100 });
  expect(sentCall(fetchFake).body).not.toHaveProperty('max_tokens');
});

test('the openai style sends no key when none is set, as a local provider needs none', async () => {
  const fetchFake = providerAnswers({ choices: [{ message: { content: 'Hi' } }] });

  await askModel({ ...OPENAI, apiKey: '' }, REQUEST, CALLER_STAYS);

  expect(sentCall(fetchFake).headers).not.toHaveProperty('authorization');
});

test('the anthropic style sends a Messages call with its version and key headers', async () => {
  const fetchFake = providerAnswers({ content: [{ type: 'text', text: 'Hi from the model' }] });

  const answer = await askModel(ANTHROPIC, REQUEST, CALLER_STAYS);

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
  expect(await askModel(OPENAI, REQUEST, CALLER_STAYS)).toEqual({
    problem: 'bad-key',
    detail: 'HTTP 401',
  });

  providerAnswers({ error: { message: 'no such model' } }, 404);
  expect(await askModel(ANTHROPIC, REQUEST, CALLER_STAYS)).toMatchObject({
    problem: 'model-not-found',
  });

  providerAnswers({}, 429);
  expect(await askModel(OPENAI, REQUEST, CALLER_STAYS)).toMatchObject({ problem: 'provider-busy' });

  providerAnswers({}, 503);
  expect(await askModel(OPENAI, REQUEST, CALLER_STAYS)).toMatchObject({ problem: 'provider-busy' });
});

test('a provider that does not answer is down, and the key is never in the problem', async () => {
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('fetch failed')));

  const answer = await askModel(OPENAI, REQUEST, CALLER_STAYS);

  expect(answer).toMatchObject({ problem: 'provider-down' });
  expect(JSON.stringify(answer)).not.toContain('secret-key');
});

test('an answer of another shape, or with no words, is a bad answer', async () => {
  providerAnswers({ something: 'else' });
  expect(await askModel(OPENAI, REQUEST, CALLER_STAYS)).toMatchObject({ problem: 'bad-answer' });

  providerAnswers({ content: [{ type: 'text', text: '  ' }] });
  expect(await askModel(ANTHROPIC, REQUEST, CALLER_STAYS)).toMatchObject({ problem: 'bad-answer' });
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
  expect(await askModel(OPENAI, REQUEST, CALLER_STAYS)).toMatchObject({ problem: 'too-long' });

  providerAnswers({ content: [], stop_reason: 'max_tokens' });
  expect(await askModel(ANTHROPIC, REQUEST, CALLER_STAYS)).toMatchObject({ problem: 'too-long' });
});

test('the openai style sends reasoning_effort only when it is set', async () => {
  const fetchFake = providerAnswers({ choices: [{ message: { content: 'Hi' } }] });

  await askModel(OPENAI, REQUEST, CALLER_STAYS);
  await askModel({ ...OPENAI, reasoningEffort: 'none' }, REQUEST, CALLER_STAYS);

  expect(sentCall(fetchFake).body).not.toHaveProperty('reasoning_effort');
  const [, init] = fetchFake.mock.calls[1] ?? ['', {}];
  expect(JSON.parse(typeof init.body === 'string' ? init.body : '{}')).toMatchObject({
    reasoning_effort: 'none',
  });
});

test('a model that thinks gets a bigger answer limit, so thinking cannot use it up, but never none', async () => {
  const fetchFake = providerAnswers({ choices: [{ message: { content: 'Hi' } }] });

  await askModel({ ...OPENAI, reasoningEffort: 'medium' }, REQUEST, CALLER_STAYS);

  expect(sentCall(fetchFake).body).toMatchObject({ max_tokens: 3000 });
});

test('a busy model hands the same question to the backup model', async () => {
  const fetchFake = vi.fn<(url: string, init: RequestInit) => Promise<Response>>((_url, init) => {
    const body = typeof init.body === 'string' ? init.body : '';
    const isFirst = body.includes('"model":"small"');
    return Promise.resolve(
      isFirst
        ? Response.json({ error: { message: 'busy' } }, { status: 503 })
        : Response.json({ choices: [{ message: { content: 'From the backup' } }] }),
    );
  });
  vi.stubGlobal('fetch', fetchFake);

  const answer = await askModel(withBackup(), REQUEST, CALLER_STAYS);

  expect(answer).toEqual({ text: 'From the backup' });
  expect(fetchFake).toHaveBeenCalledTimes(2);
});

// Stands in for two providers: the first answers with this status, the backup always answers.
function firstAnswers(status: number, headers: Record<string, string> = {}) {
  const fetchFake = vi.fn<(url: string, init: RequestInit) => Promise<Response>>((url) =>
    Promise.resolve(
      url.startsWith('https://provider.test')
        ? Response.json({}, { status, headers })
        : Response.json({ choices: [{ message: { content: 'From the backup' } }] }),
    ),
  );
  vi.stubGlobal('fetch', fetchFake);
  return fetchFake;
}

test("the backup's address gets only the backup's key, never the first provider's", async () => {
  const fetchFake = firstAnswers(429);

  await askModel(withBackup(), REQUEST, CALLER_STAYS);

  const [url, init] = fetchFake.mock.calls[1] ?? ['', {}];
  expect(url).toBe('https://spare.test/v1/chat/completions');
  expect(init.headers).toMatchObject({ authorization: 'Bearer spare-key' });
  expect(JSON.stringify(init)).not.toContain('secret-key');
});

test('a used-up first provider rests: the next question goes straight to the backup', async () => {
  // Even a short wait it asks for is not waited out when a backup can answer now.
  const fetchFake = firstAnswers(429, { 'retry-after': '30' });
  const config = withBackup();

  expect(await askModel(config, REQUEST, CALLER_STAYS)).toEqual({ text: 'From the backup' });
  expect(await askModel(config, REQUEST, CALLER_STAYS)).toEqual({ text: 'From the backup' });

  const hosts = fetchFake.mock.calls.map(([url]) => new URL(url).host);
  expect(hosts).toEqual(['provider.test', 'spare.test', 'spare.test']);
});

test('after its rest the first provider is asked again, and rests longer when it still cannot answer', async () => {
  vi.useFakeTimers();
  const fetchFake = firstAnswers(402);
  const config = withBackup();
  const askedAfter = async (ms: number) => {
    vi.advanceTimersByTime(ms);
    fetchFake.mockClear();
    await askModel(config, REQUEST, CALLER_STAYS);
    return fetchFake.mock.calls.map(([url]) => new URL(url).host)[0];
  };

  expect(await askedAfter(0)).toBe('provider.test');
  expect(await askedAfter(59_000)).toBe('spare.test');
  expect(await askedAfter(1_000)).toBe('provider.test');
  expect(await askedAfter(60_000)).toBe('spare.test');
  expect(await askedAfter(60_000)).toBe('provider.test');
  vi.useRealTimers();
});

test('when the backup is busy too, a resting first provider is still asked', async () => {
  const fetchFake = firstAnswers(429);
  const config = withBackup();
  await askModel(config, REQUEST, CALLER_STAYS);

  fetchFake.mockImplementation((url) =>
    Promise.resolve(
      url.startsWith('https://spare.test')
        ? Response.json({}, { status: 503 })
        : Response.json({ choices: [{ message: { content: 'From the first' } }] }),
    ),
  );

  expect(await askModel(config, REQUEST, CALLER_STAYS)).toEqual({ text: 'From the first' });
});

test('a wrong key is not hidden by the backup, so whoever runs the server hears of it', async () => {
  firstAnswers(401);

  expect(await askModel(withBackup(), REQUEST, CALLER_STAYS)).toMatchObject({ problem: 'bad-key' });
});

test('with no backup model, a busy model stays busy', async () => {
  providerAnswers({ error: { message: 'busy' } }, 503);

  expect(await askModel(OPENAI, REQUEST, CALLER_STAYS)).toMatchObject({ problem: 'provider-busy' });
});

test('an account with no credit left is no-credit, not busy, whatever the provider', async () => {
  const openAi = {
    error: { message: 'You have no credits remaining', code: 'credit_balance_exhausted' },
  };
  providerAnswers(openAi, 429);
  expect(await askModel(OPENAI, REQUEST, CALLER_STAYS)).toEqual({
    problem: 'no-credit',
    detail: 'HTTP 429',
  });

  providerAnswers({ error: { type: 'insufficient_quota', code: 'insufficient_quota' } }, 429);
  expect(await askModel(OPENAI, REQUEST, CALLER_STAYS)).toMatchObject({ problem: 'no-credit' });

  providerAnswers(
    { type: 'error', error: { type: 'billing_error', message: 'Billing error' } },
    400,
  );
  expect(await askModel(ANTHROPIC, REQUEST, CALLER_STAYS)).toMatchObject({ problem: 'no-credit' });

  providerAnswers({ error: { code: 402, message: 'Insufficient credits' } }, 402);
  expect(await askModel(OPENAI, REQUEST, CALLER_STAYS)).toMatchObject({ problem: 'no-credit' });
});

test('a plain 429 rate limit is still busy', async () => {
  providerAnswers({ error: { type: 'rate_limit_error', message: 'Rate limited' } }, 429);

  expect(await askModel(ANTHROPIC, REQUEST, CALLER_STAYS)).toMatchObject({
    problem: 'provider-busy',
  });
});

test('a busy provider that says to wait a short while is asked once more after the wait', async () => {
  vi.useFakeTimers();
  const busy = Response.json({}, { status: 429, headers: { 'retry-after': '2' } });
  const fetchFake = vi
    .fn<(url: string, init: RequestInit) => Promise<Response>>()
    .mockResolvedValueOnce(busy)
    .mockResolvedValue(Response.json({ choices: [{ message: { content: 'Hi' } }] }));
  vi.stubGlobal('fetch', fetchFake);

  const answer = askModel(OPENAI, REQUEST, CALLER_STAYS);
  await vi.advanceTimersByTimeAsync(2_000);

  expect(await answer).toEqual({ text: 'Hi' });
  expect(fetchFake).toHaveBeenCalledTimes(2);
  vi.useRealTimers();
});

test('a busy provider that says to wait long is not asked again', async () => {
  const fetchFake = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(() =>
    Promise.resolve(Response.json({}, { status: 429, headers: { 'retry-after': '600' } })),
  );
  vi.stubGlobal('fetch', fetchFake);

  expect(await askModel(OPENAI, REQUEST, CALLER_STAYS)).toEqual({
    problem: 'provider-busy',
    detail: 'HTTP 429',
  });
  expect(fetchFake).toHaveBeenCalledTimes(1);
});

test('a first model that stays silent for 45 seconds is given up on, and the backup is asked', async () => {
  vi.useFakeTimers();
  // The real one runs on a clock the fake timers can't move.
  vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => {
    const stop = new AbortController();
    setTimeout(() => {
      stop.abort();
    }, ms);
    return stop.signal;
  });
  const fetchFake = vi.fn((_url: string, { body, signal }: RequestInit) => {
    if (typeof body === 'string' && body.includes('"spare"')) {
      return Promise.resolve(Response.json({ choices: [{ message: { content: 'Hi' } }] }));
    }
    return new Promise<Response>((_resolve, reject) => {
      signal?.addEventListener('abort', () => {
        reject(new Error('stopped'));
      });
    });
  });
  vi.stubGlobal('fetch', fetchFake);

  const answer = askModel(withBackup(), REQUEST, CALLER_STAYS);
  await vi.advanceTimersByTimeAsync(45_000);

  expect(await answer).toEqual({ text: 'Hi' });
  vi.restoreAllMocks();
  vi.useRealTimers();
});
