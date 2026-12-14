import { expect, test } from 'vitest';
import { startAi } from './stand-ins';

test('the plugin loads and starts with only its needs, and adds its tools', async () => {
  const kernel = await startAi();

  expect(kernel.turnedOff).toEqual([]);
  expect(kernel.registry.tools.has('ai.debugger')).toBe(true);
  expect(kernel.registry.tools.has('ai.tune-maker')).toBe(true);
  expect(kernel.registry.tools.has('ai.reflection')).toBe(true);
});

test('stopping the plugin leaves nothing behind', async () => {
  const kernel = await startAi();

  kernel.stopPlugins();

  for (const added of Object.values(kernel.registry)) expect(added.size).toBe(0);
});
