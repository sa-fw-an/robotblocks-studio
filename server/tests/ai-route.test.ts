import { afterEach, expect, test, vi } from 'vitest';
import type { AiConfig } from '../ai/ai-config.ts';
import { makeAiRoute, replyWithAnswer } from '../ai/ai-route.ts';
import type { AiTool } from '../ai/ai-route.ts';
import { readText } from '../ai/read-input.ts';

const CONFIG: AiConfig = {
  baseUrl: 'https://provider.test/v1',
  apiKey: 'k',
  model: 'm',
  style: 'openai',
  tokensField: 'max_tokens',
  reasoningEffort: undefined,
};

// A tool that asks the model to repeat the body's `say`, and replies with the model's words.
const REPEAT: AiTool = {
  toRequest(body) {
    const say = readText(body, 'say', 20);
    if (say === undefined) return undefined;
    return { system: 'Repeat.', messages: [{ role: 'user', text: say }], maxTokens: 10 };
  },
  toReply: replyWithAnswer,
};

const URL_OF_ROUTE = new URL('http://localhost/ai/repeat');

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function providerSays(text: string) {
  const fetchFake = vi.fn(() =>
    Promise.resolve(Response.json({ choices: [{ message: { content: text } }] })),
  );
  vi.stubGlobal('fetch', fetchFake);
  return fetchFake;
}

test("the route replies with the model's words", async () => {
  providerSays('hello');
  const route = makeAiRoute(CONFIG, () => true, REPEAT);

  const reply = await route({ url: URL_OF_ROUTE, body: { say: 'hello' }, callerAddress: '::1' });

  expect(reply).toEqual({ status: 200, body: { answer: 'hello' } });
});

test('a caller over the limit gets 429, and the model is not asked', async () => {
  const fetchFake = providerSays('hello');
  const route = makeAiRoute(CONFIG, () => false, REPEAT);

  const reply = await route({ url: URL_OF_ROUTE, body: { say: 'hello' }, callerAddress: '::1' });

  expect(reply.status).toBe(429);
  expect(fetchFake).not.toHaveBeenCalled();
});

test('a body that is missing a field, or too long, gets 400', async () => {
  providerSays('hello');
  const route = makeAiRoute(CONFIG, () => true, REPEAT);

  const missing = await route({ url: URL_OF_ROUTE, body: {}, callerAddress: '::1' });
  const tooLong = await route({
    url: URL_OF_ROUTE,
    body: { say: 'x'.repeat(21) },
    callerAddress: '::1',
  });

  expect(missing).toEqual({ status: 400, body: { error: 'bad-request' } });
  expect(tooLong.status).toBe(400);
});

test("a provider's problem gets 502 with only its safe word", async () => {
  vi.spyOn(process.stderr, 'write').mockReturnValue(true);
  vi.stubGlobal('fetch', () => Promise.resolve(Response.json({}, { status: 401 })));
  const route = makeAiRoute(CONFIG, () => true, REPEAT);

  const reply = await route({ url: URL_OF_ROUTE, body: { say: 'hi' }, callerAddress: '::1' });

  expect(reply).toEqual({ status: 502, body: { error: 'bad-key' } });
});
