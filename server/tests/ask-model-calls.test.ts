import { afterEach, expect, test, vi } from 'vitest';
import { askModel } from '../ai/ask-model.ts';
import { CALLER_STAYS, OPENAI, REQUEST } from './ask-model-parts.ts';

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
    ...CALLER_STAYS,
    takeCall: () => {
      callsLeft -= 1;
      return callsLeft >= 0;
    },
  };

  await askModel([OPENAI, { ...OPENAI, model: 'spare' }], REQUEST, asker);

  // The first model, then the backup; its second try after the wait found none left.
  expect(fetchFake).toHaveBeenCalledTimes(2);
  expect(await askModel([OPENAI], REQUEST, asker)).toMatchObject({ problem: 'all-used-today' });
  expect(fetchFake).toHaveBeenCalledTimes(2);
});
