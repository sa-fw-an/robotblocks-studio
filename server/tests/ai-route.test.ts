import { afterEach, expect, test, vi } from 'vitest';
import type { AiConfig } from '../ai/ai-config.ts';
import type { AiLimit } from '../ai/ai-limits.ts';
import { makeAiRoute, replyWithAnswer } from '../ai/ai-route.ts';
import type { AiTool } from '../ai/ai-route.ts';
import { fieldOf, readTrimmedText } from '../json.ts';

const CONFIG: AiConfig = [
  {
    baseUrl: 'https://provider.test/v1',
    apiKey: 'k',
    model: 'm',
    style: 'openai',
    tokensField: 'max_tokens',
    reasoningEffort: undefined,
  },
];

const NO_LIMIT: AiLimit = { checkLimit: () => undefined, takeCall: () => true, secondsPerAsk: 360 };

// A tool that asks the model to repeat the body's `say`, and replies with the model's words.
const REPEAT: AiTool = {
  toRequest(body) {
    const say = readTrimmedText(fieldOf(body, 'say'), 20);
    if (say === undefined) return undefined;
    return { system: 'Repeat.', messages: [{ role: 'user', text: say }], maxTokens: 10 };
  },
  toReply: replyWithAnswer,
};

// What a call has besides its body. Its caller waits for the answer, so the signal never aborts.
const CALL = {
  url: new URL('http://localhost/ai/repeat'),
  callerAddress: '::1',
  hungUp: new AbortController().signal,
};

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
  const route = makeAiRoute(CONFIG, NO_LIMIT, REPEAT);

  const reply = await route({ ...CALL, body: { say: 'hello' } });

  expect(reply).toEqual({ status: 200, body: { answer: 'hello' } });
});

test('a caller over the limit gets 429, and the model is not asked', async () => {
  const fetchFake = providerSays('hello');
  const route = makeAiRoute(CONFIG, { ...NO_LIMIT, checkLimit: () => 'too-many' }, REPEAT);

  const reply = await route({ ...CALL, body: { say: 'hello' } });

  expect(reply.status).toBe(429);
  expect(fetchFake).not.toHaveBeenCalled();
});

test('a body that is missing a field, or too long, gets 400', async () => {
  providerSays('hello');
  const route = makeAiRoute(CONFIG, NO_LIMIT, REPEAT);

  const missing = await route({ ...CALL, body: {} });
  const tooLong = await route({ ...CALL, body: { say: 'x'.repeat(21) } });

  expect(missing).toEqual({ status: 400, body: { error: 'bad-request' } });
  expect(tooLong.status).toBe(400);
});

test('a caller over the limit is turned away before the body, which may hold a big project, is read', async () => {
  const toRequest = vi.fn(() => undefined);
  const limit: AiLimit = { ...NO_LIMIT, checkLimit: () => 'too-many-today' };
  const route = makeAiRoute(CONFIG, limit, { ...REPEAT, toRequest });

  await route({ ...CALL, body: {} });

  expect(toRequest).not.toHaveBeenCalled();
});

test("once everyone's calls for the day are used, an ask gets 429 with the word for it", async () => {
  vi.spyOn(process.stderr, 'write').mockReturnValue(true);
  const route = makeAiRoute(CONFIG, { ...NO_LIMIT, takeCall: () => false }, REPEAT);

  const reply = await route({ ...CALL, body: { say: 'hi' } });

  expect(reply).toEqual({ status: 429, body: { error: 'all-used-today' } });
});

test('a prompt that grew far too long is never sent', async () => {
  const fetchFake = providerSays('hello');
  const messages = [{ role: 'user' as const, text: 'x'.repeat(145_001) }];
  const tool: AiTool = {
    ...REPEAT,
    toRequest: () => ({ system: '', messages, maxTokens: 10 }),
  };

  const reply = await makeAiRoute(CONFIG, NO_LIMIT, tool)({ ...CALL, body: {} });

  expect(reply.status).toBe(413);
  expect(fetchFake).not.toHaveBeenCalled();
});

