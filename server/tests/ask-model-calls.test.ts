import { afterEach, expect, test, vi } from 'vitest';
import type { AiProvider } from '../ai/ai-config.ts';
import { askModel } from '../ai/ask-model.ts';
import type { ModelRequest } from '../ai/model-types.ts';

const PROVIDER: AiProvider = {
  baseUrl: 'https://provider.test/v1',
  apiKey: 'k',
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
  vi.restoreAllMocks();
});

test('each call to a provider counts, the backup and a second try too, and none goes out once they are used up', async () => {
  const busy = Response.json({}, { status: 429, headers: { 'retry-after': '0.01' } });
  const fetchFake = vi.fn(() => Promise.resolve(busy.clone()));
  vi.stubGlobal('fetch', fetchFake);
  vi.spyOn(process.stderr, 'write').mockReturnValue(true);
  let callsLeft = 2;
  const asker = {
    hungUp: new AbortController().signal,
    timeUp: new AbortController().signal,
    secondsPerAsk: 360,
    takeCall: () => {
      callsLeft -= 1;
      return callsLeft >= 0;
    },
  };

  await askModel([PROVIDER, { ...PROVIDER, model: 'spare' }], REQUEST, asker);

  // The first model, then the backup; its second try after the wait found none left.
  expect(fetchFake).toHaveBeenCalledTimes(2);
  expect(await askModel([PROVIDER], REQUEST, asker)).toMatchObject({ problem: 'all-used-today' });
  expect(fetchFake).toHaveBeenCalledTimes(2);
});
