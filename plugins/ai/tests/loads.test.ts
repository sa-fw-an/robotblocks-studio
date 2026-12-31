import { expect, test } from 'vitest';
import { startAi } from './stand-ins';

test('each of the three tool blocks opens Ask', async () => {
  const kernel = await startAi();

  for (const block of ['ai.debugger', 'ai.tune-maker', 'ai.reflection']) {
    const definition = kernel.registry.blocks.get(block);
    expect(definition !== undefined && 'tool' in definition ? definition.tool : '').toBe('ask');
  }
});
