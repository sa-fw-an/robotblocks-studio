import { afterEach, expect, test, vi } from 'vitest';
import type { AiConfig, AiProvider } from '../ai/ai-config.ts';
import { askModel } from '../ai/ask-model.ts';
import type { ModelRequest } from '../ai/model-types.ts';

const OPENAI: AiProvider = {
  baseUrl: 'https://provider.test/v1',
  apiKey: 'secret-key',
  model: 'small',
  style: 'openai',
  tokensField: 'max_tokens',
  reasoningEffort: undefined,
};
// Made new for each test, since a first model that fails rests for a while.
function withBackup(): AiConfig {
  const place = { baseUrl: 'https://spare.test/v1', apiKey: 'spare-key' };
  return [{ ...OPENAI }, { ...OPENAI, ...place, model: 'spare' }];
}
const REQUEST: ModelRequest = {
  system: 'Be kind.',
  messages: [{ role: 'user', text: 'Hello' }],
  maxTokens: 100,
};
// The caller waits for the answer, and nothing is used up yet.
const CALLER_STAYS = {
  hungUp: new AbortController().signal,
  timeUp: new AbortController().signal,
  secondsPerAsk: 360,
  takeCall: () => true,
};

afterEach(() => {
  vi.unstubAllGlobals();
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

test('with a line of models, each is asked in turn until one answers, and the ones that could not go last', async () => {
  const names: string[] = [];
  const fetchFake = vi.fn((_url: string, { body }: RequestInit) => {
    const { model } = JSON.parse(typeof body === 'string' ? body : '') as { model: string };
    names.push(model);
    return Promise.resolve(
      model === 'third'
        ? Response.json({ choices: [{ message: { content: 'From the third' } }] })
        : Response.json({}, { status: 503 }),
    );
  });
  vi.stubGlobal('fetch', fetchFake);
  const modelNamed = (model: string): AiProvider => ({ ...OPENAI, model });
  const config: AiConfig = [modelNamed('first'), modelNamed('second'), modelNamed('third')];

  expect(await askModel(config, REQUEST, CALLER_STAYS)).toEqual({ text: 'From the third' });
  await askModel(config, REQUEST, CALLER_STAYS);

  expect(names).toEqual(['first', 'second', 'third', 'third']);
});

test('an answer cut short goes to the next model, and the first is still asked first after it', async () => {
  const fetchFake = vi.fn<(url: string, init: RequestInit) => Promise<Response>>((url) =>
    Promise.resolve(
      url.startsWith('https://provider.test')
        ? Response.json({ choices: [{ finish_reason: 'length', message: { content: 'Half' } }] })
        : Response.json({ choices: [{ message: { content: 'From the backup' } }] }),
    ),
  );
  vi.stubGlobal('fetch', fetchFake);
  const config = withBackup();

  expect(await askModel(config, REQUEST, CALLER_STAYS)).toEqual({ text: 'From the backup' });
  await askModel(config, REQUEST, CALLER_STAYS);

  const hosts = fetchFake.mock.calls.map(([url]) => new URL(url).host);
  expect(hosts).toEqual(['provider.test', 'spare.test', 'provider.test', 'spare.test']);
});

test('a wrong key is not hidden by the backup, so whoever runs the server hears of it', async () => {
  firstAnswers(401);

  expect(await askModel(withBackup(), REQUEST, CALLER_STAYS)).toMatchObject({ problem: 'bad-key' });
});

// An answer whose body starts, then ends in this error.
function answerCutBy(error: Error): Response {
  const body = new ReadableStream({
    start: (controller) => {
      controller.enqueue(new TextEncoder().encode('{"choices": ['));
    },
    pull: (controller) => {
      controller.error(error);
    },
  });
  return new Response(body);
}

test.each([
  ['stalls midway rests', answerCutBy(new DOMException('too slow', 'TimeoutError')), 'spare.test'],
  ['is cut off midway rests', answerCutBy(new TypeError('terminated')), 'spare.test'],
  ['is no JSON does not rest', new Response('<html>'), 'provider.test'],
])('a first model whose answer %s', async (_what, first, askedNext) => {
  const fetchFake = firstAnswers(200);
  fetchFake.mockResolvedValueOnce(first);
  const config = withBackup();
  expect(await askModel(config, REQUEST, CALLER_STAYS)).toEqual({ text: 'From the backup' });
  fetchFake.mockClear();

  await askModel(config, REQUEST, CALLER_STAYS);

  expect(new URL(fetchFake.mock.calls[0]?.[0] ?? '').host).toBe(askedNext);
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
