import { defineBlock } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { makePlugin, startTestPlugins } from './test-plugins';

const wave = defineBlock({ name: 'wave', palette: 'hands', shape: 'command' });

test("api.blocks finds another plugin's block by full name, and lists every block", async () => {
  const kernel = await startTestPlugins(
    [makePlugin('hands', { contents: { blocks: [wave] } }), makePlugin('reader')],
    ['hands', 'reader'],
  );
  const blocks = kernel.apiFor('reader').blocks;

  expect(blocks.find('hands.wave')).toBe(wave);
  expect(blocks.find('hands.clap')).toBeUndefined();
  expect(blocks.list()).toEqual(['hands.wave']);
});

test('a block of a plugin that is off is not listed', async () => {
  const kernel = await startTestPlugins(
    [makePlugin('hands', { contents: { blocks: [wave] } }), makePlugin('reader')],
    ['reader'],
  );

  expect(kernel.apiFor('reader').blocks.list()).toEqual([]);
});
