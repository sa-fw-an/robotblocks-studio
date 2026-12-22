import { expect, test } from 'vitest';
import { startAi } from './stand-ins';

test('the plugin loads and starts with only its needs, and adds Ask with its toolbar button', async () => {
  const kernel = await startAi();

  expect(kernel.turnedOff).toEqual([]);
  expect([...kernel.registry.tools.keys()]).toEqual(['ai.ask']);
  expect(kernel.registry.tools.get('ai.ask')?.opensDocked).toBe(true);
  expect(kernel.registry.pieces.get('ai.ask')).toMatchObject({
    space: 'toolbar.end',
    label: 'ai.tools.askButton',
  });
});

test('each of the three tool blocks opens Ask', async () => {
  const kernel = await startAi();

  for (const block of ['ai.debugger', 'ai.tune-maker', 'ai.reflection']) {
    const definition = kernel.registry.blocks.get(block);
    expect(definition !== undefined && 'tool' in definition ? definition.tool : '').toBe('ask');
  }
});

test('stopping the plugin leaves nothing behind', async () => {
  const kernel = await startAi();

  kernel.stopPlugins();

  for (const added of Object.values(kernel.registry)) expect(added.size).toBe(0);
});
