import { expect, test } from 'vitest';
import { ai } from '../routes/ai.ts';

const OLLAMA = { AI_BASE_URL: 'http://localhost:11434/v1', AI_MODEL: 'llama3.2' };

test('the ai feature is off without an AI address and model', () => {
  expect(ai.makeRoutes({})).toBeNull();
});

test('the ai feature is on with an AI address and model, and no key', () => {
  expect(ai.makeRoutes(OLLAMA)).not.toBeNull();
});

test('the ai feature answers the AI Debugger at POST /ai/debug', () => {
  expect(Object.keys(ai.makeRoutes(OLLAMA) ?? {})).toContain('POST /ai/debug');
});
