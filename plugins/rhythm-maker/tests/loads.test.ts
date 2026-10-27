import { expect, test } from 'vitest';
import { startRhythmMaker } from './start-rhythm-maker';

test('the plugin loads and starts with only its needs', async () => {
  const { kernel } = await startRhythmMaker();

  expect(kernel.turnedOff).toEqual([]);
});

test('its tool block sits in the Tools palette and opens the ruler tool', async () => {
  const { kernel } = await startRhythmMaker();

  const block = kernel.registry.blocks.get('rhythm-maker.rhythm-maker');
  expect(block).toMatchObject({ palette: 'tools.tools', trigger: 'tool', tool: 'ruler' });
  expect(kernel.registry.tools.has('rhythm-maker.ruler')).toBe(true);
});

test('stopping the plugin leaves nothing behind', async () => {
  const { kernel } = await startRhythmMaker();

  kernel.stopPlugins();

  for (const added of Object.values(kernel.registry)) expect(added.size).toBe(0);
});
