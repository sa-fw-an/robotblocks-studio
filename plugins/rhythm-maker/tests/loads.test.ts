import { expect, test } from 'vitest';
import { startRhythmMaker } from './start-rhythm-maker';

test('its tool block sits in the Tools palette and opens the ruler tool', async () => {
  const { kernel } = await startRhythmMaker();

  const block = kernel.registry.blocks.get('rhythm-maker.rhythm-maker');
  expect(block).toMatchObject({ palette: 'tools.tools', trigger: 'tool', tool: 'ruler' });
  expect(kernel.registry.tools.has('rhythm-maker.ruler')).toBe(true);
});
