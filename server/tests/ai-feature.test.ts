import { expect, test } from 'vitest';
import { ai } from '../routes/ai.ts';

test('the ai feature is off without an address and a model, and with them each AI tool has its route', () => {
  const environment = { AI_BASE_URL: 'http://localhost:11434/v1', AI_MODEL: 'llama3.2' };

  expect(ai.makeRoutes({})).toBeNull();
  expect(Object.keys(ai.makeRoutes(environment) ?? {})).toEqual(
    expect.arrayContaining(['POST /ai/debug', 'POST /ai/tune', 'POST /ai/reflect']),
  );
});
