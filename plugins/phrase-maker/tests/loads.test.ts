import { expect, test } from 'vitest';
import { startPhraseMaker } from './start-phrase-maker';

test('its tool block sits in the Tools palette and opens the grid tool', async () => {
  const { kernel } = await startPhraseMaker();

  const block = kernel.registry.blocks.get('phrase-maker.phrase-maker');
  expect(block).toMatchObject({ palette: 'tools.tools', trigger: 'tool', tool: 'grid' });
  expect(kernel.registry.tools.has('phrase-maker.grid')).toBe(true);
});
