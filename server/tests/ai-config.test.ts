import { expect, test } from 'vitest';
import { readAiConfig } from '../ai/ai-config.ts';

test('the ai feature is off until both the address and the model are filled in', () => {
  expect(readAiConfig({})).toBeNull();
  expect(readAiConfig({ AI_BASE_URL: 'http://localhost:11434/v1' })).toBeNull();
  expect(readAiConfig({ AI_MODEL: 'llama3.2' })).toBeNull();
});

test('a local provider needs no key, and the style is openai unless set', () => {
  const config = readAiConfig({ AI_BASE_URL: 'http://localhost:11434/v1/', AI_MODEL: 'llama3.2' });

  expect(config).toEqual({
    baseUrl: 'http://localhost:11434/v1',
    apiKey: '',
    model: 'llama3.2',
    style: 'openai',
    tokensField: 'max_tokens',
    reasoningEffort: undefined,
    backupModel: undefined,
  });
});

test('AI_BACKUP_MODEL names the model to ask when the first is busy', () => {
  const config = readAiConfig({
    AI_BASE_URL: 'http://x.test',
    AI_MODEL: 'm',
    AI_BACKUP_MODEL: ' spare ',
  });

  expect(config?.backupModel).toBe('spare');
});

test('an AI_STYLE that is not openai or anthropic stops the server from starting', () => {
  const environment = { AI_BASE_URL: 'http://x.test', AI_MODEL: 'm', AI_STYLE: 'gemini' };

  expect(() => readAiConfig(environment)).toThrow('AI_STYLE');
});

test('AI_TOKENS_FIELD may name the newer max_completion_tokens, and nothing else', () => {
  const newer = {
    AI_BASE_URL: 'http://x.test',
    AI_MODEL: 'm',
    AI_TOKENS_FIELD: 'max_completion_tokens',
  };

  expect(readAiConfig(newer)?.tokensField).toBe('max_completion_tokens');
  expect(() => readAiConfig({ ...newer, AI_TOKENS_FIELD: 'tokens' })).toThrow('AI_TOKENS_FIELD');
});

test('AI_REASONING_EFFORT is kept when it is a value providers take, and stops the server when not', () => {
  const gemini = { AI_BASE_URL: 'http://x.test', AI_MODEL: 'm', AI_REASONING_EFFORT: 'none' };

  expect(readAiConfig(gemini)?.reasoningEffort).toBe('none');
  expect(() => readAiConfig({ ...gemini, AI_REASONING_EFFORT: 'lots' })).toThrow(
    'AI_REASONING_EFFORT',
  );
});
