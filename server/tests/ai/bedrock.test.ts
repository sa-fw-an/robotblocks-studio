import { afterEach, expect, test, vi } from 'vitest';
import { readAiConfig } from '../../ai/ai-config.ts';
import { askModel } from '../../ai/ask-model.ts';

const BEDROCK = 'https://bedrock-runtime.us-east-1.amazonaws.com/openai/v1';

afterEach(() => {
  vi.unstubAllGlobals();
});

test("Bedrock is called through its OpenAI-style address, with its API key and the newer models' token field", async () => {
  const fetchFake = vi.fn<typeof fetch>(() =>
    Promise.resolve(Response.json({ choices: [{ message: { content: 'Hello' } }] })),
  );
  vi.stubGlobal('fetch', fetchFake);
  const config = readAiConfig({
    AI_BASE_URL: BEDROCK,
    AI_API_KEY: 'bedrock-key',
    AI_MODEL: 'openai.gpt-oss-120b-1:0',
    AI_TOKENS_FIELD: 'max_completion_tokens',
  });
  if (config === null) throw new Error('the settings above turn the ai feature on');

  const answer = await askModel(
    config,
    { system: 'Be kind.', messages: [{ role: 'user', text: 'Hi' }], maxTokens: 50 },
    {
      hungUp: new AbortController().signal,
      timeUp: new AbortController().signal,
      secondsPerAsk: 360,
      takeCall: () => true,
    },
  );

  const [url, init] = fetchFake.mock.calls[0] ?? [];
  expect(answer).toEqual({ text: 'Hello' });
  expect(url).toBe(`${BEDROCK}/chat/completions`);
  expect(init?.headers).toMatchObject({ authorization: 'Bearer bedrock-key' });
  expect(JSON.parse(typeof init?.body === 'string' ? init.body : '{}')).toMatchObject({
    max_completion_tokens: 50,
  });
});
