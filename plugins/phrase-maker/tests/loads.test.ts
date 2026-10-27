import { expect, test } from 'vitest';
import { startPhraseMaker } from './start-phrase-maker';

test('the plugin loads and starts with only its needs', async () => {
  const { kernel } = await startPhraseMaker();

  expect(kernel.turnedOff).toEqual([]);
});

test('its tool block sits in the Tools palette and opens the grid tool', async () => {
  const { kernel } = await startPhraseMaker();

  const block = kernel.registry.blocks.get('phrase-maker.phrase-maker');
  expect(block).toMatchObject({ palette: 'tools.tools', trigger: 'tool', tool: 'grid' });
  expect(kernel.registry.tools.has('phrase-maker.grid')).toBe(true);
});

test('stopping the plugin leaves nothing behind', async () => {
  const { kernel } = await startPhraseMaker();

  kernel.stopPlugins();

  for (const added of Object.values(kernel.registry)) expect(added.size).toBe(0);
});
