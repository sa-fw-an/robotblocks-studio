import { expect, test } from 'vitest';
import { findLastFailure } from '../run-failures';
import { startAi } from './stand-ins';

test('opening a project forgets the block that failed in the one before', async () => {
  const kernel = await startAi();
  kernel.messages.send('run.blockFailed', { block: 'n2', code: 'emptySlot', params: {} });
  await Promise.resolve();
  expect(findLastFailure()?.block).toBe('n2');

  kernel.messages.send('program.opened', {});
  await Promise.resolve();

  expect(findLastFailure()).toBeUndefined();
});
