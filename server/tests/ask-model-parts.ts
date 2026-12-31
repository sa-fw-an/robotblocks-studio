import type { AiProvider } from '../ai/ai-config.ts';
import type { ModelRequest } from '../ai/model-types.ts';

export const OPENAI: AiProvider = {
  baseUrl: 'https://provider.test/v1',
  apiKey: 'secret-key',
  model: 'small',
  style: 'openai',
  tokensField: 'max_tokens',
  reasoningEffort: undefined,
};
export const REQUEST: ModelRequest = {
  system: 'Be kind.',
  messages: [{ role: 'user', text: 'Hello' }],
  maxTokens: 100,
};
/** The caller waits for the answer, and nothing is used up yet. */
export const CALLER_STAYS = {
  hungUp: new AbortController().signal,
  timeUp: new AbortController().signal,
  secondsPerAsk: 360,
  takeCall: () => true,
};
