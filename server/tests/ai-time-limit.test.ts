import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { AiConfig, AiProvider } from '../ai/ai-config.ts';
import type { AiLimit } from '../ai/ai-limits.ts';
import { makeAiRoute, replyWithAnswer } from '../ai/ai-route.ts';
import type { AiTool } from '../ai/ai-route.ts';

const PROVIDER: AiProvider = {
  baseUrl: 'https://provider.test/v1',
  apiKey: 'k',
  model: 'first',
  style: 'openai',
  tokensField: 'max_tokens',
  reasoningEffort: undefined,
};
const NO_LIMIT: AiLimit = { checkLimit: () => undefined, takeCall: () => true, secondsPerAsk: 360 };
const CALL = {
  url: new URL('http://localhost/ai/tool'),
  callerAddress: '::1',
  hungUp: new AbortController().signal,
  body: {},
};
// The app gives up after 370 seconds, and the call takes a moment each way.
const LONGEST_ANSWER_MS = 360_000;

// A tool that can never use the model's words, so it always asks twice.
const NEVER_HAPPY: AiTool = {
  toRequest: () => ({ system: '', messages: [{ role: 'user', text: 'Hi' }], maxTokens: 10 }),
  toReply: () => ({ problem: 'wrong' }),
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(process.stderr, 'write').mockReturnValue(true);
  // The real one runs on a clock the fake timers can't move.
  vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => {
    const stop = new AbortController();
    setTimeout(() => {
      stop.abort();
    }, ms);
    return stop.signal;
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const ANSWER_AFTER_MS = new Map([
  ['slow', 170_000],
  ['quick', 1_000],
]);

// Every model is silent until its call is stopped, but these two.
function slowProviders() {
  const fetchFake = vi.fn(
    (_url: string, { body, signal }: RequestInit) =>
      new Promise<Response>((resolve, reject) => {
        const fail = () => {
          reject(new Error('stopped'));
        };
        if (signal?.aborted === true) fail();
        signal?.addEventListener('abort', fail);
        const sent = typeof body === 'string' ? body : '';
        const model = [...ANSWER_AFTER_MS.keys()].find((name) => sent.includes(`"${name}"`));
        if (model === undefined) return;
        setTimeout(() => {
          resolve(Response.json({ choices: [{ message: { content: `From the ${model} one` } }] }));
        }, ANSWER_AFTER_MS.get(model));
      }),
  );
  vi.stubGlobal('fetch', fetchFake);
  return fetchFake;
}

// Three models that stay silent, then the slow one.
const SLOW_MODELS = ['second', 'third', 'slow'];

// Asks the first model, with these to turn to. Made new for each test, since a silent model rests for a while.
async function askModels(others: readonly string[], tool: AiTool, limit = NO_LIMIT) {
  const config: AiConfig = [{ ...PROVIDER }, ...others.map((model) => ({ ...PROVIDER, model }))];
  const start = Date.now();
  let took: number | undefined;
  const reply = makeAiRoute(
    config,
    limit,
    tool,
  )(CALL).then((given) => {
    took = Date.now() - start;
    return given;
  });
  await vi.advanceTimersByTimeAsync(30 * 60_000);
  return { reply: await reply, took };
}

test('the server answers before the app gives up, however slow its models are', async () => {
  const fetchFake = slowProviders();

  const { reply, took } = await askModels(SLOW_MODELS, NEVER_HAPPY);

  expect(took).toBe(LONGEST_ANSWER_MS);
  expect(reply).toEqual({ status: 502, body: { error: 'provider-down' } });
  // Four for the first ask, and the two the second ask had time for: the rest are not asked.
  expect(fetchFake).toHaveBeenCalledTimes(6);
});

test('words from the first ask are shown when the time is up during the second', async () => {
  slowProviders();
  const tool: AiTool = { ...NEVER_HAPPY, toReplyAnyway: replyWithAnswer };

  const { reply, took } = await askModels(SLOW_MODELS, tool);

  expect(took).toBe(LONGEST_ANSWER_MS);
  expect(reply).toEqual({ status: 200, body: { answer: 'From the slow one' } });
});

test('with 100 seconds for an ask, as behind a proxy that ends a request at 125, more than one model still gets its turn', async () => {
  const fetchFake = slowProviders();

  const { reply, took } = await askModels(SLOW_MODELS, NEVER_HAPPY, {
    ...NO_LIMIT,
    secondsPerAsk: 100,
  });

  expect(took).toBe(100_000);
  expect(reply).toEqual({ status: 502, body: { error: 'provider-down' } });
  // Two for 45 seconds each, and a third for the 10 left.
  expect(fetchFake).toHaveBeenCalledTimes(3);
});

test('with few seconds for an ask, a silent first model still leaves a backup time to answer', async () => {
  slowProviders();
  const quick: AiTool = { ...NEVER_HAPPY, toReply: replyWithAnswer };

  const { reply } = await askModels(['quick'], quick, { ...NO_LIMIT, secondsPerAsk: 40 });

  expect(reply).toEqual({ status: 200, body: { answer: 'From the quick one' } });
});

test('a wait for a busy provider ends when the time is up', async () => {
  const busy = () => Response.json({}, { status: 429, headers: { 'retry-after': '40' } });
  vi.stubGlobal('fetch', () => Promise.resolve(busy()));

  const { took } = await askModels([], NEVER_HAPPY, { ...NO_LIMIT, secondsPerAsk: 20 });

  expect(took).toBe(20_000);
});