test("a provider's problem gets 502 with only its safe word", async () => {
  vi.spyOn(process.stderr, 'write').mockReturnValue(true);
  vi.stubGlobal('fetch', () => Promise.resolve(Response.json({}, { status: 401 })));
  const route = makeAiRoute(CONFIG, NO_LIMIT, REPEAT);

  const reply = await route({ ...CALL, body: { say: 'hi' } });

  expect(reply).toEqual({ status: 502, body: { error: 'bad-key' } });
});

// A tool that needs the model to say "fine".
const NEEDS_FINE: AiTool = {
  toRequest: () => ({
    system: 'Say fine.',
    messages: [{ role: 'user', text: 'Hi' }],
    maxTokens: 10,
  }),
  toReply: (text) =>
    text === 'fine' ? { status: 200, body: { answer: text } } : { problem: 'it must say fine' },
};

function providerSaysInTurn(texts: string[]) {
  const fetchFake = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(() =>
    Promise.resolve(Response.json({ choices: [{ message: { content: texts.shift() ?? '' } }] })),
  );
  vi.stubGlobal('fetch', fetchFake);
  return fetchFake;
}

test('an answer the tool cannot use is sent back once with its problem, and the fixed one is replied', async () => {
  const fetchFake = providerSaysInTurn(['broken', 'fine']);
  const route = makeAiRoute(CONFIG, NO_LIMIT, NEEDS_FINE);

  const reply = await route({ ...CALL, body: {} });

  expect(reply).toEqual({ status: 200, body: { answer: 'fine' } });
  const second = fetchFake.mock.calls[1]?.[1].body;
  expect(typeof second === 'string' ? second : '').toContain('it must say fine');
});

test('an answer still broken after the second ask is a bad answer', async () => {
  vi.spyOn(process.stderr, 'write').mockReturnValue(true);
  const fetchFake = providerSaysInTurn(['broken', 'still broken']);
  const route = makeAiRoute(CONFIG, NO_LIMIT, NEEDS_FINE);

  const reply = await route({ ...CALL, body: {} });

  expect(reply).toEqual({ status: 502, body: { error: 'bad-answer' } });
  expect(fetchFake).toHaveBeenCalledTimes(2);
});

test('words still wrong after the second ask go to the app when the tool can show them anyway', async () => {
  providerSays('wrong');
  const tool: AiTool = {
    ...REPEAT,
    toReply: () => ({ problem: 'always wrong' }),
    toReplyAnyway: (text) => ({ status: 200, body: { anyway: text } }),
  };
  const route = makeAiRoute(CONFIG, NO_LIMIT, tool);

  const reply = await route({ ...CALL, body: { say: 'hi' } });

  expect(reply).toEqual({ status: 200, body: { anyway: 'wrong' } });
});

test('when asking again fails, a tool that can show words anyway gets the first ones', async () => {
  const fetchFake = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ choices: [{ message: { content: 'first' } }] }))
    .mockResolvedValue(Response.json({}, { status: 413 }));
  vi.stubGlobal('fetch', fetchFake);
  const tool: AiTool = {
    ...REPEAT,
    toReply: () => ({ problem: 'always wrong' }),
    toReplyAnyway: (text) => ({ status: 200, body: { anyway: text } }),
  };
  const route = makeAiRoute(CONFIG, NO_LIMIT, tool);

  const reply = await route({ ...CALL, body: { say: 'hi' } });

  expect(reply).toEqual({ status: 200, body: { anyway: 'first' } });
});

test('a request the provider refuses is asked again smaller, when the tool has a smaller one', async () => {
  const answers = [
    new Response('{}', { status: 413 }),
    Response.json({ choices: [{ message: { content: 'short' } }] }),
  ];
  vi.stubGlobal('fetch', () => Promise.resolve(answers.shift()));
  vi.spyOn(process.stderr, 'write').mockReturnValue(true);
  const tool: AiTool = {
    ...REPEAT,
    toReply: (text, _body, isSmall) => replyWithAnswer(`${text} ${String(isSmall)}`),
    toSmallRequest: () => ({ system: '', messages: [{ role: 'user', text: 'hi' }], maxTokens: 5 }),
  };

  const reply = await makeAiRoute(CONFIG, NO_LIMIT, tool)({ ...CALL, body: { say: 'hello' } });

  expect(reply).toEqual({ status: 200, body: { answer: 'short true' } });
});
