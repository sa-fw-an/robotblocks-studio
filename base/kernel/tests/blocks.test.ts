import { defineBlock } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { makePlugin, startTestPlugins } from './test-plugins';

const wave = defineBlock({ name: 'wave', palette: 'hands', shape: 'command' });

test('api.blocks lists every block of the plugins that are on, by full name, with its definition', async () => {
  const kernel = await startTestPlugins(
    [makePlugin('hands', { contents: { blocks: [wave] } }), makePlugin('reader')],
    ['hands', 'reader'],
  );
  const blocks = kernel.apiFor('reader').blocks;

  expect(blocks.list()).toEqual([{ name: 'hands.wave', definition: wave }]);
});

test('a block of a plugin that is off is not listed', async () => {
  const kernel = await startTestPlugins(
    [makePlugin('hands', { contents: { blocks: [wave] } }), makePlugin('reader')],
    ['reader'],
  );

  expect(kernel.apiFor('reader').blocks.list()).toEqual([]);
});
