import { afterEach, expect, test, vi } from 'vitest';
import type { AiProvider } from '../ai/ai-config.ts';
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
const REQUEST: ModelRequest = {
  system: 'Be kind.',
  messages: [{ role: 'user', text: 'Hello' }],
  maxTokens: 100,
};

afterEach(() => {
  vi.unstubAllGlobals();
});

// A provider that stays silent until the call to it is stopped.
function providerStaysSilent() {
  const fetchFake = vi.fn(
    (_url: string, { signal }: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        const fail = () => {
          reject(new Error('stopped'));
        };
        if (signal?.aborted === true) fail();
        signal?.addEventListener('abort', fail);
      }),
  );
  vi.stubGlobal('fetch', fetchFake);
  return fetchFake;
}

test('when the caller hangs up, the call to the model stops and the backup is not asked', async () => {
  const fetchFake = providerStaysSilent();
  const caller = new AbortController();

  const answer = askModel([OPENAI, { ...OPENAI, model: 'spare' }], REQUEST, {
    hungUp: caller.signal,
    timeUp: new AbortController().signal,
    secondsPerAsk: 360,
    takeCall: () => true,
  });
  caller.abort();

  expect(await answer).toMatchObject({ problem: 'stopped' });
  expect(fetchFake).toHaveBeenCalledTimes(1);
});

test('when the caller hangs up during the wait a busy provider asks for, the wait ends', async () => {
  providerStaysSilent().mockResolvedValueOnce(
    Response.json({}, { status: 429, headers: { 'retry-after': '30' } }),
  );
  const caller = new AbortController();

  const answer = askModel([OPENAI], REQUEST, {
    hungUp: caller.signal,
    timeUp: new AbortController().signal,
    secondsPerAsk: 360,
    takeCall: () => true,
  });
  setTimeout(() => {
    caller.abort();
  }, 10);

  expect(await answer).toMatchObject({ problem: 'stopped' });
});
