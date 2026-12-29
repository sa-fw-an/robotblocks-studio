import { expect, test } from 'vitest';
import { readAiConfig } from '../ai/ai-config.ts';

test('the ai feature is off until both the address and the model are filled in', () => {
  expect(readAiConfig({})).toBeNull();
  expect(readAiConfig({ AI_BASE_URL: 'http://localhost:11434/v1' })).toBeNull();
  expect(readAiConfig({ AI_MODEL: 'llama3.2' })).toBeNull();
});

test('a local provider needs no key, and the style is openai unless set', () => {
  const config = readAiConfig({ AI_BASE_URL: 'http://localhost:11434/v1/', AI_MODEL: 'llama3.2' });

  expect(config?.[0]).toEqual({
    baseUrl: 'http://localhost:11434/v1',
    apiKey: '',
    model: 'llama3.2',
    style: 'openai',
    tokensField: 'max_tokens',
    reasoningEffort: undefined,
  });
});

const FIRST = {
  AI_BASE_URL: 'https://first.test/v1',
  AI_API_KEY: 'first-key',
  AI_MODEL: 'm',
  AI_REASONING_EFFORT: 'none',
};

test('a backup with only a model is another model on the same provider', () => {
  const config = readAiConfig({ ...FIRST, AI_BACKUP_MODEL: ' spare ' });

  expect(config?.[1]).toEqual({
    baseUrl: 'https://first.test/v1',
    apiKey: 'first-key',
    model: 'spare',
    style: 'openai',
    tokensField: 'max_tokens',
    reasoningEffort: 'none',
  });
});

test('a backup may be another provider, with its own address, key and settings', () => {
  const config = readAiConfig({
    ...FIRST,
    AI_BACKUP_BASE_URL: 'https://second.test/v1/',
    AI_BACKUP_API_KEY: 'second-key',
    AI_BACKUP_MODEL: 'spare',
    AI_BACKUP_STYLE: 'anthropic',
    AI_BACKUP_TOKENS_FIELD: 'max_completion_tokens',
    AI_BACKUP_REASONING_EFFORT: 'low',
  });

  expect(config?.[1]).toEqual({
    baseUrl: 'https://second.test/v1',
    apiKey: 'second-key',
    model: 'spare',
    style: 'anthropic',
    tokensField: 'max_completion_tokens',
    reasoningEffort: 'low',
  });
});

test('a half-filled backup stops the server, so the first key never goes to another address', () => {
  const elsewhere = { ...FIRST, AI_BACKUP_BASE_URL: 'https://second.test/v1' };

  expect(() => readAiConfig({ ...elsewhere, AI_BACKUP_MODEL: 'spare' })).toThrow(
    'AI_BACKUP_API_KEY',
  );
  expect(() => readAiConfig({ ...elsewhere, AI_BACKUP_API_KEY: 'second-key' })).toThrow(
    'AI_BACKUP_MODEL',
  );
});

test('backups are asked in the order of their numbers, and a left out one is skipped', () => {
  const config = readAiConfig({ ...FIRST, AI_BACKUP_MODEL: 'second', AI_BACKUP_3_MODEL: 'fourth' });

  expect(config?.map(({ model }) => model)).toEqual(['m', 'second', 'fourth']);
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

  expect(readAiConfig(newer)?.[0].tokensField).toBe('max_completion_tokens');
  expect(() => readAiConfig({ ...newer, AI_TOKENS_FIELD: 'tokens' })).toThrow('AI_TOKENS_FIELD');
});

test('AI_REASONING_EFFORT is kept when it is a value providers take, and stops the server when not', () => {
  const gemini = { AI_BASE_URL: 'http://x.test', AI_MODEL: 'm', AI_REASONING_EFFORT: 'none' };

  expect(readAiConfig(gemini)?.[0].reasoningEffort).toBe('none');
  expect(() => readAiConfig({ ...gemini, AI_REASONING_EFFORT: 'lots' })).toThrow(
    'AI_REASONING_EFFORT',
  );
});
